/* Two Birds, One Board: shaders.js (engineer B)
   All shared GLSL, as strings. One paper-and-wash include is used by every material, so the whole picture sits on one sheet.
   Written in GLSL ES 1.00, which both WebGL1 and WebGL2 accept, so there is one source for both paths.
   Defines window.BBShaders. No drawing happens here. */
(function () {
'use strict';

/* attribute slots, fixed for every program */
var ATTR = ['aPos', 'aNrm', 'aUv', 'aCol', 'aAux', 'aJoints', 'aWeights', 'aM0', 'aM1', 'aM2', 'aM3', 'aTint'];

var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

/* ---- the vertex shader for meshes. Defines: SKIN, HULL (ink contour), DEPTH (shadow pass), BILL (camera-facing quads) ---- */
var VS_MESH = [
'attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aAux;',
'attribute vec4 aM0; attribute vec4 aM1; attribute vec4 aM2; attribute vec4 aM3; attribute vec4 aTint;',
'#ifdef SKIN',
'attribute vec4 aJoints; attribute vec4 aWeights; uniform vec4 uJ[36];',
'#endif',
'uniform mat4 uVP; uniform mat4 uSVP; uniform vec2 uRes; uniform float uHullPx; uniform vec3 uCam; uniform vec3 uCamR; uniform vec3 uCamU;',
'varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv; varying vec4 vCol; varying vec4 vAux; varying vec4 vTint; varying vec4 vS; varying float vShape;',
'float hv(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }',
'void main(){',
'  vec3 p = aPos; vec3 n = aNrm;',
'#ifdef SKIN',
'  vec3 sp = vec3(0.0); vec3 sn = vec3(0.0);',
'  for (int k = 0; k < 4; k++) {',
'    float w = aWeights[k]; int j = int(aJoints[k] + 0.5) * 3;',
'    vec4 r0 = uJ[j]; vec4 r1 = uJ[j + 1]; vec4 r2 = uJ[j + 2];',
'    sp += w * vec3(dot(r0, vec4(p, 1.0)), dot(r1, vec4(p, 1.0)), dot(r2, vec4(p, 1.0)));',
'    sn += w * vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n));',
'  }',
'  p = sp; n = sn;',
'#endif',
'  vShape = aM3.w;',
'  mat4 M = mat4(aM0, aM1, aM2, vec4(aM3.xyz, 1.0));',
'#ifdef BILL',
'  vec3 c = M[3].xyz; float sz = length(M[0].xyz);',
'  vec4 w4 = vec4(c + (uCamR * p.x + uCamU * p.y) * sz, 1.0);',
'  vec3 wn = normalize(uCam - c);',
'#else',
'  vec4 w4 = M * vec4(p, 1.0);',
'  vec3 wn = normalize(mat3(M[0].xyz, M[1].xyz, M[2].xyz) * n);',
'#endif',
'  vW = w4.xyz; vN = wn; vO = aPos; vUv = aUv; vCol = aCol; vAux = aAux; vTint = aTint;',
'  vS = uSVP * w4;',
'  vec4 clip = uVP * w4;',
'#ifdef HULL',
'  vec4 c2 = uVP * vec4(w4.xyz + wn * 0.01, 1.0);',
'  vec2 d = (c2.xy / c2.w - clip.xy / clip.w) * uRes;',
'  float l = length(d);',
'  float wv = uHullPx * (0.7 + 0.6 * hv(floor(aPos * 9.0)));',
'  if (l > 1e-5) clip.xy += d / l * wv * 2.0 / uRes * clip.w;',
'  clip.z += 0.0006 * clip.w;',
'#endif',
'  gl_Position = clip;',
'}'].join('\n');

/* ---- ribbons: camera-facing strips along a polyline, with a least width in pixels ---- */
var VS_RIBBON = [
'attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aAux;',
'attribute vec4 aM0; attribute vec4 aM1; attribute vec4 aM2; attribute vec4 aM3; attribute vec4 aTint;',
'uniform mat4 uVP; uniform vec2 uRes; uniform float uPxPerUnit; uniform float uXray; uniform float uXmode; uniform float uDpr;',
'varying vec4 vCol; varying vec4 vAux; varying vec4 vTint; varying vec2 vUv; varying vec3 vW;',
'void main(){',
'  mat4 M = mat4(aM0, aM1, aM2, vec4(aM3.xyz, 1.0));',
'  vec4 w0 = M * vec4(aPos, 1.0);',
'  vec4 w1 = M * vec4(aPos + aNrm * 0.05, 1.0);',
'  vec4 c0 = uVP * w0; vec4 c1 = uVP * w1;',
'  vec2 d = (c1.xy / max(c1.w, 1e-4) - c0.xy / max(c0.w, 1e-4)) * uRes;',
'  float l = length(d); d = l > 1e-6 ? d / l : vec2(1.0, 0.0);',
'  vec2 nn = vec2(-d.y, d.x);',
'  float px = max(aAux.w * uDpr, min(aAux.z * uPxPerUnit / max(c0.w, 0.6), 7.0 * uDpr));',   /* [integration] a wire at or behind the eye keeps a sane width: with the eye inside the cage it used to fill the picture */
'  if (uXmode > 1.5 && uXmode < 2.5) px = mix(px, 0.5 * uDpr, uXray);',
'  c0.xy += nn * aAux.x * px * 2.0 / uRes * c0.w;',
'  vCol = aCol; vAux = aAux; vTint = aTint; vUv = aUv; vW = w0.xyz;',
'  gl_Position = c0;',
'}'].join('\n');

/* ---- the full-screen triangle for the sky ---- */
var VS_SKY = [
'attribute vec3 aPos; varying vec2 vP;',
'void main(){ vP = aPos.xy; gl_Position = vec4(aPos.xy, 0.9999, 1.0); }'].join('\n');

/* ---- the one include: noise, paper tooth, wash, shadow, the X-ray change of medium ---- */
var COMMON = [
'uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uShTint; uniform vec3 uZen; uniform vec3 uHor;',
'uniform float uTime; uniform float uXray; uniform float uXmode; uniform float uGran; uniform float uFade; uniform float uRim; uniform float uDpr;',
'uniform sampler2D uShMap; uniform float uShOn; uniform float uShPx; uniform float uNight;',
'const vec3 PAPER = vec3(1.0, 0.992, 0.972);',
'const vec3 INK = vec3(0.227, 0.165, 0.110);',
'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
'float vn2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
'  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
'float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }',
'float vn3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
'  float a = mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);',
'  float b = mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);',
'  return mix(a, b, f.z); }',
'float toothAt(){ vec2 f = gl_FragCoord.xy / uDpr; return vn2(f * 0.9) * 0.6 + vn2(f * 0.23) * 0.4; }',
'vec3 skyCol(vec3 d){ return mix(uHor, uZen, smoothstep(-0.25, 0.55, d.y)); }',
'float shadowAt(vec4 s, float ndl, float t){',
'  if (uShOn < 0.5) return 1.0;',
'  vec3 c = s.xyz / s.w * 0.5 + 0.5;',
'  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;',
'  float b = 0.003 + 0.006 * (1.0 - clamp(ndl, 0.0, 1.0));',
'  c.xy += (t - 0.5) * uShPx * 1.5;',
'  float sum = 0.0;',
'  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)',
'    sum += step(c.z - b, texture2D(uShMap, c.xy + vec2(float(i), float(j)) * uShPx * 1.3).r);',
'  return sum / 9.0;',
'}',
/* three-band wash. pigment over paper, pooled in creases and toward the silhouette, shaded by a second tinted wash */
'vec3 washCol(vec3 pigment, vec3 N, vec3 V, vec3 op, float crev, float sh, float t, float dens){',
'  float ndl = dot(N, uSun);',
'  float w = ndl * 0.5 + 0.5;',
'  float band = smoothstep(0.30, 0.37, w) * 0.5 + smoothstep(0.63, 0.70, w) * 0.5;',
'  band = min(band, 0.25 + 0.75 * sh);',
'  float d = dens;',
'  if (uGran > 0.5) d *= 0.86 + 0.3 * vn3(op * 2.5);',
'  float e = 1.0 - abs(dot(N, V));',
'  d *= 1.0 + 0.5 * crev + 0.22 * (smoothstep(0.55, 0.8, e));',
'  vec3 c = mix(PAPER, pigment, clamp(d * (0.93 + 0.16 * (1.0 - t)), 0.0, 1.0));',
'  c *= mix(vec3(1.0), pigment * 0.5 + 0.5, crev * 0.5);',
'  vec3 shade = mix(uShTint * 1.25 + 0.12, vec3(1.0), 0.30);',
'  c *= mix(shade, vec3(1.0), band);',
'  c *= uKey;',
'  c += uFill * 0.07 * (1.0 - band);',
'  if (uRim > 0.5) c = mix(c, INK, smoothstep(0.62, 0.9, e) * 0.75);',
'  return c;',
'}',
'vec3 goldCol(vec3 N, vec3 V, vec3 op, float sh){',
'  vec3 n = N;',
'  float crack = 0.0;',
'  if (uGran > 0.5) {',
'    vec3 cell = floor(op * 7.5); vec3 fc = fract(op * 7.5);',
'    n = normalize(n + (vec3(vn3(op * 7.5), vn3(op * 7.5 + 7.0), vn3(op * 7.5 + 13.0)) - 0.5) * 0.14);',
'    float ed = min(min(fc.x, 1.0 - fc.x), min(fc.y, 1.0 - fc.y));',
'    crack = (1.0 - smoothstep(0.015, 0.05, ed)) * step(0.85, h31(cell + 3.0));',
'  }',
'  vec3 R = reflect(-V, n);',
'  float ndl = dot(n, uSun) * 0.5 + 0.5;',
'  vec3 base = vec3(0.725, 0.525, 0.098);',
'  vec3 c = base * (0.55 + 0.6 * ndl) * mix(vec3(0.75, 0.7, 0.8), vec3(1.0), 0.4 + 0.6 * sh);',
'  float sp = pow(max(dot(R, uSun), 0.0), 38.0) * sh;',
'  c += vec3(0.878, 0.682, 0.208) * (sp * 1.1 + 0.25 * skyCol(R) * smoothstep(0.2, 1.0, R.y));',
'  c += skyCol(R) * 0.10 + vec3(0.878, 0.682, 0.208) * uNight * 0.25;',
'  float e = 1.0 - abs(dot(N, V));',
'  c = mix(c, vec3(0.541, 0.227, 0.133), max(crack * 0.45, smoothstep(0.72, 0.95, e) * 0.6));',
'  return c * mix(vec3(1.0), uKey, 0.6);',
'}',
/* the X-ray is a change of medium: 0 keep, 1 drain, 2 hairline, 3 hide, 4 pencil grey */
'vec3 finish(vec3 c, float t){',
'  if (uFade < 0.999 && (vn2(gl_FragCoord.xy / uDpr * 0.07 + 3.7) * 0.86 + h21(gl_FragCoord.xy + 3.7) * 0.14) > uFade) discard;',
'  if (uXray > 0.001) {',
'    float g = dot(c, vec3(0.3, 0.59, 0.11));',
'    if (uXmode > 0.5 && uXmode < 1.5) { vec3 d = mix(vec3(g), c, 0.15); d = mix(d, PAPER, 0.5); c = mix(c, d, uXray); }',
'    else if (uXmode > 1.5 && uXmode < 2.5) { c = mix(c, vec3(0.851, 0.812, 0.682), uXray); }',
'    else if (uXmode > 2.5 && uXmode < 3.5) { if (h21(gl_FragCoord.xy + 9.1) < uXray * 1.02) discard; }',
'    else if (uXmode > 4.5) { c = mix(c, mix(mix(vec3(g), c, 0.5), PAPER, 0.22), uXray); }',
'    else if (uXmode > 3.5) { c = mix(c, mix(vec3(0.604, 0.639, 0.651), PAPER, g * 0.55), uXray); }',
'  }',
'  return c * (1.0 - 0.05 * t);',
'}'
].join('\n');

var VARY = 'varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv; varying vec4 vCol; varying vec4 vAux; varying vec4 vTint; varying vec4 vS; varying float vShape;\n';

var FS = {};

/* wash: the watercolour on a mesh. Vertex colour is the pigment. aux.x is a region: 0 wash, 1 gold leaf, 2 soot or ink, 3 furnace glow, 4 tyger stripes. aux.y crevice. */
FS.wash = [
'uniform vec3 uBase; uniform vec3 uShade; uniform float uNoise; uniform float uUseCol;',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW);',
'  if (!gl_FrontFacing) N = -N;',
'  float t = toothAt();',
'  float sh = shadowAt(vS, dot(N, uSun), t);',
'  float reg = floor(vAux.x + 0.5);',
'  vec3 pig = uBase * mix(vec3(1.0), vCol.rgb, uUseCol) * vTint.rgb;',
'  vec3 c;',
'  if (reg == 1.0) { c = goldCol(N, V, vO, sh) * vTint.rgb; }',
'  else {',
'    float dens = 1.0;',
'    if (reg == 4.0) { float s = sin(vAux.z * 34.0 + sin(vAux.w * 6.283) * 1.3); pig = mix(pig, vec3(0.169, 0.141, 0.125), smoothstep(0.25, 0.6, s) * 0.85); }',
'    if (reg == 2.0) dens = 1.25;',
'    c = washCol(pig, N, V, vO * uNoise, vAux.y, sh, t, dens);',
'    if (reg == 3.0) { float fl = 0.75 + 0.25 * sin(uTime * 2.1 + vO.y * 9.0) * sin(uTime * 3.3 + vO.x * 7.0);',
'      c = mix(c, vec3(1.0, 0.62, 0.18) * (0.9 + 0.5 * fl) + vec3(0.3, 0.05, 0.0) * (1.0 - vAux.z), 0.92); }',
'  }',
'  if (vTint.a < 0.999) c = mix(PAPER, c, 0.25 + 0.75 * vTint.a);',
'  gl_FragColor = vec4(finish(c, t), 1.0);',
'}'].join('\n');

FS.gold = [
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt(); float sh = shadowAt(vS, dot(N, uSun), t);',
'  gl_FragColor = vec4(finish(goldCol(N, V, vO, sh) * vTint.rgb, t), 1.0);',
'}'].join('\n');

/* feather: the bird body. Colour is the vertex colour if the mesh has one, else the region colour uReg[aux.x].
   aux.z runs along the body (0 tail root .. 1 crown), aux.w round it (0..1). uCell = feather cells along the body, uStreak 0..1. uRuffle opens the cells. */
FS.feather = [
'uniform vec4 uReg[16]; uniform float uCell; uniform float uStreak; uniform float uUseCol; uniform float uRuffle;',
'vec3 regCol(float r){ vec3 c = uReg[0].rgb;',
'  for (int i = 1; i < 16; i++) if (abs(r - float(i)) < 0.5) c = uReg[i].rgb;',
'  return c; }',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt(); float ndl = dot(N, uSun); float sh = shadowAt(vS, ndl, t);',
'  vec3 pig = mix(regCol(floor(vAux.x + 0.5)), vCol.rgb, uUseCol) * vTint.rgb;',
'  float cells = max(uCell, 1.0) * (1.0 - 0.45 * smoothstep(0.7, 1.0, vAux.z));',
'  vec2 q = vec2(vAux.w * cells * 2.2, vAux.z * cells);',
'  q.x += 0.5 * mod(floor(q.y), 2.0);',
'  vec2 f = fract(q); vec2 id = floor(q);',
'  float tip = smoothstep(0.0, 0.85, f.y) * (1.0 - 0.55 * abs(f.x - 0.5) * 2.0);',
'  float jit = h21(id) - 0.5;',
'  float open = 0.08 + 0.22 * uRuffle;',
'  if (uGran > 0.5 || uCell > 0.0) pig *= 1.0 - open + open * 2.0 * tip + jit * 0.06;',
'  pig = mix(pig, pig * 0.72, uStreak * smoothstep(0.42, 0.5, abs(f.x - 0.5)) );',
'  float w = ndl * 0.5 + 0.5;',
'  float lit = smoothstep(0.15, 0.85, w); lit = min(lit, 0.3 + 0.7 * sh);',
'  vec3 shade = mix(uShTint * 1.2 + 0.15, vec3(1.0), 0.35);',
'  vec3 c = pig * mix(shade, vec3(1.0), lit) * uKey + uFill * 0.06;',
'  float e = 1.0 - abs(dot(N, V));',
'  c += (PAPER - c) * smoothstep(0.55, 1.0, e) * 0.22 * (0.4 + 0.6 * lit);',
'  vec3 T = normalize(cross(N, vec3(0.0, 1.0, 0.0)) + 1e-4);',
'  float shn = pow(max(1.0 - abs(dot(T, normalize(uSun + V))), 0.0), 6.0);',
'  c += pig * shn * 0.10 * sh;',
'  if (uRim > 0.5) c = mix(c, c * 0.55, smoothstep(0.7, 0.95, e));',
'  gl_FragColor = vec4(finish(c, t), 1.0);',
'}'].join('\n');

/* quill: one flight or tail feather on a quad. uv.x across (0..1), uv.y along (0 root .. 1 tip). */
FS.quill = [
'uniform vec3 uBase; uniform vec3 uEdge; uniform float uUseCol;',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt(); float ndl = dot(N, uSun); float sh = shadowAt(vS, ndl, t);',
'  float x = vUv.x * 2.0 - 1.0; float y = vUv.y;',
'  float wid = mix(0.55, 1.0, smoothstep(0.0, 0.25, y)) * (1.0 - smoothstep(0.72, 1.0, y) * 0.9);',
'  float a = 1.0 - smoothstep(wid - 0.16, wid, abs(x));',
'  if (a < 0.5) discard;',
'  vec3 base = uBase * mix(vec3(1.0), vCol.rgb, uUseCol) * vTint.rgb;',
'  float barb = 0.5 + 0.5 * sin((y * 46.0 - abs(x) * 26.0));',
'  vec3 c = base * (0.9 + 0.1 * barb);',
'  c = mix(c, uEdge, smoothstep(wid - 0.42, wid - 0.06, abs(x)) * 0.8);',
'  c = mix(c, base * 0.55, (1.0 - smoothstep(0.0, 0.07, abs(x))) * 0.7);',
'  float lit = smoothstep(0.1, 0.9, ndl * 0.5 + 0.5); lit = min(lit, 0.3 + 0.7 * sh);',
'  c *= mix(mix(uShTint * 1.2 + 0.15, vec3(1.0), 0.35), vec3(1.0), lit) * uKey;',
'  gl_FragColor = vec4(finish(c, t), 1.0);',
'}'].join('\n');

FS.eye = [
'uniform vec3 uBase;',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW);',
'  vec3 H = normalize(normalize(uSun + vec3(0.0, 0.35, 0.0)) + V);',
'  float sp = smoothstep(0.955, 0.985, dot(N, H));',
'  float e = 1.0 - max(dot(N, V), 0.0);',
'  vec3 c = uBase * vTint.rgb * (0.7 + 0.5 * e) + skyCol(reflect(-V, N)) * 0.10 * e;',
'  c = mix(c, vec3(1.0, 0.99, 0.96), sp);',
'  if (uFade < 0.999 && (vn2(gl_FragCoord.xy / uDpr * 0.07 + 3.7) * 0.86 + h21(gl_FragCoord.xy + 3.7) * 0.14) > uFade) discard;',
'  gl_FragColor = vec4(c, 1.0);',
'}'].join('\n');

