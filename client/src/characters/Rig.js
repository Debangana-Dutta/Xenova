/* Layered SVG character rig (front, side and back views).
 *
 * Every animatable part is its own <g> registered through `reg(name)`, so the
 * animator can move hips, knees, shoulders, elbows, head, eyelids, irises,
 * brows, mouth, hair and cape independently. viewBox: 0 0 200 340, feet at
 * y = 330, facing right in the side view.
 */
import React from 'react';
import { DESIGNS } from './designs';

const P = (d, fill, extra = {}) => <path d={d} fill={fill} {...extra} />;

function Defs({ u, d }) {
  const lin = (id, c, x2 = 0, y2 = 1) => (
    <linearGradient id={`${u}-${id}`} x1="0" y1="0" x2={x2} y2={y2}>
      {c.map((col, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={col} />)}
    </linearGradient>
  );
  return (
    <defs>
      {lin('skin', [d.skin[0], d.skin[1]])}
      {lin('hair', [d.hair[1], d.hair[0]])}
      {lin('hairlite', [d.hair[2], d.hair[1]])}
      {lin('top', [d.top.c[0], d.top.c[1], d.top.c[2]], 0.3, 1)}
      {lin('cape', [d.cape.c[0], d.cape.c[1], d.cape.c[2]], 0.25, 1)}
      {lin('bottom', [d.bottom.c[0], d.bottom.c[1], d.bottom.c[2]], 0.2, 1)}
      {lin('boots', [d.boots[0], d.boots[1], d.boots[2]])}
      {d.top.corset && lin('corset', d.top.corset, 0.3, 1)}
      {d.bottom.under && lin('under', d.bottom.under)}
      <linearGradient id={`${u}-iris`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={d.eye[0]} /><stop offset="0.55" stopColor={d.eye[1]} /><stop offset="1" stopColor={d.eye[2]} />
      </linearGradient>
      <radialGradient id={`${u}-blush`}><stop offset="0" stopColor="#ff8c9e" stopOpacity=".55" /><stop offset="1" stopColor="#ff8c9e" stopOpacity="0" /></radialGradient>
      <radialGradient id={`${u}-shine`} cx=".35" cy=".3" r=".7"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
    </defs>
  );
}

// ------------------------------------------------------------------ pieces
const trimStroke = (d, color, color2, w = 3.2) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={color} strokeWidth={w} />
    <path d={d} stroke={color2} strokeWidth={w * 0.42} strokeDasharray="1.2 3.2" />
  </g>
);

function FrontEye({ x, u, d, reg, side, view }) {
  const s = side; // -1 left (viewer's left), 1 right
  const id = `${u}-${view}-eye${s}`;
  return (
    <g transform={`translate(${x} 85)`}>
      <clipPath id={id}><ellipse rx="9.6" ry="11.2" /></clipPath>
      <g ref={reg(`eyeOpen${s}`)}>
        <ellipse rx="9.6" ry="11.2" fill="#fffdfb" />
        <g clipPath={`url(#${id})`}>
          <g ref={reg(`iris${s}`)}>
            <ellipse cy="1.2" rx="7.4" ry="9.4" fill={`url(#${u}-iris)`} />
            <ellipse cy="1.6" rx="3.7" ry="5.2" fill={d.eye[0]} opacity=".9" />
            <ellipse cx="0" cy="4.5" rx="5" ry="3" fill={d.eye[2]} opacity=".45" />
            <circle cx={-2.8} cy={-3.4} r="2.7" fill="#fff" />
            <circle cx={3} cy={3.6} r="1.2" fill="#fff" opacity=".9" />
          </g>
          <ellipse cy="-9.5" rx="11" ry="4" fill={d.eye[0]} opacity=".18" />
          <rect ref={reg(`lid${s}`)} x="-12" y="-13" width="24" height="26" fill={d.skin[0]} transform="scale(1 0)" />
        </g>
        <g ref={reg(`lash${s}`)}>
          <path d={s < 0 ? 'M-11 -5 Q-3 -14 9.5 -8.5 L11.5 -10.5 Q0 -18 -12.5 -6.5 Z' : 'M11 -5 Q3 -14 -9.5 -8.5 L-11.5 -10.5 Q0 -18 12.5 -6.5 Z'} fill="#2a1f24" />
          <path d={s < 0 ? 'M-12 -6.5 L-15.5 -8.5 L-11.2 -5.2 Z' : 'M12 -6.5 L15.5 -8.5 L11.2 -5.2 Z'} fill="#2a1f24" />
        </g>
        <path d="M-6 10.6 Q0 12.6 6 10.6" stroke="#b98579" strokeWidth=".9" fill="none" opacity=".7" />
      </g>
      <path ref={reg(`eyeHappy${s}`)} opacity="0" d="M-9 2 Q0 -8 9 2" stroke="#2a1f24" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path ref={reg(`eyeShut${s}`)} opacity="0" d="M-9 -1 Q0 5 9 -1" stroke="#2a1f24" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Mouths({ reg, x = 100, y = 105, side = false }) {
  const o = side ? 'M0 0' : '';
  return (
    <g transform={`translate(${x} ${y})`}>
      <path ref={reg('mouthSmile')} d={side ? 'M-3 -.5 Q-.5 2 2.5 .2' : 'M-4.2 -.4 Q0 3.2 4.2 -.4'} stroke="#9c4c4c" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <g ref={reg('mouthOpen')} opacity="0">
        <path d={side ? 'M-3.5 -1 Q-1 5 3 -.5 Z' : 'M-5 -1.2 Q0 6.6 5 -1.2 Z'} fill="#9c4c4c" />
        <path d={side ? 'M-2 2 Q0 3.5 1.5 1.8' : 'M-2.6 2.6 Q0 4.6 2.6 2.6'} fill="#f08f9a" />
      </g>
      <ellipse ref={reg('mouthO')} opacity="0" cx={side ? 0.5 : 0} cy=".6" rx={side ? 1.6 : 2.2} ry="2.4" fill="#9c4c4c" />
      <path ref={reg('mouthCalm')} opacity="0" d={side ? 'M-2.5 0 L2 0' : 'M-3 0 Q0 1 3 0'} stroke="#9c4c4c" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      {o && null}
    </g>
  );
}

// hair shapes ---------------------------------------------------------------
const HAIR = {
  messy: {
    back: 'M55 82C48 40 76 22 100 22C126 22 154 40 145 84C147 98 141 106 137 110L63 110C58 104 53 96 55 82Z',
    bangs: 'M58 80C54 44 76 26 100 26C126 26 146 44 142 80L136 66L129 82L121 62L112 78L103 58L95 76L86 59L79 79L71 63L65 84Z',
    extra: 'M100 28C95 14 106 6 115 9C106 13 104 20 107 28Z M58 78C56 92 58 102 63 108L66 90Z M142 78C144 92 142 102 137 108L134 90Z',
    shine: 'M74 44C86 36 112 34 128 44',
  },
  sidebang: {
    back: 'M54 84C48 40 76 22 101 22C128 22 154 40 146 86C148 100 142 108 136 112L64 112C58 106 52 98 54 84Z',
    bangs: 'M57 86C52 44 78 26 102 26C128 26 147 44 143 84C141 96 136 104 130 110C131 96 128 84 121 74C116 86 106 96 92 98C100 88 102 78 100 68C92 78 80 86 66 100C62 96 58 92 57 86Z',
    extra: 'M128 70C134 84 136 98 132 112L138 108C142 96 141 82 136 70Z',
    shine: 'M76 42C90 34 114 34 130 44',
  },
  long: {
    back: 'M55 82C48 38 78 22 100 22C122 22 152 38 145 82C152 140 154 200 150 266Q100 278 50 266C46 200 48 140 55 82Z',
    // seen from behind the hair tapers to the waist line, so the skirt shows
    backView: 'M55 82C48 38 78 22 100 22C122 22 152 38 145 82C150 140 148 196 136 234Q118 246 100 241Q82 246 64 234C52 196 50 140 55 82Z',
    bangs: 'M58 82C55 46 78 27 100 27C122 27 145 46 142 82L136 70L130 79L122 66L112 77L100 66L88 77L78 66L70 79L64 70Z',
    extra: 'M59 80C55 112 57 152 61 196L74 192C70 152 68 112 70 84Z M141 80C145 112 143 152 139 196L126 192C130 152 132 112 130 84Z',
    shine: 'M72 44C88 34 112 34 128 44',
  },
  buns: {
    back: 'M55 84C48 42 76 24 100 24C124 24 152 42 145 84C148 104 144 118 138 128L62 128C56 118 52 104 55 84Z',
    bangs: 'M58 84C55 46 78 28 100 28C124 28 145 46 142 84C138 74 132 66 124 60C120 72 110 80 98 82C104 74 106 66 104 58C94 68 80 76 66 80C64 82 60 84 58 84Z',
    extra: 'M59 82C56 100 58 116 63 126L70 120C67 108 66 96 68 84Z M141 82C144 100 142 116 137 126L130 120C133 108 134 96 132 84Z',
    shine: 'M74 44C88 36 112 36 126 44',
  },
};

function Accessory({ d, side = false }) {
  if (d.accessory === 'leaf') return (
    <g transform={side ? 'translate(118 40) rotate(-20)' : 'translate(127 45) rotate(-25)'}>
      <path d="M0 0C6-10 18-10 22 0C18 8 6 9 0 0Z" fill="#79b34f" stroke="#3f6b2e" strokeWidth=".8" />
      <path d="M1 0H20" stroke="#3f6b2e" strokeWidth=".8" />
    </g>
  );
  if (d.accessory === 'snowflake') return (
    <g transform={side ? 'translate(116 44)' : 'translate(131 50)'} stroke="#8f9fe0" strokeWidth="2" strokeLinecap="round">
      {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-8V8M-3-5L0-8L3-5M-3 5L0 8L3 5" fill="none" />)}
      <circle r="2" fill="#fff" stroke="none" />
    </g>
  );
  if (d.accessory === 'bows') return (
    <g>
      {(side ? [[84, 30]] : [[66, 32], [134, 32]]).map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r={side ? 15 : 15} fill={d.hair[1]} />
          <path d="M-12-2C-10-8 -2-8 0-4C2-8 10-8 12-2C8 4 2 2 0 0C-2 2-8 4-12-2Z" transform="translate(0 -12)" fill="#ffd36e" stroke="#d09a2a" strokeWidth=".8" />
          <circle r="2.4" cy="-12" fill="#f0b23c" />
          <path d="M-8-6C-2-12 6-10 9-4" stroke={d.hair[2]} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".7" />
        </g>
      ))}
    </g>
  );
  return null;
}

// --------------------------------------------------------------- body parts
function Leg({ u, d, x, reg, name, side = false, far = false, dx = 0 }) {
  const skirt = d.bottom.kind === 'skirt';
  const legFill = skirt ? (d.legs || d.skin[0]) : `url(#${u}-bottom)`;
  const shade = far ? 0.72 : 1;
  const thigh = side ? 'M90 198L110 198L107 263L93 263Z' : `M${x - 10} 200L${x + 10} 200L${x + 8} 263L${x - 8} 263Z`;
  const shin = side ? 'M94 261L106 261L105 300L95 300Z' : `M${x - 8} 261L${x + 8} 261L${x + 6.5} 300L${x - 6.5} 300Z`;
  const boot = side
    ? 'M93 288L107 288L108 316C118 317 125 322 125 330L92 330C91 320 92 300 93 288Z'
    : `M${x - 8} 288L${x + 8} 288L${x + 8.5} 316C${x + 11} 320 ${x + 11} 326 ${x + 9} 330L${x - 9} 330C${x - 11} 326 ${x - 11} 320 ${x - 8.5} 316Z`;
  return (
    <g transform={dx ? `translate(${dx} 0)` : undefined}>
    <g ref={reg(name)} opacity={shade < 1 ? 1 : undefined}>
      {P(thigh, legFill)}
      {d.stripes && skirt && <path d={thigh} fill="none" stroke={d.stripes} strokeWidth="3" strokeDasharray="3 5" opacity=".7" />}
      <g ref={reg(`${name}Shin`)}>
        {P(shin, legFill)}
        {d.stripes && skirt && <path d={shin} fill="none" stroke={d.stripes} strokeWidth="3" strokeDasharray="3 5" opacity=".7" />}
        {/* knee cap: shows when the thigh is foreshortened (seated, front view) */}
        {!side && <ellipse ref={reg(`${name}Knee`)} opacity="0" cx={x} cy="262" rx="9.4" ry="6.2" fill={legFill} />}
        {far && side && <path d={shin} fill="#0b1a14" opacity=".2" />}
        <g ref={reg(`${name}Foot`)}>
          {P(boot, `url(#${u}-boots)`)}
          <path d={side ? 'M93 292H108' : `M${x - 8.5} 292H${x + 8.5}`} stroke={d.boots[2]} strokeWidth="3" />
          <path d={side ? 'M96 298L104 304M96 304L104 298' : `M${x - 4} 297L${x + 4} 303M${x - 4} 303L${x + 4} 297`} stroke={d.boots[0]} strokeWidth="1" opacity=".8" />
          <path d={side ? 'M92 328H125' : `M${x - 9} 328H${x + 9}`} stroke={d.boots[2]} strokeWidth="2.4" />
        </g>
      </g>
      {far && <path d={`${thigh}`} fill="#0b1a14" opacity=".22" />}
    </g>
    </g>
  );
}

function Arm({ u, d, x, reg, name, side = false, far = false, holds = false }) {
  // front view: x = shoulder x; side view: shoulder at 100,132
  const sx = side ? 100 : x;
  const dir = side ? 0 : (x < 100 ? -1 : 1);
  const sleeve = d.arms.kind === 'sleeves' ? d.arms.c : null;
  const upperC = sleeve || `url(#${u}-top)`;
  const upper = side ? `M${sx - 8} 126C${sx - 10} 148 ${sx - 9} 164 ${sx - 8} 179L${sx + 8} 179C${sx + 9} 164 ${sx + 9} 146 ${sx + 8} 126Z`
    : `M${sx - 9 + dir * 1} 124C${sx - 10 + dir * 3} 148 ${sx - 9 + dir * 5} 164 ${sx - 8 + dir * 6} 179L${sx + 8 + dir * 6} 179C${sx + 9 + dir * 4} 164 ${sx + 10 + dir} 146 ${sx + 9 - dir * 1} 124Z`;
  const ex = sx + (side ? 0 : dir * 6);
  const fore = `M${ex - 7.5} 176C${ex - 8} 192 ${ex - 7.5} 204 ${ex - 6.5} 212L${ex + 6.5} 212C${ex + 7.5} 204 ${ex + 8} 192 ${ex + 7.5} 176Z`;
  const puff = d.gender === 'f';
  return (
    <g ref={reg(name)}>
      {P(upper, upperC)}
      {puff && <ellipse cx={sx + dir * 3} cy="137" rx={side ? 11 : 13} ry="12" fill={d.arms.c} stroke={d.top.trim} strokeWidth="1" />}
      {puff && <path d={`M${sx - 10 + dir * 3} 146Q${sx + dir * 3} 151 ${sx + 10 + dir * 3} 146`} stroke={d.top.trim} strokeWidth="2.2" fill="none" />}
      {puff && <path d={`M${sx - 6 + dir * 3} 130Q${sx + dir * 3} 138 ${sx - 2 + dir * 3} 146M${sx + 4 + dir * 3} 130Q${sx + 8 + dir * 3} 138 ${sx + 5 + dir * 3} 146`} stroke="#000" strokeOpacity=".08" strokeWidth="2" fill="none" />}
      <g ref={reg(`${name}Fore`)}>
        {P(fore, sleeve ? d.skin[0] : `url(#${u}-top)`)}
        {d.arms.kind === 'guards' && <path d={`M${ex - 7} 186L${ex + 7} 186L${ex + 6} 206L${ex - 6} 206Z`} fill={d.arms.c} stroke="#3a2a22" strokeWidth=".8" />}
        {d.arms.kind === 'guards' && <path d={`M${ex - 6} 192H${ex + 6}M${ex - 6} 199H${ex + 6}`} stroke="#c9d3ea" strokeWidth=".9" />}
        {sleeve && <path d={`M${ex - 7} 178Q${ex} 184 ${ex + 7} 178`} stroke={d.top.trim} strokeWidth="2.2" fill="none" />}
        <path d={`M${ex - 6.5} 206H${ex + 6.5}`} stroke={d.top.trim} strokeWidth="2.4" />
        <g ref={reg(`${name}Hand`)}>
          {d.arms.kind === 'gloves'
            ? <g><ellipse cx={ex} cy="218" rx="7" ry="7.6" fill={d.arms.c} /><path d={`M${ex - 3} 222Q${ex} 226 ${ex + 3} 222`} stroke={d.skin[0]} strokeWidth="2.4" fill="none" /></g>
            : <g><ellipse cx={ex} cy="218" rx="6.6" ry="7.4" fill={`url(#${u}-skin)`} /><path d={`M${ex - 3} 221Q${ex} 224 ${ex + 3} 221`} stroke={d.skin[2]} strokeWidth=".8" fill="none" opacity=".6" /></g>}
          {holds && (
            <g ref={reg('can')} opacity="0" transform={`translate(${ex} 216)`}>
              <path d="M-9-4H9V12Q0 16-9 12Z" fill="#7bb2a6" stroke="#3f6f64" strokeWidth="1.2" />
              <path d="M9 0L24-8L26-5L11 5Z" fill="#7bb2a6" stroke="#3f6f64" strokeWidth="1.2" />
              <ellipse cx="25.5" cy="-7" rx="2.6" ry="3.6" fill="#5e9688" transform="rotate(-30 25.5 -7)" />
              <path d="M-6-4Q0-14 6-4" stroke="#3f6f64" strokeWidth="2" fill="none" />
            </g>
          )}
        </g>
      </g>
      {far && <path d={upper} fill="#0b1a14" opacity=".22" />}
    </g>
  );
}

function FrontTorso({ u, d, back = false }) {
  const f = d.gender === 'f';
  const t = d.top;
  return (
    <g>
      {/* bottom garment */}
      {d.bottom.kind === 'skirt' ? (
        <g>
          {P('M86 178C72 204 60 232 56 258Q100 270 144 258C140 232 128 204 114 178Z', `url(#${u}-under)`)}
          <path d="M56 258Q100 270 144 258" stroke={d.bottom.under[1]} strokeWidth="3" fill="none" />
          <g>{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={60 + i * 7.3} cy={259 + Math.sin(i / 11 * Math.PI) * 6} r="3" fill={d.bottom.under[0]} stroke={d.bottom.under[1]} strokeWidth=".6" />)}</g>
          {d.bottom.open && !back
            ? <g>{P('M86 178C76 200 66 226 60 248Q74 254 86 252C90 226 94 200 98 182Z', `url(#${u}-bottom)`)}{P('M114 178C124 200 134 226 140 248Q126 254 114 252C110 226 106 200 102 182Z', `url(#${u}-bottom)`)}
                {trimStroke('M60 248Q74 254 86 252C90 226 94 200 98 182', d.bottom.trim, '#fff')}{trimStroke('M140 248Q126 254 114 252C110 226 106 200 102 182', d.bottom.trim, '#fff')}</g>
            : <g>{P('M86 178C74 200 64 224 60 246Q100 258 140 246C136 224 126 200 114 178Z', `url(#${u}-bottom)`)}
                {trimStroke('M60 246Q100 258 140 246', d.bottom.trim, d.top.trim2 || '#fff', 3.6)}
                <path d="M78 200C74 216 70 230 68 244M100 188V250M122 200C126 216 130 230 132 244" stroke="#000" strokeOpacity=".09" strokeWidth="3" fill="none" />
                {d.bottom.motif === 'snow' && [70, 85, 100, 115, 130].map((x) => <g key={x} transform={`translate(${x} ${240 + Math.abs(x - 100) * 0.05})`} stroke="#fff" strokeWidth="1.1" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-3.6V3.6" />)}</g>)}
              </g>}
        </g>
      ) : null}
      {/* top */}
      {f ? (
        <g>
          {P('M77 124C76 146 82 166 86 182Q100 187 114 182C118 166 124 146 123 124Q100 117 77 124Z', `url(#${u}-top)`)}
          {t.corset && P('M82 150C83 162 85 172 87 182Q100 187 113 182C115 172 117 162 118 150Q100 156 82 150Z', `url(#${u}-corset)`)}
          {t.corset && trimStroke('M82 150Q100 156 118 150', t.trim2, '#fff', 2.4)}
          {t.corset && <path d="M94 156L106 164M106 156L94 164M94 166L106 174M106 166L94 174" stroke={t.trim2} strokeWidth="1" />}
          {t.lace && <path d="M100 128V180M95 140L105 146M105 140L95 146M95 152L105 158M105 152L95 158M95 164L105 170M105 164L95 170" stroke={t.lace} strokeWidth="1.1" fill="none" />}
          {!back && <path d="M88 124Q100 136 112 124" stroke={t.trim} strokeWidth="2.6" fill="#fff8f0" />}
        </g>
      ) : (
        <g>
          {P('M72 125C70 150 74 176 78 196C76 214 72 228 70 238Q100 247 130 238C128 228 124 214 122 196C126 176 130 150 128 125Q100 117 72 125Z', `url(#${u}-top)`)}
          {t.vest && P('M84 128C84 160 86 186 88 200L100 204L112 200C114 186 116 160 116 128Q100 136 84 128Z', t.c[2])}
          {!back && <path d="M100 136V238" stroke={t.c[2]} strokeWidth="1.6" />}
          {!back && trimStroke('M100 136V238', t.trim, t.trim2, 2.4)}
          {trimStroke('M70 236Q100 245 130 236', t.trim, t.trim2, 3.6)}
          <path d="M80 160C80 180 82 200 82 228M120 160C120 180 118 200 118 228" stroke="#000" strokeOpacity=".08" strokeWidth="3" fill="none" />
          {!back && <path d="M88 124L100 140L112 124" fill={t.collar} stroke={t.trim} strokeWidth="1.6" />}
        </g>
      )}
      {/* belt + pouch */}
      <g>
        <path d={f ? 'M84 176Q100 181 116 176L117 183Q100 188 83 183Z' : 'M77 192Q100 198 123 192L124 201Q100 207 76 201Z'} fill={d.belt[0]} />
        <rect x={f ? 96 : 95} y={f ? 176 : 193} width="9" height="8" rx="1.5" fill="none" stroke={d.belt[1]} strokeWidth="1.8" />
        {!back && d.pouch === 'compass' && <g transform="translate(118 200)"><rect width="13" height="15" rx="3" fill="#7a4d2e" /><circle cx="6.5" cy="7.5" r="4" fill="#e1b54f" stroke="#5a3a25" /><path d="M6.5 5V10" stroke="#a5302f" strokeWidth="1.2" /></g>}
        {!back && d.pouch === 'book' && <g transform="translate(116 200)"><rect width="14" height="16" rx="2" fill="#4a3a34" /><rect x="2" y="2" width="10" height="12" fill="#c9d3ea" /><path d="M7 2V14" stroke="#6c79b3" /></g>}
        {!back && d.pouch === 'charm' && <g transform="translate(110 184)"><path d="M0 0V8" stroke="#b9a7f2" /><rect x="-5" y="8" width="10" height="12" rx="2" fill="#8f9fe0" /><path d="M-3 11H3M-3 14H3" stroke="#fff" /></g>}
        {!back && d.pouch === 'tools' && <g transform="translate(110 182)"><rect width="12" height="13" rx="2" fill="#7a4a2d" /><path d="M3-6V4M8-8V4" stroke="#e0a33a" strokeWidth="1.6" /><circle cx="3" cy="-7" r="1.6" fill="#c15c7b" /><rect x="-14" width="11" height="11" rx="2" fill="#8a5a38" /></g>}
      </g>
    </g>
  );
}

function CapeBack({ u, d, side = false }) {
  const k = d.cape.kind;
  if (side) return <SideCapeBack u={u} d={d} />;
  if (k === 'cloak') return P('M68 126C54 170 48 240 46 302Q100 316 154 302C152 240 146 170 132 126Z', `url(#${u}-cape)`);
  if (k === 'shortcape') return P('M66 126C56 150 54 176 56 202Q100 214 144 202C146 176 144 150 134 126Z', `url(#${u}-cape)`);
  return P('M66 126C56 148 54 166 56 188Q100 200 144 188C146 166 144 148 134 126Z', `url(#${u}-cape)`);
}

function CapeFront({ u, d, side = false, back = false }) {
  const c = d.cape;
  if (side) return <SideCapeFront u={u} d={d} />;
  if (back) {
    return (
      <g>
        <CapeBack u={u} d={d} />
        {trimStroke(c.kind === 'cloak' ? 'M46 302Q100 316 154 302' : c.kind === 'shortcape' ? 'M56 202Q100 214 144 202' : 'M56 188Q100 200 144 188', c.clasp, c.lining, 3.4)}
        {c.hood && P('M76 124C76 112 86 106 100 106C114 106 124 112 124 124C116 140 84 140 76 124Z', c.c[1])}
        <path d="M86 150C84 190 82 240 80 290M114 150C116 190 118 240 120 290" stroke="#000" strokeOpacity=".1" strokeWidth="3" fill="none" />
      </g>
    );
  }
  if (c.kind === 'cloak') {
    return (
      <g>
        {P('M70 124C62 170 58 240 56 302L74 304C76 240 80 180 86 128Z', `url(#${u}-cape)`)}
        {P('M130 124C138 170 142 240 144 302L126 304C124 240 120 180 114 128Z', `url(#${u}-cape)`)}
        {trimStroke('M86 128C80 180 76 240 74 304', c.clasp, c.lining, 3)}
        {trimStroke('M114 128C120 180 124 240 126 304', c.clasp, c.lining, 3)}
        {P('M80 124Q100 112 120 124L116 112Q100 104 84 112Z', c.c[1])}
        <circle cx="100" cy="128" r="4" fill={c.clasp} stroke={c.c[2]} />
      </g>
    );
  }
  const hem = c.kind === 'shortcape' ? 'M56 160Q78 172 100 166Q122 172 144 160' : 'M56 158Q78 170 100 164Q122 170 144 158';
  return (
    <g>
      {P(`M68 124Q100 116 132 124C142 136 146 148 144 160${c.kind === 'shortcape' ? 'Q122 172 100 166Q78 172 56 160' : 'Q122 170 100 164Q78 170 56 158'}C54 148 58 136 68 124Z`, `url(#${u}-cape)`)}
      {trimStroke(hem, c.clasp, c.lining, 3)}
      {c.fur && <path d="M70 124Q100 112 130 124" stroke={c.fur} strokeWidth="8" strokeLinecap="round" fill="none" />}
      {c.fur && <path d="M70 124Q100 112 130 124" stroke="#e4e9f7" strokeWidth="2" strokeDasharray="2 3" fill="none" />}
      {c.hood && <path d="M72 126C70 118 76 112 84 111Q100 108 116 111C124 112 130 118 128 126Q100 120 72 126Z" fill={c.c[1]} />}
      {c.bow ? <g transform="translate(100 128)"><path d="M0 0C-8-8-16-4-14 4C-12 10-4 6 0 0C4 6 12 10 14 4C16-4 8-8 0 0Z" fill={c.bow} /><path d="M-2 2L-6 16M2 2L6 16" stroke={c.bow} strokeWidth="3" strokeLinecap="round" /><circle r="3" fill="#fff" /></g>
        : <circle cx="100" cy="128" r="4.2" fill={c.clasp} stroke={c.c[2]} />}
    </g>
  );
}

function Head({ u, d, reg, view }) {
  const hs = HAIR[d.style];
  const back = view === 'back';
  return (
    <g ref={reg('head')}>
      <path d="M93 106H107V128H93Z" fill={d.skin[1]} />
      {!back && (
        <g>
          <path d="M62 72C62 48 80 36 100 36C120 36 138 48 138 72C138 92 128 104 112 112C106 115.5 94 115.5 88 112C72 104 62 92 62 72Z" fill={`url(#${u}-skin)`} />
          <ellipse cx="62" cy="86" rx="4" ry="6" fill={d.skin[1]} /><ellipse cx="138" cy="86" rx="4" ry="6" fill={d.skin[1]} />
          <g ref={reg('face')}>
            <ellipse cx="76" cy="99" rx="8" ry="4.5" fill={`url(#${u}-blush)`} />
            <ellipse cx="124" cy="99" rx="8" ry="4.5" fill={`url(#${u}-blush)`} />
            <FrontEye x={83} u={u} d={d} reg={reg} side={-1} view={view} />
            <FrontEye x={117} u={u} d={d} reg={reg} side={1} view={view} />
            <path ref={reg('browL')} d="M74 69Q83 64 91 68" stroke={d.hair[0]} strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path ref={reg('browR')} d="M109 68Q117 64 126 69" stroke={d.hair[0]} strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M100 96L99 99" stroke={d.skin[2]} strokeWidth="1.2" strokeLinecap="round" />
            <Mouths reg={reg} />
          </g>
        </g>
      )}
      {back && <path d={hs.backView || hs.back} fill={`url(#${u}-hair)`} />}
      <g ref={reg('hairFront')}>
        {!back && <path d={hs.extra} fill={`url(#${u}-hair)`} />}
        {back ? <path d="M58 70C60 46 78 30 100 30C122 30 140 46 142 70C130 60 116 56 100 56C84 56 70 60 58 70Z" fill={d.hair[0]} opacity=".35" />
          : <path d={hs.bangs} fill={`url(#${u}-hair)`} />}
        <path d={hs.shine} stroke={d.hair[2]} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".55" />
        <path d={hs.shine} stroke="#fff" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity=".5" transform="translate(0 2)" />
        {!back && <path d="M80 40C84 52 82 60 78 66M104 34C104 46 102 56 98 62M122 40C120 52 118 58 116 64" stroke={d.hair[0]} strokeWidth="1.2" fill="none" opacity=".5" />}
      </g>
      <Accessory d={d} />
    </g>
  );
}

function SideHead({ u, d, reg }) {
  const longHair = d.style === 'long';
  const buns = d.style === 'buns';
  return (
    <g ref={reg('head')}>
      <path d="M94 106H108V128H94Z" fill={d.skin[1]} />
      <path d="M68 72C68 48 84 36 102 36C122 36 136 48 137 66C138 76 141 84 143 90C144 93 141 95 138 96C139 103 133 109 123 112C112 116 97 116 87 110C74 102 68 88 68 72Z" fill={`url(#${u}-skin)`} />
      <g ref={reg('face')}>
        <ellipse cx="128" cy="100" rx="6" ry="3.6" fill={`url(#${u}-blush)`} />
        <g transform="translate(125 85)">
          <clipPath id={`${u}-side-eye`}><path d="M-5-10C2-11 6-6 6 1C6 8 2 11-3 10C-6 4-6-4-5-10Z" /></clipPath>
          <g ref={reg('eyeOpen1')}>
            <path d="M-5-10C2-11 6-6 6 1C6 8 2 11-3 10C-6 4-6-4-5-10Z" fill="#fffdfb" />
            <g clipPath={`url(#${u}-side-eye)`}>
              <g ref={reg('iris1')}>
                <ellipse cx="2" cy="1" rx="4.6" ry="8.6" fill={`url(#${u}-iris)`} />
                <ellipse cx="2.6" cy="1.4" rx="2.2" ry="4.8" fill={d.eye[0]} opacity=".9" />
                <circle cx="0.8" cy="-3" r="2.1" fill="#fff" />
              </g>
              <rect ref={reg('lid1')} x="-8" y="-12" width="16" height="24" fill={d.skin[0]} transform="scale(1 0)" />
            </g>
            <g ref={reg('lash1')}><path d="M-7-8Q0-15 8-6L8.5-8Q0-17-8-10Z" fill="#2a1f24" /><path d="M8-6L11-8L8.4-4Z" fill="#2a1f24" /></g>
          </g>
          <path ref={reg('eyeHappy1')} opacity="0" d="M-5 2Q1-7 7 1" stroke="#2a1f24" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path ref={reg('eyeShut1')} opacity="0" d="M-5-1Q1 4 7-1" stroke="#2a1f24" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
        <path ref={reg('browR')} d="M118 69Q126 65 133 69" stroke={d.hair[0]} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path ref={reg('browL')} d="M0 0" />
        <Mouths reg={reg} x={135} y={104} side />
      </g>
      <ellipse cx="96" cy="86" rx="5" ry="7" fill={d.skin[1]} />
      <g ref={reg('hairFront')}>
        {/* crown and back of head */}
        <path d={`M66 84C60 46 80 28 102 28C122 28 138 42 138 62C130 58 122 60 116 66C110 58 100 60 96 70C92 66 86 70 84 80C80 76 72 80 70 92Z`} fill={`url(#${u}-hair)`} />
        {d.style === 'messy' && <path d="M100 30C96 16 108 8 116 12C108 16 106 22 108 30ZM138 62L146 58L138 70L144 72L134 76Z" fill={`url(#${u}-hair)`} />}
        {d.style === 'sidebang' && <path d="M112 34C126 38 138 50 140 72C140 82 136 92 132 98C132 86 128 74 120 66C118 56 116 46 112 34Z" fill={`url(#${u}-hair)`} />}
        {(longHair || buns) && <path d="M116 34C130 40 140 54 140 68L132 64L130 72L124 62Z" fill={`url(#${u}-hair)`} />}
        <path d="M76 42C88 34 110 32 124 40" stroke={d.hair[2]} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".55" />
        <path d="M70 70C74 60 80 52 90 48M80 84C82 72 88 64 98 60" stroke={d.hair[0]} strokeWidth="1.2" fill="none" opacity=".5" />
      </g>
      <Accessory d={d} side />
    </g>
  );
}

function SideBackHair({ u, d }) {
  if (d.style === 'long') return <path d="M70 60C58 100 56 160 60 240Q76 250 96 240C92 180 92 120 96 70Z" fill={`url(#${u}-hair)`} />;
  if (d.style === 'buns') return <g><path d="M70 66C62 90 62 112 70 126L94 120C90 100 90 84 94 70Z" fill={`url(#${u}-hair)`} /></g>;
  if (d.style === 'sidebang') return <path d="M68 70C62 92 64 106 72 116L96 110C92 96 92 84 94 72Z" fill={`url(#${u}-hair)`} />;
  return <path d="M68 70C62 90 64 104 72 112L94 108C90 94 90 82 94 72Z" fill={`url(#${u}-hair)`} />;
}

/* ------------------------------------------------------------ side view
 * Facing right. The torso has real depth (chest at x≈121, back at x≈83),
 * garments are drawn over both legs, and every outfit keeps the pieces and
 * colours of its front view. */
function SideCapeBack({ u, d }) {
  const c = d.cape;
  if (c.kind === 'cloak') {
    // a long cloak falling from the shoulders, lining showing at the front edge
    return (
      <g>
        {P('M86 122C70 150 60 210 54 300Q62 310 80 308Q96 306 108 302C106 250 106 190 112 130C106 122 96 118 86 122Z', `url(#${u}-cape)`)}
        <path d="M112 130C106 190 106 250 108 302" stroke={c.lining} strokeWidth="3" fill="none" opacity=".8" />
        {trimStroke('M54 300Q62 310 80 308Q96 306 108 302', c.clasp, c.lining, 3)}
        <path d="M78 150C70 200 66 250 64 296M94 150C90 200 88 250 88 300" stroke="#000" strokeOpacity=".14" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const deep = c.kind === 'shortcape' ? 204 : 170;
  return (
    <g>
      {P(`M84 122C72 136 68 ${deep - 40} 70 ${deep}Q84 ${deep + 8} 100 ${deep - 6}C98 160 96 140 98 124Z`, `url(#${u}-cape)`)}
      {trimStroke(`M70 ${deep}Q84 ${deep + 8} 100 ${deep - 6}`, c.clasp, c.lining, 2.8)}
      {c.fur && <path d={`M70 ${deep}Q84 ${deep + 8} 100 ${deep - 6}`} stroke={c.fur} strokeWidth="7" strokeLinecap="round" fill="none" />}
      {c.hood && P('M74 110C68 116 68 130 76 138C84 142 94 138 98 130C96 122 90 112 80 108Z', c.c[1])}
      {c.hood && <path d="M76 116C74 124 76 132 82 136" stroke={c.c[2]} strokeWidth="1.6" fill="none" opacity=".8" />}
    </g>
  );
}

function SideCapeFront({ u, d }) {
  const c = d.cape;
  if (c.kind === 'cloak') {
    // collar and the front panel over the shoulder
    return (
      <g>
        {P('M96 118Q108 112 118 120L120 132Q112 128 104 130Z', c.c[1])}
        {P('M104 124Q116 124 120 132C118 150 114 160 110 168Q104 156 102 140Z', `url(#${u}-cape)`)}
        <path d="M110 168C114 158 118 146 120 132" stroke={c.lining} strokeWidth="2.2" fill="none" />
        <circle cx="116" cy="128" r="3.2" fill={c.clasp} stroke={c.c[2]} />
      </g>
    );
  }
  const front = c.kind === 'shortcape' ? 176 : 156;
  return (
    <g>
      {P(`M92 120Q104 114 118 120C124 130 126 ${front - 14} 122 ${front}Q108 ${front + 6} 96 ${front - 2}C92 146 90 132 92 120Z`, `url(#${u}-cape)`)}
      {trimStroke(`M96 ${front - 2}Q108 ${front + 6} 122 ${front}`, c.clasp, c.lining, 2.6)}
      {c.fur && <path d={`M96 ${front - 2}Q108 ${front + 6} 122 ${front}`} stroke={c.fur} strokeWidth="7" strokeLinecap="round" fill="none" />}
      {c.fur && <path d="M92 122Q104 112 118 120" stroke={c.fur} strokeWidth="7" strokeLinecap="round" fill="none" />}
      {c.fur && <path d={`M96 ${front - 2}Q108 ${front + 6} 122 ${front}`} stroke="#e4e9f7" strokeWidth="2" strokeDasharray="2 3" fill="none" />}
      {c.hood && <path d="M92 122C88 116 90 110 96 108" stroke={c.c[1]} strokeWidth="5" strokeLinecap="round" fill="none" />}
      {c.bow
        ? <g transform="translate(120 128)"><path d="M0 0C-4-8-12-6-11 0C-10 6-4 4 0 0C3 6 9 7 10 1C11-6 4-8 0 0Z" fill={c.bow} /><path d="M0 2L-3 13M1 2L4 12" stroke={c.bow} strokeWidth="2.6" strokeLinecap="round" /><circle r="2.4" fill="#fff" /></g>
        : <circle cx="118" cy="126" r="3.4" fill={c.clasp} stroke={c.c[2]} />}
    </g>
  );
}

function SideTorso({ u, d }) {
  const f = d.gender === 'f';
  const t = d.top; const b = d.bottom;
  if (f) {
    const tiers = b.motif === 'snow';
    return (
      <g>
        {/* skirt: petticoat, then the skirt itself, flaring a little more at the back */}
        {P('M88 180C76 206 66 232 62 260Q98 272 136 258C132 232 124 206 114 180Z', `url(#${u}-under)`)}
        <g>{Array.from({ length: 11 }, (_, i) => <circle key={i} cx={64 + i * 7} cy={261 + Math.sin(i / 10 * Math.PI) * 4.5} r="2.8" fill={b.under[0]} stroke={b.under[1]} strokeWidth=".6" />)}</g>
        {b.open
          ? <g>
              {P('M88 180C78 204 68 228 62 250Q78 258 96 254C100 230 104 206 106 184Z', `url(#${u}-bottom)`)}
              {trimStroke('M62 250Q78 258 96 254C100 230 104 206 106 184', b.trim, '#fff', 2.8)}
              <path d="M74 214C72 226 70 236 68 246M86 206C84 222 84 236 84 250" stroke="#000" strokeOpacity=".09" strokeWidth="3" fill="none" />
            </g>
          : <g>
              {P('M88 180C78 204 70 226 66 250Q100 262 132 248C128 226 122 204 114 180Z', `url(#${u}-bottom)`)}
              {tiers && P('M78 214Q100 222 124 212L127 224Q100 234 74 226Z', b.c[0], { opacity: 0.55 })}
              {trimStroke('M66 250Q100 262 132 248', b.trim, t.trim2 || '#fff', 3.2)}
              {tiers && <path d="M74 226Q100 234 127 224" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".8" />}
              <path d="M84 196C80 214 76 232 74 248M102 190V254M118 196C122 214 126 230 128 246" stroke="#000" strokeOpacity=".08" strokeWidth="3" fill="none" />
              {tiers && [80, 96, 112, 124].map((x, i) => <g key={x} transform={`translate(${x} ${242 + (i % 2) * 3})`} stroke="#fff" strokeWidth="1.1" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-3.2V3.2" />)}</g>)}
            </g>}
        {/* bodice: real chest and back curves */}
        {P('M92 122C86 134 84 150 86 166C87 174 88 180 89 184Q102 188 115 184C117 176 118 168 119 160C123 154 124 146 121 138C119 130 115 124 110 122Q100 118 92 122Z', `url(#${u}-top)`)}
        <path d="M110 122C118 130 122 140 121 150" stroke="#fff" strokeOpacity=".45" strokeWidth="2.2" fill="none" />
        {t.corset && P('M88 152C88 164 89 176 89 184Q102 188 115 184C117 174 118 164 118 154Q102 158 88 152Z', `url(#${u}-corset)`)}
        {t.corset && trimStroke('M88 152Q102 158 118 154', t.trim2, '#fff', 2.2)}
        {t.corset && <path d="M108 160L116 166M116 160L108 166M108 170L116 176M116 170L108 176" stroke={t.trim2} strokeWidth="1" />}
        {t.lace && <path d="M117 130C120 142 120 156 116 172M114 138L121 142M113 150L120 153M112 162L118 164" stroke={t.lace} strokeWidth="1.1" fill="none" />}
        <path d="M104 122Q112 132 118 124" stroke={t.trim} strokeWidth="2.4" fill="#fff8f0" />
        {/* belt and pouch at the hip */}
        <path d="M88 178Q102 183 116 178L117 185Q102 190 87 185Z" fill={d.belt[0]} />
        <rect x="106" y="178" width="8" height="7" rx="1.5" fill="none" stroke={d.belt[1]} strokeWidth="1.6" />
        {d.pouch === 'charm' && <g transform="translate(96 186)"><path d="M0 0V7" stroke="#b9a7f2" /><rect x="-5" y="7" width="10" height="12" rx="2" fill="#8f9fe0" /><path d="M-3 10H3M-3 13H3" stroke="#fff" /></g>}
        {d.pouch === 'tools' && <g transform="translate(86 184)"><rect width="13" height="14" rx="2" fill="#7a4a2d" /><path d="M3-6V4M9-8V4" stroke="#e0a33a" strokeWidth="1.6" /><circle cx="3" cy="-7" r="1.6" fill="#c15c7b" /><path d="M2 4H11" stroke="#e0a33a" strokeWidth="1.2" /></g>}
      </g>
    );
  }
  return (
    <g>
      {/* tunic to mid-thigh, with a side vent */}
      {P('M90 122C82 138 80 160 82 182C83 202 84 220 84 238Q104 246 122 238C121 222 119 206 117 194C119 178 122 162 121 146C120 136 116 126 110 122Q100 118 90 122Z', `url(#${u}-top)`)}
      {t.vest && P('M96 128C92 150 92 176 94 196L118 196C118 176 120 156 119 140C116 132 110 128 104 126Z', t.c[2])}
      {t.vest && trimStroke('M104 126C110 128 116 132 119 140C120 156 118 176 118 196', t.trim, t.trim2, 2)}
      <path d="M110 122C116 130 120 140 121 150" stroke="#fff" strokeOpacity=".3" strokeWidth="2.2" fill="none" />
      <path d="M100 206L102 238" stroke={t.c[2]} strokeWidth="1.6" />
      {trimStroke('M84 236Q104 244 122 236', t.trim, t.trim2, 3.4)}
      <path d="M88 150C86 176 86 206 88 230M112 206C114 218 116 228 116 236" stroke="#000" strokeOpacity=".08" strokeWidth="3" fill="none" />
      {/* collar */}
      <path d="M104 121L114 132L110 138Q106 130 102 124Z" fill={t.collar} stroke={t.trim} strokeWidth="1.3" />
      {/* belt with buckle and pouch */}
      <path d="M82 190Q102 196 120 190L121 200Q102 206 81 200Z" fill={d.belt[0]} />
      <rect x="109" y="190" width="9" height="9" rx="1.5" fill="none" stroke={d.belt[1]} strokeWidth="1.8" />
      {d.pouch === 'compass' && <g transform="translate(84 198)"><rect width="14" height="16" rx="3" fill="#7a4d2e" /><path d="M0 5H14" stroke="#5a3a25" strokeWidth="1.2" /><circle cx="7" cy="10" r="3.6" fill="#e1b54f" stroke="#5a3a25" /><path d="M7 8V12" stroke="#a5302f" strokeWidth="1.1" /></g>}
      {d.pouch === 'book' && <g transform="translate(84 198)"><rect width="14" height="17" rx="2" fill="#4a3a34" /><rect x="2" y="2" width="10" height="13" fill="#c9d3ea" /><path d="M7 2V15" stroke="#6c79b3" /></g>}
    </g>
  );
}

export function RigView({ id, view, uid, reg }) {
  const d = DESIGNS[id];
  const u = `${uid}-${view}`;
  const r = (name) => reg(`${view}:${name}`);
  if (view === 'side') {
    return (
      <svg viewBox="0 0 200 340" className="rig-view" data-view="side" aria-hidden="true">
        <Defs u={u} d={d} />
        <g ref={r('body')}>
          <g ref={r('cape')}><CapeBack u={u} d={d} side /></g>
          <g ref={r('hairBack')}><SideBackHair u={u} d={d} /></g>
          <g transform="translate(-6 0)"><Arm u={u} d={d} x={100} reg={r} name="armR" side far /></g>
          <Leg u={u} d={d} x={100} reg={r} name="legR" side far dx={-5} />
          <Leg u={u} d={d} x={100} reg={r} name="legL" side />
          <g ref={r('hem')}><SideTorso u={u} d={d} /></g>
          <CapeFront u={u} d={d} side />
          <SideHead u={u} d={d} reg={r} />
          <Arm u={u} d={d} x={100} reg={r} name="armL" side holds />
        </g>
      </svg>
    );
  }
  const back = view === 'back';
  return (
    <svg viewBox="0 0 200 340" className="rig-view" data-view={view} aria-hidden="true">
      <Defs u={u} d={d} />
      <g ref={r('body')}>
        {!back && <g ref={r('cape')}><CapeBack u={u} d={d} /></g>}
        {!back && <g ref={r('hairBack')}><path d={HAIR[d.style].back} fill={`url(#${u}-hair)`} /></g>}
        <Leg u={u} d={d} x={90} reg={r} name="legL" />
        <Leg u={u} d={d} x={110} reg={r} name="legR" />
        {/* The torso is drawn twice, split at the hips: the upper copy never
            changes, the lower copy (skirt, tunic hem) folds into a lap when
            the character sits facing us. */}
        <defs>
          <clipPath id={`${u}-above-hips`}><rect x="-40" y="-40" width="280" height="241" /></clipPath>
          <clipPath id={`${u}-below-hips`}><rect x="-40" y="199.5" width="280" height="200" /></clipPath>
        </defs>
        <g ref={r('hem')}>
          <g clipPath={`url(#${u}-above-hips)`}><FrontTorso u={u} d={d} back={back} /></g>
          <g ref={r('lap')} clipPath={`url(#${u}-below-hips)`}><FrontTorso u={u} d={d} back={back} /></g>
        </g>
        {back && <g ref={r('cape')}><CapeFront u={u} d={d} back /></g>}
        <Arm u={u} d={d} x={back ? 126 : 74} reg={r} name="armL" holds={back} />
        <Arm u={u} d={d} x={back ? 74 : 126} reg={r} name="armR" holds={!back} />
        {!back && <CapeFront u={u} d={d} />}
        {back && d.style === 'long' && <path d="M56 100C52 150 55 200 66 236Q83 245 100 240Q117 245 134 236C145 200 148 150 144 100Z" fill={`url(#${u}-hair)`} />}
        {back && d.style === 'long' && <path d="M76 120C74 160 76 200 81 233M100 118V238M124 120C126 160 124 200 119 233" stroke={d.hair[2]} strokeWidth="1.4" fill="none" opacity=".45" />}
        <Head u={u} d={d} reg={r} view={view} />
      </g>
    </svg>
  );
}
