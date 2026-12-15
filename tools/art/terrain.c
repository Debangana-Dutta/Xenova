// Heightfield renderer for Xenova landscapes (voxel-space style, planar slices).
// Build: gcc -O3 -march=native -ffast-math -shared -fPIC terrain.c -o libterrain.so
// Called from Python through ctypes (see terrain.py).
#include <math.h>
#include <stdlib.h>

static inline float clampf(float v, float a, float b) { return v < a ? a : (v > b ? b : v); }

static inline void sample(const float *hm, const float *col, int N, float x, float y, float *h, float *c) {
    // bilinear; wraps in x (terrain is tileable sideways), clamps in y
    x = fmodf(x, (float)(N - 1)); if (x < 0) x += (float)(N - 1);
    y = clampf(y, 0.f, (float)N - 1.001f);
    int ix = (int)x, iy = (int)y;
    float fx = x - ix, fy = y - iy;
    int i00 = iy * N + ix, i10 = i00 + 1, i01 = i00 + N, i11 = i01 + 1;
    float w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    *h = hm[i00] * w00 + hm[i10] * w10 + hm[i01] * w01 + hm[i11] * w11;
    for (int k = 0; k < 3; k++)
        c[k] = col[i00 * 3 + k] * w00 + col[i10 * 3 + k] * w10 + col[i01 * 3 + k] * w01 + col[i11 * 3 + k] * w11;
}

// out_rgba: H*W*4 (straight alpha), out_depth: H*W (0 where sky)
void render(const float *hm, const float *col, int N,
            float *out_rgba, float *out_depth, int W, int H,
            float cx, float cy, float cz, float yaw, float fov, float horizon,
            float zmin, float zmax, float step,
            const float *fog_rgb, float fog_density, float fog_height, float fog_falloff, float fog_max,
            float water_level, const float *water_rgb, const float *zstart) {
    float fx = cosf(yaw), fy = sinf(yaw);
    float rx = -fy, ry = fx;
    float t = tanf(fov * 0.5f);
    float focal = (W * 0.5f) / t;
    for (int i = 0; i < W * H; i++) { out_depth[i] = 0; out_rgba[i * 4 + 3] = 0; }
    for (int x = 0; x < W; x++) {
        float u = (2.f * (x + 0.5f) / W - 1.f) * t;
        float dxw = fx + rx * u, dyw = fy + ry * u;
        float ybuf = (float)H;
        float z = zmin;
        if (zstart) z = fmaxf(zmin, zstart[x]);
        float prgb[3] = {-1.f, 0.f, 0.f};
        while (z < zmax && ybuf > 0) {
            float wx = cx + dxw * z, wy = cy + dyw * z;
            float h, c[3];
            sample(hm, col, N, wx, wy, &h, c);
            int water = 0;
            if (water_level > -1e8f && h < water_level) { h = water_level; water = 1; }
            float sy = horizon - (h - cz) * focal / z;
            if (sy < ybuf) {
                // aerial perspective + height fog
                float hf = expf(-fmaxf(h - fog_height, 0.f) / fog_falloff);
                float f = 1.f - expf(-z * fog_density * (0.35f + 0.65f * hf));
                f = clampf(f, 0.f, fog_max);
                float rgb[3];
                for (int k = 0; k < 3; k++) {
                    float base = water ? water_rgb[k] : c[k];
                    rgb[k] = base * (1 - f) + fog_rgb[k] * f;
                }
                if (prgb[0] < 0) { prgb[0] = rgb[0]; prgb[1] = rgb[1]; prgb[2] = rgb[2]; }
                int y0 = (int)floorf(sy);
                int yend = (int)ceilf(ybuf);
                float span = ybuf - sy;
                if (yend > H) yend = H;
                for (int y = (y0 < 0 ? 0 : y0); y < yend; y++) {
                    int idx = y * W + x;
                    float cov = fminf((float)(y + 1), ybuf) - fmaxf((float)y, sy);
                    if (cov <= 0.f) continue;
                    float a0 = out_rgba[idx * 4 + 3];
                    if (a0 >= 1.f) continue;
                    // pixels are filled near-to-far, so new colour goes *under* what is there
                    float add = fminf(cov, 1.f - a0); // slice coverages are disjoint: add, do not multiply
                    // interpolate from this slice (top of span) to the nearer slice (bottom)
                    float tt = span > 1e-4f ? clampf(((y + 0.5f) - sy) / span, 0.f, 1.f) : 0.f;
                    if (span > 6.f) tt = 0.f; // large jumps are occlusion edges, not smooth ground
                    for (int k = 0; k < 3; k++) out_rgba[idx * 4 + k] += (rgb[k] * (1 - tt) + prgb[k] * tt) * add;
                    out_rgba[idx * 4 + 3] = a0 + add;
                    if (out_depth[idx] == 0) out_depth[idx] = water ? -z : z;
                }
                ybuf = sy;
                if (ybuf < 0) ybuf = 0;
                prgb[0] = rgb[0]; prgb[1] = rgb[1]; prgb[2] = rgb[2];
            }
            z += step * z + 0.02f;
        }
    }
    // un-premultiply
    for (int i = 0; i < W * H; i++) {
        float a = out_rgba[i * 4 + 3];
        if (a > 1e-5f) for (int k = 0; k < 3; k++) out_rgba[i * 4 + k] /= a;
    }
}