/* glass: fresnel rim, one sharp highlight, the sky at a bent direction. Below uLevel (object y) it is the liquid. */
FS.glass = [
'uniform vec4 uGTint; uniform float uLevel; uniform vec3 uLiquid;',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt();',
'  float e = pow(1.0 - max(dot(N, V), 0.0), 2.2);',
'  vec3 R = reflect(-V, N);',
'  float sp = smoothstep(0.985, 0.996, dot(normalize(uSun + V), N));',
'  vec3 c = mix(uGTint.rgb, skyCol(normalize(R + N * 0.4)), 0.55) * mix(vec3(1.0), uKey, 0.5);',
'  float a = clamp(uGTint.a + e * 0.75, 0.0, 1.0);',
'  if (vO.y < uLevel) { c = mix(uLiquid * (0.75 + 0.35 * max(dot(N, uSun), 0.0)), vec3(0.79, 0.42, 0.42), smoothstep(uLevel - 0.03, uLevel, vO.y) * 0.8) * mix(vec3(1.0), uKey, 0.5); a = 0.9; }',
'  c = mix(c, vec3(1.0), sp); a = max(a, sp);',
'  a *= vTint.a;',
'  if (uXmode > 2.5 && uXmode < 3.5) a *= 1.0 - uXray;',
'  gl_FragColor = vec4(finish(c * vTint.rgb, t), a);',
'}'].join('\n');

