/* Living background compositor (WebGL).
 *
 * Draws a scene's painted layers into one canvas and brings them to life
 * without changing the artwork:
 *  - foliage in the land layer sways (weights from the scene's motion map:
 *    0 at trunks, rising to the crown tops), with slow gusts that travel
 *    across the scene and a faster leaf flutter;
 *  - foreground grass and trees bend from the ground up;
 *  - water ripples and catches moving glints;
 *  - clouds drift continuously in one direction (two feathered copies of
 *    the wide cloud layer, so there is never an edge), mist drifts and
 *    breathes, light rays breathe (or flicker, for a fire);
 *  - in daylight, soft cloud shadows pass over the land.
 *
 * Motion map (art/<scene>/motion.webp): R = land foliage, G = water,
 * B = foreground. For interiors the outdoor view is the "sky" layer: it uses
 * R and G, and the room layer uses B (house plants).
 *
 * Runs at ~30 fps, stops while frozen, scrolled out of view or hidden, and reports failure so the
 * caller can fall back to plain images.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uMotion;
uniform vec4 uRect;      // layer placement in canvas uv (x0, y0, x1, y1)
uniform vec3 uSway;      // which motion channels sway this layer
uniform float uAmp;      // sway amplitude (uv)
uniform float uWater;    // 1 = ripple using motion.g
uniform float uOpacity;
uniform float uFeather;  // feathered left/right edges (fraction of layer width)
uniform float uShade;    // passing cloud shadows strength
uniform float uGlint;    // water glint strength
uniform float uT;
uniform float uAspect;   // canvas width / height
void main() {
  vec2 uv = vUv;
  vec4 m = texture2D(uMotion, vUv);
  float f = dot(m.rgb, uSway);
  if (f > 0.002) {
    float gust = 0.55 + 0.45 * sin(uT * 0.33 + vUv.x * 2.6 - vUv.y * 0.8);
    float sway = sin(uT * 1.25 + vUv.x * 7.0 + vUv.y * 3.0) * gust;
    float flutter = sin(uT * 3.6 + vUv.x * 57.0 + vUv.y * 41.0) * 0.22 + sin(uT * 5.1 + vUv.x * 93.0 - vUv.y * 67.0) * 0.12;
    uv.x += f * (sway + flutter) * uAmp;
    uv.y += f * flutter * uAmp * 0.45;
  }
  float w = m.g * uWater;
  if (w > 0.002) {
    uv.x += w * (sin(vUv.y * 360.0 - uT * 1.8) * 0.0011 + sin(vUv.y * 140.0 + uT * 0.9) * 0.0007);
    uv.y += w * sin(vUv.x * 110.0 * uAspect + uT * 1.3) * 0.0006;
  }
  vec2 luv = (uv - uRect.xy) / (uRect.zw - uRect.xy);
  if (luv.x < 0.0 || luv.x > 1.0 || luv.y < 0.0 || luv.y > 1.0) discard;
  vec4 c = texture2D(uTex, luv);
  if (uShade > 0.0) {
    float s1 = sin(vUv.x * 2.3 + uT * 0.018 + sin(vUv.y * 1.7 + uT * 0.011) * 1.6);
    float s2 = sin(vUv.x * 4.1 - vUv.y * 2.2 + uT * 0.027);
    float sh = smoothstep(0.35, 0.95, s1 * 0.6 + s2 * 0.4);
    c.rgb *= 1.0 - uShade * sh * (1.0 - m.g * 0.5);
  }
  if (w > 0.01 && uGlint > 0.0) {
    float g = sin(vUv.x * 420.0 * uAspect + uT * 0.8 + sin(vUv.y * 90.0) * 3.0) * sin(vUv.y * 1100.0 - uT * 2.3);
    c.rgb += vec3(1.0, 0.98, 0.92) * pow(max(g, 0.0), 18.0) * uGlint * w * c.a;
  }
  float fe = 1.0;
  if (uFeather > 0.0) fe = smoothstep(0.0, uFeather, luv.x) * smoothstep(0.0, uFeather, 1.0 - luv.x);
  gl_FragColor = c * uOpacity * fe;
}`;

const WIDE = 2120 / 1920;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`image ${url}`));
    im.src = url;
  });
}

export function startLiving(canvas, { urls, motionUrl, interior = false, night = false, rays = true, raysMode = 'breathe', frozen = false, fps = 30, onReady, onFail }) {
  let gl;
  try {
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
  } catch { gl = null; }
  if (!gl) { onFail?.(); return { update() {}, destroy() {} }; }

  let dead = false; let raf = 0; let last = 0; const t0 = performance.now();
  let state = { frozen, raysMode, rays };
  const tex = {};

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog; const U = {};
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch { onFail?.(); return { update() {}, destroy() {} }; }
  gl.useProgram(prog);
  for (const n of ['uTex', 'uMotion', 'uRect', 'uSway', 'uAmp', 'uWater', 'uOpacity', 'uFeather', 'uShade', 'uGlint', 'uT', 'uAspect']) U[n] = gl.getUniformLocation(prog, n);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uMotion, 1);

  const upload = (img) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    return t;
  };

  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = Math.max(1, Math.round(r.width * dpr)); let h = Math.max(1, Math.round(r.height * dpr));
    const cap = 3.4e6; // keep the canvas around 2.5k x 1.4k at most
    if (w * h > cap) { const k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };

  const draw = (layer, o) => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, layer);
    gl.uniform4fv(U.uRect, o.rect || [0, 0, 1, 1]);
    gl.uniform3fv(U.uSway, o.sway || [0, 0, 0]);
    gl.uniform1f(U.uAmp, o.amp || 0);
    gl.uniform1f(U.uWater, o.water ? 1 : 0);
    gl.uniform1f(U.uOpacity, o.opacity ?? 1);
    gl.uniform1f(U.uFeather, o.feather || 0);
    gl.uniform1f(U.uShade, o.shade || 0);
    gl.uniform1f(U.uGlint, o.glint || 0);
    if (o.screen) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const render = (now) => {
    const t = (now - t0) / 1000;
    size();
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uT, t + 40);
    gl.uniform1f(U.uAspect, canvas.width / canvas.height);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.motion);
    const glint = night ? 0.35 : 0.7;
    if (tex.sky) draw(tex.sky, interior ? { sway: [1, 0, 0], amp: 0.0026, water: true, glint, shade: night ? 0 : 0.05 } : {});
    if (tex.clouds) {
      // continuous drift right-to-left; copy B follows copy A exactly one layer-width behind
      const D = 1 + WIDE; const v = 10 / 1920; const c = 1 + (WIDE - 1) / 2;
      for (const k of [0, D / 2]) {
        const x0 = 1 - (((t * v + c + k) % D) + D) % D;
        draw(tex.clouds, { rect: [x0, 0, x0 + WIDE, 1], feather: 0.16 });
      }
    }
    if (tex.land) draw(tex.land, interior ? { sway: [0, 0, 1], amp: 0.0018 } : { sway: [1, 0, 0], amp: 0.0022, water: true, glint, shade: night ? 0 : 0.07 });
    if (tex.mist) {
      const x0 = -(WIDE - 1) / 2 + Math.sin((t / 90) * Math.PI * 2) * 0.035;
      draw(tex.mist, { rect: [x0, 0, x0 + WIDE, 1], opacity: 0.8 + 0.2 * Math.sin((t / 26) * Math.PI * 2) });
    }
    if (tex.rays && state.rays) {
      // sunlight breathes as clouds pass; indoor lamps only shimmer faintly
      const depth = interior ? 0.1 : 0.3;
      let a = 1 - depth + depth * (0.5 + 0.5 * Math.sin((t / (interior ? 11 : 20)) * Math.PI * 2));
      if (state.raysMode === 'flicker') a = 0.72 + 0.1 * Math.sin(t * 7.1) + 0.06 * Math.sin(t * 12.7 + 1) + 0.06 * Math.sin(t * 3.3);
      if (state.raysMode === 'dim') a = 0.35;
      draw(tex.rays, { screen: true, opacity: a });
    }
    if (tex.front) draw(tex.front, { sway: [0, 0, 1], amp: 0.0034 });
  };

  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (state.frozen || state.offscreen || document.hidden) { cancelAnimationFrame(raf); raf = 0; return; }
    if (now - last < 1000 / fps - 2) return;
    last = now;
    render(now);
  };
  const kick = () => { if (!dead && !raf && !state.frozen && !state.offscreen && !document.hidden) raf = requestAnimationFrame(loop); };

  const lost = (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); onFail?.(); };
  canvas.addEventListener('webglcontextlost', lost);
  const vis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', vis);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (!dead && (state.frozen || document.hidden) && tex.ready) render(performance.now()); }) : null;
  ro?.observe(canvas);

  Promise.all([
    ...Object.entries(urls).map(([k, u]) => loadImage(u).then((im) => [k, im])),
    motionUrl ? loadImage(motionUrl).then((im) => ['motion', im]).catch(() => ['motion', null]) : Promise.resolve(['motion', null]),
  ]).then((list) => {
    if (dead) return;
    for (const [k, im] of list) tex[k] = upload(im);
    tex.ready = true;
    render(performance.now());
    onReady?.();
    kick();
  }).catch(() => { if (!dead) onFail?.(); });

  return {
    update(next) {
      state = { ...state, ...next };
      if (tex.ready && !dead) { if (state.frozen) render(performance.now()); kick(); }
    },
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', vis);
      // free GPU memory now; the context itself is kept (the same canvas can
      // be reused, e.g. when React mounts an effect twice in development)
      for (const k of Object.keys(tex)) if (tex[k] && k !== 'ready') gl.deleteTexture(tex[k]);
      gl.deleteBuffer(buf); gl.deleteProgram(prog);
    },
  };
}