FS.cloth = [
'uniform vec3 uA; uniform vec3 uB; uniform float uSize;',
'void main(){',
'  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt(); float sh = shadowAt(vS, dot(N, uSun), t);',
'  vec2 q = vUv / max(uSize, 1e-3);',
'  float sx = step(0.5, fract(q.x)); float sy = step(0.5, fract(q.y));',
'  float k = (sx + sy) * 0.5;',
'  float weave = 0.92 + 0.08 * sin(vUv.x * 900.0) * sin(vUv.y * 900.0);',
'  vec3 pig = mix(uB, uA, k) * weave * vTint.rgb;',
'  gl_FragColor = vec4(finish(washCol(pig, N, V, vO, 0.0, sh, t, 1.0), t), 1.0);',
'}'].join('\n');

/* paper: a canvas texture on the house paper */
FS.paper = [
'uniform sampler2D uTex; uniform float uLit;',
'void main(){',
'  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;',
'  float t = toothAt(); float ndl = dot(N, uSun); float sh = shadowAt(vS, ndl, t);',
'  vec4 x = texture2D(uTex, vUv);',
'  if (x.a < 0.05) discard;',
'  vec3 c = x.rgb * vTint.rgb;',
'  float lit = min(smoothstep(-0.2, 0.6, ndl), 0.35 + 0.65 * sh);',
'  c *= mix(mix(uShTint * 1.2 + 0.2, vec3(1.0), 0.45), vec3(1.0), mix(1.0, lit, uLit));',
'  c *= mix(vec3(1.0), uKey, 0.85);',
'  if (vTint.a < 0.999 && h21(gl_FragCoord.xy + 1.3) > vTint.a) discard;',
'  gl_FragColor = vec4(finish(c, t), 1.0);',
'}'].join('\n');

FS.flat = [
'uniform float uUseCol;',
'void main(){',
'  vec4 c = vTint * mix(vec4(1.0), vCol, uUseCol);',
'  if (uXmode > 2.5 && uXmode < 3.5) c.a *= 1.0 - uXray;',
'  gl_FragColor = vec4(finish(c.rgb, 0.0), c.a);',
'}'].join('\n');

/* glow: unlit and additive. With uSoft the quad is a soft disc (from uv). */
FS.glow = [
'uniform float uSoft; uniform float uUseCol;',
'void main(){',
'  vec3 c = vTint.rgb * mix(vec3(1.0), vCol.rgb, uUseCol);',
'  float a = vTint.a;',
'  if (uSoft > 0.5) { float r = length(vUv - 0.5) * 2.0; a *= pow(max(1.0 - r, 0.0), 1.6) + smoothstep(0.25, 0.0, r) * 0.9; }',
'  if (uFade < 0.999) a *= uFade;',
'  gl_FragColor = vec4(c * a, 1.0);',
'}'].join('\n');

/* marks: B's own flat signs on the board. vShape picks the sign, drawn from uv. */
FS.marks = [
'void main(){',
'  vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = 1.0; float s = vShape;',
'  if (s < 0.5) a = 1.0;',                                                                       /* 0 solid */
'  else if (s < 1.5) a = 1.0 - smoothstep(0.9, 1.0, r);',                                       /* 1 disc */
'  else if (s < 2.5) a = smoothstep(0.62, 0.70, r) * (1.0 - smoothstep(0.92, 1.0, r));',        /* 2 ring */
'  else if (s < 3.5) a = step(0.62, fract((p.x + p.y) * 2.6)) * 0.9;',                          /* 3 hatch one way */
'  else if (s < 4.5) a = step(0.62, fract((p.x - p.y) * 2.6)) * 0.9;',                          /* 4 hatch the other way */
'  else if (s < 5.5) a = 1.0 - smoothstep(0.92, 1.0, abs(p.x) + abs(p.y));',                    /* 5 lozenge */
'  else if (s < 6.5) a = step(0.86, max(abs(p.x), abs(p.y)));',                                 /* 6 square outline */
'  else if (s < 7.5) a = pow(max(1.0 - r, 0.0), 1.5);',                                         /* 7 soft blot */
'  else if (s < 8.5) { float an = atan(p.y, p.x); a = (0.55 + 0.45 * sin(an * 12.0)) * pow(max(1.0 - r, 0.0), 0.8); }',   /* 8 sunburst */
'  else if (s < 9.5) a = smoothstep(0.80, 0.86, r) * (1.0 - smoothstep(0.94, 1.0, r));',        /* 9 thin ring */
'  else a = max(step(0.6, fract((p.x + p.y) * 2.6)), step(0.6, fract((p.x - p.y) * 2.6))) * 0.9;',   /* 10 cross hatch */
'  a *= vTint.a;',
'  if (a < 0.01) discard;',
'  if (uFade < 0.999) a *= uFade;',
'  gl_FragColor = vec4(vTint.rgb * (1.0 - 0.05 * toothAt()), a);',
'}'].join('\n');

/* the board top: the painted sheet, with glass when the pawn layer is on (alpha from uGlass) */
FS.board = [
'uniform sampler2D uTex; uniform float uGlass;',
'void main(){',
'  vec3 N = vec3(0.0, 1.0, 0.0);',
'  float t = toothAt(); float ndl = dot(N, uSun); float sh = shadowAt(vS, ndl, t);',
'  vec3 c = texture2D(uTex, vUv).rgb;',
'  if (uGran > 0.5) c = mix(PAPER, c, 0.90 + 0.10 * (1.0 - t) + 0.06 * (vn3(vW * 2.5) - 0.5));',
'  float lit = min(smoothstep(-0.1, 0.5, ndl), 0.25 + 0.75 * sh);',
'  c *= mix(mix(uShTint * 1.25 + 0.14, vec3(1.0), 0.30), vec3(1.0), lit);',
'  c *= uKey; c += uFill * 0.04;',
'  gl_FragColor = vec4(finish(c, t), uGlass);',
'}'].join('\n');

FS.wire = [
'uniform vec3 uBase; uniform float uDash;',
'void main(){',
'  float x = vAux.x;',
'  vec4 col = vCol * vTint; col.rgb *= uBase;',
'  if (vUv.x > 0.0 && fract(vAux.y / vUv.x) > 0.55) discard;',
'  vec3 c = col.rgb;',
'  if (uDash < 0.5) {',                                    /* a gilt tube: shaded across its width */
'    float n = sqrt(max(1.0 - x * x, 0.0));',
'    c = col.rgb * (0.5 + 0.55 * n) * mix(vec3(1.0), uKey, 0.6);',
'    c += vec3(0.878, 0.682, 0.208) * smoothstep(0.25, 0.0, abs(x + 0.3)) * 0.45 * (0.4 + 0.6 * max(uSun.y, 0.0) + uNight * 0.5);',
'  }',
'  float a = col.a;',
'  if (uXmode > 2.5 && uXmode < 3.5) a *= 1.0 - uXray;',
'  if (uFade < 0.999) a *= uFade;',
'  gl_FragColor = vec4(finish(c, uDash < 0.5 ? toothAt() : 0.0), a);',
'}'].join('\n');

FS.depth = 'void main(){ gl_FragColor = vec4(1.0); }';
FS.hull = [
'uniform vec3 uInk;',
'void main(){ float t = toothAt(); if (t > 0.92) discard;',
'  vec3 c = uInk; if (vTint.a < 0.999) c = mix(PAPER, c, 0.25 + 0.75 * vTint.a);',
'  if (uXmode > 3.5 && uXmode < 4.5) c = mix(c, vec3(0.604, 0.639, 0.651), uXray);',
'  if (uXmode > 0.5 && uXmode < 1.5) c = mix(c, vec3(0.55, 0.5, 0.45), uXray * 0.6);',
'  if (uFade < 0.999 && (vn2(gl_FragCoord.xy / uDpr * 0.07 + 3.7) * 0.86 + h21(gl_FragCoord.xy + 3.7) * 0.14) > uFade) discard;',
'  gl_FragColor = vec4(c, 1.0); }'].join('\n');

/* B's default sky, used when no world is registered: a noon gradient and two soft cloud layers */
var SKY_DEFAULT = [
'  vec3 c = skyCol(dir);',
'  c = mix(c, mix(uZen, uHor, 0.55), smoothstep(0.0, -0.5, dir.y) * 0.6);',
'  vec2 q = dir.xz / (abs(dir.y) + 0.35) * 1.6 + vec2(uTime * 0.004, 0.0);',
'  float n = vn2(q * 1.3) * 0.6 + vn2(q * 2.9) * 0.3 + vn2(q * 6.1) * 0.1;',
'  float cl = smoothstep(0.52, 0.78, n) * smoothstep(-0.5, 0.2, dir.y + 0.35);',
'  vec3 cc = mix(vec3(0.725, 0.776, 0.812), vec3(1.0, 0.992, 0.972), smoothstep(0.55, 0.9, n));',
'  c = mix(c, cc, cl * (1.0 - 0.75 * uXray));',
'  float line = smoothstep(0.03, 0.0, abs(n - 0.62)) + smoothstep(0.03, 0.0, abs(n - 0.72));',
'  c = mix(c, vec3(0.55, 0.6, 0.62), line * 0.35 * uXray);',
'  return c;'
].join('\n');

function skyFS(body, decl) {
  return PREC + COMMON + '\n' + 'varying vec2 vP; uniform mat4 uIVP; uniform float uPaper;\n' + (decl || '') + '\n' +
    'vec3 sky(vec3 dir, vec2 px){\n' + body + '\n}\n' +
    'void main(){\n' +
    '  vec4 a = uIVP * vec4(vP, -1.0, 1.0); vec4 b = uIVP * vec4(vP, 1.0, 1.0);\n' +
    '  vec3 dir = normalize(b.xyz / b.w - a.xyz / a.w);\n' +
    '  vec3 c = sky(dir, gl_FragCoord.xy / uDpr);\n' +
    '  if (uXray > 0.001) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, mix(mix(vec3(g), c, 0.2), PAPER, 0.62), uXray); }\n' +
    '  if (uPaper > 0.001) c = mix(c, PAPER, uPaper);\n' +
    '  gl_FragColor = vec4(c * (1.0 - 0.05 * toothAt()), 1.0);\n' +
    '}';
}

function vs(kind, defs) {
  var d = '';
  for (var i = 0; i < (defs || []).length; i++) d += '#define ' + defs[i] + '\n';
  return d + (kind === 'ribbon' ? VS_RIBBON : kind === 'sky' ? VS_SKY : VS_MESH);
}
function fs(kind) {
  if (kind === 'depth') return PREC + VARY + FS.depth;
  return PREC + COMMON + '\n' + VARY + FS[kind];
}

window.BBShaders = {
  ATTR: ATTR, COMMON: COMMON, VS_MESH: VS_MESH, VS_RIBBON: VS_RIBBON, VS_SKY: VS_SKY, FS: FS, SKY_DEFAULT: SKY_DEFAULT,
  vs: vs, fs: fs, skyFS: skyFS,
  KINDS: ['wash', 'gold', 'feather', 'quill', 'eye', 'glass', 'cloth', 'paper', 'wire', 'sky', 'glow', 'flat']
};
})();
