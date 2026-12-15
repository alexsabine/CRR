/* Two Birds, One Board: scene.js (engineer B)
   The renderer, the camera, the lights and shadows, the board, the Blake pieces, the X-ray layers, the tiers,
   picking, the flat 2D board, and the registry that birds.js and world.js plug into. Defines window.BBScene.
   Raw WebGL2 with a WebGL1 Lite path. No outside script, no image files. It reads BBCore.K and nothing else of the model.

   THE REGISTRY, in short (specification 3.7.1; anything marked [B] is this file's own reading of it):
     BBScene.register({ name, init(ctx), env?(state, now, aux), update(frame), flat?(c2d, frame, map), box?(id), dbg() })
     ctx.K, ctx.tier, ctx.isGL2, ctx.reduce
     ctx.lathe(profile, segments, opts)   profile [[radius, height, hard?], ...]; opts { capTop, capBottom, lean (radians, shear toward +z) }
     ctx.extrude(outline, depth, bevel)   outline [[x, y], ...]; the solid lies between z = -depth/2 and +depth/2
     ctx.box(hx, hy, hz)  ctx.sphere(r, segs)  ctx.tube(path, radius, sides)  ctx.quad(w, h)  ctx.grid(nx, ny)
         quad and grid lie in the x-y plane, centred, facing +z, with uv 0..1. grid is 1 by 1.
     ctx.merge(specs)  ctx.transform(spec, mat4)  ctx.paint(spec, rgba | fn(x, y, z) -> rgba)   rgba is 0..1
     ctx.mesh(spec) -> Mesh               ctx.ribbon(points, { width, minPx, colour, closed }) -> Mesh   (use with the 'wire' material)
     ctx.material(kind, params) -> Material        kinds: wash gold feather quill eye glass cloth paper wire sky glow flat
       [B] every colour in params is [r, g, b] or [r, g, b, a] in 0..1, or a '#rrggbb' string.
       [B] 'wash'    { base, shade?, noise? }  the vertex colour (col), when the mesh has one, multiplies base.
                     aux.x is a region for each vertex: 0 wash, 1 gold leaf, 2 soot, 3 furnace glow, 4 stripes. aux.y is the crevice, 0..1.
       [B] 'feather' { regions: [rgba x 16], cell, streak }  colour = the vertex colour if the mesh has col, else regions[aux.x].
                     Region ids are blended across a triangle, so give a mesh col where two regions meet inside one, or split the vertices.
                     aux.z runs along the body 0..1 and aux.w round it 0..1. setUniform('uRuffle', 0..1) opens the cells.
       [B] 'quill'   { base, edge }  uv.x across the feather, uv.y from root (0) to tip (1). The quad's corners are cut away by the shader.
       [B] 'eye'     { base? }       'glass' { tint: rgba, level?: object-space y of the liquid, liquid?: rgb }
       [B] 'cloth'   { a, b, size }  size in uv units.     'paper' { texture, lit?: 0..1 }
       [B] 'wire'    { colour }      'glow' { soft?: bool, billboard?: bool }  additive; tint.a is the strength
       [B] 'flat'    { }             colour = tint x col. Put it in layer 'clear' for see-through.
       [B] 'sky'     { source, uniforms }  source is the body of vec3 sky(vec3 dir, vec2 px). uniforms is { name: value }: a number is a float,
                     an array of 2, 3 or 4 is a vec. It may also read uTime, uXray, uZen, uHor, uSun, uKey, uNight, uCloudLit, uCloudShade,
                     uSunDisc, uWind, uPhase, uCamYaw, uCamPitch and call h21, vn2, vn3 and toothAt(). The mesh of a sky drawable is ignored.
     ctx.drawable({ mesh, material, instances?, layer?, shadow?, outline?, joints?, xray? }) -> Drawable
       Drawable.setMatrix(i, mat4)  .setTint(i, rgba)  .setJoints(Float32Array)  .setUniform(name, value)  .visible  .count
       [B] a joint is 12 numbers, three rows of four: x' = r0 . (x, y, z, 1) and so on. Joint 0 first. At most 12 joints.
       [B] a new drawable has identity matrices and white tints. Tint alpha below 1 fades a 'wash' toward the paper, and stipples a 'paper'.
     ctx.textCanvas(w, h) -> { canvas, c2d, fontsReady }     ctx.texture(canvas, opts?) -> Texture     Texture.update(rect?)  rect { x, y, w, h } in canvas pixels
     ctx.pickBox(id, min, max)   ctx.skyColour(dir)   ctx.mat4, ctx.vec3, ctx.quat
   Matrices are Float32Array(16), column major, as WebGL wants them. The far plane is at 900 units. */
(function () {
'use strict';

/* ===================================================== small maths ===================================================== */
var mat4 = {
  create: function () { var m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  identity: function (m) { m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  copy: function (o, a) { o.set(a); return o; },
  mul: function (o, a, b) {
    var r = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var k = 0; k < 4; k++)
      r[c * 4 + k] = a[k] * b[c * 4] + a[4 + k] * b[c * 4 + 1] + a[8 + k] * b[c * 4 + 2] + a[12 + k] * b[c * 4 + 3];
    o.set(r); return o;
  },
  translation: function (x, y, z) { var m = mat4.create(); m[12] = x; m[13] = y; m[14] = z; return m; },
  scaling: function (x, y, z) { var m = mat4.create(); m[0] = x; m[5] = y === undefined ? x : y; m[10] = z === undefined ? x : z; return m; },
  rotX: function (a) { var m = mat4.create(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
  rotY: function (a) { var m = mat4.create(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
  rotZ: function (a) { var m = mat4.create(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
  /* translate, then turn about y, then scale: the usual way a thing is stood on the board */
  trs: function (o, x, y, z, yaw, s) {
    var c = Math.cos(yaw || 0), n = Math.sin(yaw || 0); s = s === undefined ? 1 : s;
    o[0] = c * s; o[1] = 0; o[2] = -n * s; o[3] = 0; o[4] = 0; o[5] = s; o[6] = 0; o[7] = 0;
    o[8] = n * s; o[9] = 0; o[10] = c * s; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  compose: function () { var m = mat4.create(); for (var i = 0; i < arguments.length; i++) mat4.mul(m, m, arguments[i]); return m; },
  perspective: function (o, fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o;
  },
  ortho: function (o, l, r, b, t, n, f) {
    o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o;
  },
  lookAt: function (o, eye, at, up) {
    var z = vec3.norm(vec3.sub(eye, at)), x = vec3.norm(vec3.cross(up, z)), y = vec3.cross(z, x);
    o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[3] = 0; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[7] = 0; o[8] = x[2]; o[9] = y[2]; o[10] = z[2]; o[11] = 0;
    o[12] = -vec3.dot(x, eye); o[13] = -vec3.dot(y, eye); o[14] = -vec3.dot(z, eye); o[15] = 1; return o;
  },
  invert: function (o, a) {
    var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return null; det = 1 / det;
    var r = new Float32Array(16);
    r[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; r[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; r[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; r[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    r[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; r[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; r[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; r[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    r[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; r[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; r[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; r[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    r[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; r[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; r[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; r[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    o.set(r); return o;
  },
  point: function (m, p) { var x = p[0], y = p[1], z = p[2], w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; },
  point4: function (m, p) { var x = p[0], y = p[1], z = p[2];
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; },
  dir: function (m, d) { var x = d[0], y = d[1], z = d[2]; return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; },
  fromQuat: function (o, q) { var x = q[0], y = q[1], z = q[2], w = q[3]; mat4.identity(o);
    o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w); o[4] = 2 * (x * y - z * w); o[5] = 1 - 2 * (x * x + z * z); o[6] = 2 * (y * z + x * w);
    o[8] = 2 * (x * z + y * w); o[9] = 2 * (y * z - x * w); o[10] = 1 - 2 * (x * x + y * y); return o; }
};
var vec3 = {
  add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
  sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
  scale: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
  dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
  cross: function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
  len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
  norm: function (a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; },
  dist: function (a, b) { return vec3.len(vec3.sub(a, b)); }
};
var quat = {
  identity: function () { return [0, 0, 0, 1]; },
  fromAxisAngle: function (ax, a) { var n = vec3.norm(ax), s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; },
  fromEuler: function (yaw, pitch, roll) { return quat.mul(quat.mul(quat.fromAxisAngle([0, 1, 0], yaw), quat.fromAxisAngle([1, 0, 0], pitch)), quat.fromAxisAngle([0, 0, 1], roll)); },
  mul: function (a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; },
  slerp: function (a, b, t) { var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; }
    var k0, k1; if (d > 0.9995) { k0 = 1 - t; k1 = t; } else { var th = Math.acos(d), sn = Math.sin(th); k0 = Math.sin((1 - t) * th) / sn; k1 = Math.sin(t * th) / sn; } k1 *= s;
    var q = [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1], l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  toMat4: function (q) { return mat4.fromQuat(mat4.create(), q); },
  rotate: function (q, v) { return mat4.dir(mat4.fromQuat(mat4.create(), q), v); }
};
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function mixn(a, b, t) { return a + (b - a) * t; }
function hex(c) {
  if (typeof c !== 'string') return c ? (c.length === 3 ? [c[0], c[1], c[2], 1] : c) : [1, 1, 1, 1];
  var s = c.replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255, 1];
}
function hash32(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

/* ===================================================== mesh builders ===================================================== */
/* A MeshSpec is plain arrays. While building, B keeps them as growing JS arrays in a Builder and turns them into typed arrays at the end. */
function Builder() { this.pos = []; this.nrm = []; this.uv = []; this.aux = []; this.idx = []; }
Builder.prototype.v = function (x, y, z, nx, ny, nz, u, v, a0, a1, a2, a3) {
  this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.uv.push(u || 0, v || 0); this.aux.push(a0 || 0, a1 || 0, a2 || 0, a3 || 0); return this.pos.length / 3 - 1;
};
Builder.prototype.tri = function (a, b, c) { this.idx.push(a, b, c); };
Builder.prototype.spec = function () {
  var n = this.pos.length / 3;
  return { pos: new Float32Array(this.pos), nrm: new Float32Array(this.nrm), uv: new Float32Array(this.uv), aux: new Float32Array(this.aux),
           idx: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) };
};

function lathe(profile, segs, opts) {
  opts = opts || {}; segs = Math.max(3, segs | 0);
  var B = new Builder(), n = profile.length, i, j;
  var hmin = Infinity, hmax = -Infinity; for (i = 0; i < n; i++) { hmin = Math.min(hmin, profile[i][1]); hmax = Math.max(hmax, profile[i][1]); }
  var sn = [];   // the outward normal of each segment, (radial, up)
  for (i = 0; i < n - 1; i++) { var dr = profile[i + 1][0] - profile[i][0], dh = profile[i + 1][1] - profile[i][1], l = Math.sqrt(dr * dr + dh * dh) || 1; sn.push([dh / l, -dr / l]); }
  function crev(k) {
    if (k <= 0 || k >= n - 1) return 0;
    var a = sn[k - 1], b = sn[k]; var z = (a[1] * -1) * b[0] - a[0] * (b[1] * -1);   // turn of the path: below 0 = a crease that holds pigment
    z = -(a[0] * b[1] - a[1] * b[0]); return clamp(-z * 1.3, 0, 1);
  }
  var lean = Math.tan(opts.lean || 0);
  function ring(k, nr, ny) {
    var first = B.pos.length / 3, r = profile[k][0], h = profile[k][1], c = crev(k);
    for (j = 0; j <= segs; j++) { var th = j / segs * Math.PI * 2, cx = Math.cos(th), sz = Math.sin(th);
      B.v(r * cx, h, r * sz + lean * h, nr * cx, ny, nr * sz, j / segs, (h - hmin) / ((hmax - hmin) || 1), 0, c, (h - hmin) / ((hmax - hmin) || 1), j / segs); }
    return first;
  }
  var startRow = [], endRow = [];   // the row of vertices that segment k starts from and ends on
  for (i = 0; i < n; i++) {
    var hard = !!profile[i][2];
    if (i === 0) startRow[0] = ring(0, sn[0][0], sn[0][1]);
    else if (i === n - 1) endRow[n - 2] = ring(i, sn[n - 2][0], sn[n - 2][1]);
    else if (hard) { endRow[i - 1] = ring(i, sn[i - 1][0], sn[i - 1][1]); startRow[i] = ring(i, sn[i][0], sn[i][1]); }
    else { var ax = sn[i - 1][0] + sn[i][0], ay = sn[i - 1][1] + sn[i][1], al = Math.sqrt(ax * ax + ay * ay) || 1; endRow[i - 1] = startRow[i] = ring(i, ax / al, ay / al); }
  }
  for (i = 0; i < n - 1; i++) {
    var a = startRow[i], b = endRow[i];
    for (j = 0; j < segs; j++) {
      if (profile[i][0] > 1e-6) B.tri(a + j, b + j, a + j + 1);
      if (profile[i + 1][0] > 1e-6) B.tri(a + j + 1, b + j, b + j + 1);
    }
  }
  function cap(k, up) {
    var r = profile[k][0], h = profile[k][1]; if (r < 1e-6) return;
    var c = B.v(0, h, lean * h, 0, up, 0, 0.5, 0.5, 0, 0, up > 0 ? 1 : 0, 0), f = B.pos.length / 3;
    for (j = 0; j <= segs; j++) { var th = j / segs * Math.PI * 2; B.v(r * Math.cos(th), h, r * Math.sin(th) + lean * h, 0, up, 0, 0.5 + 0.5 * Math.cos(th), 0.5 + 0.5 * Math.sin(th), 0, 0, up > 0 ? 1 : 0, j / segs); }
    for (j = 0; j < segs; j++) { if (up > 0) B.tri(c, f + j + 1, f + j); else B.tri(c, f + j, f + j + 1); }
  }
  if (opts.capBottom) cap(0, -1);
  if (opts.capTop) cap(n - 1, 1);
  return B.spec();
}

function polyArea(p) { var a = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
function earclip(p) {
  var n = p.length, idx = [], V = [], i; for (i = 0; i < n; i++) V.push(i);
  function cross(a, b, c) { return (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); }
  function inside(a, b, c, q) { return cross(a, b, q) >= -1e-12 && cross(b, c, q) >= -1e-12 && cross(c, a, q) >= -1e-12; }
  var guard = 0;
  while (V.length > 3 && guard++ < 5000) {
    var cut = false;
    for (i = 0; i < V.length; i++) {
      var a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cross(a, b, c) <= 1e-12) continue;
      var ok = true;
      for (var k = 0; k < V.length; k++) { var q = V[k]; if (q === a || q === b || q === c) continue; if (inside(a, b, c, q)) { ok = false; break; } }
      if (ok) { idx.push(a, b, c); V.splice(i, 1); cut = true; break; }
    }
    if (!cut) { idx.push(V[0], V[1], V[2]); V.splice(1, 1); }
  }
  if (V.length === 3) idx.push(V[0], V[1], V[2]);
  return idx;
}
function extrude(outline, depth, bevel) {
  var p = outline.map(function (q) { return [q[0], q[1]]; }); if (polyArea(p) < 0) p.reverse();
  var n = p.length, B = new Builder(), i, hz = depth / 2; bevel = Math.min(bevel || 0, hz * 0.9);
  var nv = [], ins = [];
  var minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (i = 0; i < n; i++) { minx = Math.min(minx, p[i][0]); maxx = Math.max(maxx, p[i][0]); miny = Math.min(miny, p[i][1]); maxy = Math.max(maxy, p[i][1]); }
  for (i = 0; i < n; i++) {
    var a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
    var e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
    var n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(m[0], m[1]) || 1; m = [m[0] / ml, m[1] / ml];
    nv.push(m); var k = bevel / Math.max(0.5, m[0] * n1[0] + m[1] * n1[1]); ins.push([b[0] - m[0] * k, b[1] - m[1] * k]);
  }
  function uvx(q) { return (q[0] - minx) / ((maxx - minx) || 1); } function uvy(q) { return (q[1] - miny) / ((maxy - miny) || 1); }
  var tri = earclip(bevel > 0 ? ins : p), face = bevel > 0 ? ins : p, s, f0;
  for (s = 1; s >= -1; s -= 2) {
    f0 = B.pos.length / 3;
    for (i = 0; i < n; i++) B.v(face[i][0], face[i][1], s * hz, 0, 0, s, uvx(face[i]), uvy(face[i]), 0, 0, uvy(face[i]), uvx(face[i]));
    for (i = 0; i < tri.length; i += 3) { if (s > 0) B.tri(f0 + tri[i], f0 + tri[i + 1], f0 + tri[i + 2]); else B.tri(f0 + tri[i], f0 + tri[i + 2], f0 + tri[i + 1]); }
  }
  /* the walls: rows from the front face edge, round the bevel, along the side, to the back face edge */
  var rows = [];
  function row(pts, z, nzk) { var f = B.pos.length / 3;
    for (i = 0; i <= n; i++) { var q = pts[i % n], m2 = nv[i % n], k2 = Math.sqrt(1 - nzk * nzk);
      B.v(q[0], q[1], z, m2[0] * k2, m2[1] * k2, nzk, uvx(q), uvy(q), 0, bevel > 0 && Math.abs(nzk) > 0.5 ? 0.25 : 0, uvy(q), uvx(q)); }
    rows.push(f); }
  if (bevel > 0) { row(ins, hz, 0.75); row(p, hz - bevel, 0.35); row(p, -(hz - bevel), -0.35); row(ins, -hz, -0.75); }
  else { row(p, hz, 0); row(p, -hz, 0); }
  for (var r = 0; r < rows.length - 1; r++) for (i = 0; i < n; i++) {
    var A = rows[r] + i, C = rows[r + 1] + i; B.tri(A, C, A + 1); B.tri(A + 1, C, C + 1);
  }
  return B.spec();
}
function box(hx, hy, hz) {
  var B = new Builder(), F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], h = [hx, hy, hz];
  for (var f = 0; f < 6; f++) {
    var nn = F[f], u = [nn[1], nn[2], nn[0]], v = vec3.cross(nn, u), a = [];
    for (var k = 0; k < 4; k++) { var su = k === 0 || k === 3 ? -1 : 1, sv = k < 2 ? -1 : 1;
      var q = [(nn[0] + u[0] * su + v[0] * sv) * h[0], (nn[1] + u[1] * su + v[1] * sv) * h[1], (nn[2] + u[2] * su + v[2] * sv) * h[2]];
      a.push(B.v(q[0], q[1], q[2], nn[0], nn[1], nn[2], (su + 1) / 2, (sv + 1) / 2, 0, 0, (q[1] / (hy || 1) + 1) / 2, 0)); }
    B.tri(a[0], a[1], a[2]); B.tri(a[0], a[2], a[3]);
  }
  return B.spec();
}
function sphere(r, segs) {
  segs = Math.max(4, segs | 0); var rings = Math.max(3, segs >> 1), B = new Builder(), i, j;
  for (i = 0; i <= rings; i++) { var ph = i / rings * Math.PI, y = Math.cos(ph), s = Math.sin(ph);
    for (j = 0; j <= segs; j++) { var th = j / segs * Math.PI * 2, x = s * Math.cos(th), z = s * Math.sin(th); B.v(x * r, y * r, z * r, x, y, z, j / segs, 1 - i / rings, 0, 0, 1 - i / rings, j / segs); } }
  for (i = 0; i < rings; i++) for (j = 0; j < segs; j++) { var a = i * (segs + 1) + j, b = a + segs + 1; if (i > 0) B.tri(a, a + 1, b); if (i < rings - 1) B.tri(a + 1, b + 1, b); }
  return B.spec();
}
function tube(path, radius, sides) {
  sides = Math.max(3, sides | 0); var B = new Builder(), n = path.length, i, j, up = [0, 1, 0], prevN = null, len = 0, L = [0];
  for (i = 1; i < n; i++) { len += vec3.dist(path[i], path[i - 1]); L.push(len); }
  for (i = 0; i < n; i++) {
    var t = vec3.norm(vec3.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    var nn = prevN ? vec3.norm(vec3.sub(prevN, vec3.scale(t, vec3.dot(prevN, t)))) : vec3.norm(vec3.cross(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : up, t));
    var bb = vec3.cross(t, nn); prevN = nn; var rr = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
    for (j = 0; j <= sides; j++) { var th = j / sides * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), d = [nn[0] * c + bb[0] * s, nn[1] * c + bb[1] * s, nn[2] * c + bb[2] * s];
      B.v(path[i][0] + d[0] * rr, path[i][1] + d[1] * rr, path[i][2] + d[2] * rr, d[0], d[1], d[2], j / sides, L[i] / (len || 1), 0, 0, L[i] / (len || 1), j / sides); }
  }
  for (i = 0; i < n - 1; i++) for (j = 0; j < sides; j++) { var a = i * (sides + 1) + j, b = a + sides + 1; B.tri(a, a + 1, b); B.tri(a + 1, b + 1, b); }
  return B.spec();
}
function grid(nx, ny, w, h) {
  nx = Math.max(1, nx | 0); ny = Math.max(1, ny | 0); w = w || 1; h = h || 1; var B = new Builder(), i, j;
  for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) B.v((i / nx - 0.5) * w, (j / ny - 0.5) * h, 0, 0, 0, 1, i / nx, j / ny, 0, 0, j / ny, i / nx);
  for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var a = j * (nx + 1) + i, b = a + nx + 1; B.tri(a, a + 1, b); B.tri(a + 1, b + 1, b); }
  return B.spec();
}
function quad(w, h) { return grid(1, 1, w, h); }
function merge(specs) {
  var n = 0, m = 0, i, s, any = { uv: false, col: false, aux: false, joints: false, weights: false };
  for (i = 0; i < specs.length; i++) { s = specs[i]; n += s.pos.length / 3; m += s.idx.length; for (var k in any) if (s[k]) any[k] = true; }
  var o = { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), idx: n > 65535 ? new Uint32Array(m) : new Uint16Array(m) };
  if (any.uv) o.uv = new Float32Array(n * 2); if (any.col) { o.col = new Uint8Array(n * 4); o.col.fill(255); } if (any.aux) o.aux = new Float32Array(n * 4);
  if (any.joints) o.joints = new Uint8Array(n * 4); if (any.weights) { o.weights = new Float32Array(n * 4); for (i = 0; i < n; i++) o.weights[i * 4] = 1; }
  var v = 0, t = 0;
  for (i = 0; i < specs.length; i++) { s = specs[i]; var c = s.pos.length / 3;
    o.pos.set(s.pos, v * 3); o.nrm.set(s.nrm, v * 3); if (s.uv) o.uv.set(s.uv, v * 2); if (s.col) o.col.set(s.col, v * 4); if (s.aux) o.aux.set(s.aux, v * 4);
    if (s.joints) o.joints.set(s.joints, v * 4); if (s.weights) o.weights.set(s.weights, v * 4);
    for (var q = 0; q < s.idx.length; q++) o.idx[t + q] = s.idx[q] + v; v += c; t += s.idx.length; }
  return o;
}
function transform(spec, m) {
  var n = spec.pos.length / 3, i, p = spec.pos, q = spec.nrm;
  /* normals go by the cofactors of the upper 3 by 3, so a squashed shape keeps true normals */
  var a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], k = m[10];
  var C = [e * k - f * h, c * h - b * k, b * f - c * e, f * g - d * k, a * k - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  var det = a * C[0] + d * C[1] + g * C[2], sg = det < 0 ? -1 : 1;
  for (i = 0; i < n; i++) {
    var x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    p[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; p[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; p[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    x = q[i * 3]; y = q[i * 3 + 1]; z = q[i * 3 + 2];
    var nx = (C[0] * x + C[3] * y + C[6] * z) * sg, ny = (C[1] * x + C[4] * y + C[7] * z) * sg, nz = (C[2] * x + C[5] * y + C[8] * z) * sg, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    q[i * 3] = nx / l; q[i * 3 + 1] = ny / l; q[i * 3 + 2] = nz / l;
  }
  if (det < 0) for (i = 0; i < spec.idx.length; i += 3) { var t = spec.idx[i + 1]; spec.idx[i + 1] = spec.idx[i + 2]; spec.idx[i + 2] = t; }
  return spec;
}
function paint(spec, c) {
  var n = spec.pos.length / 3, col = spec.col || (spec.col = new Uint8Array(n * 4)), fn = typeof c === 'function' ? c : null, k = fn ? null : hex(c);
  for (var i = 0; i < n; i++) { var r = fn ? hex(fn(spec.pos[i * 3], spec.pos[i * 3 + 1], spec.pos[i * 3 + 2])) : k;
    col[i * 4] = clamp(r[0], 0, 1) * 255; col[i * 4 + 1] = clamp(r[1], 0, 1) * 255; col[i * 4 + 2] = clamp(r[2], 0, 1) * 255; col[i * 4 + 3] = (r.length > 3 ? clamp(r[3], 0, 1) : 1) * 255; }
  return spec;
}
function region(spec, id, crevice) {   // B's own: set aux.x (and add to aux.y) for a whole spec
  var n = spec.pos.length / 3; if (!spec.aux) spec.aux = new Float32Array(n * 4);
  for (var i = 0; i < n; i++) { spec.aux[i * 4] = id; if (crevice) spec.aux[i * 4 + 1] = Math.min(1, spec.aux[i * 4 + 1] + crevice); }
  return spec;
}
function ribbonSpec(points, opts) {
  opts = opts || {}; var n = points.length, B = new Builder(), col = [], c = hex(opts.colour || [1, 1, 1, 1]), len = 0, i;
  var w = opts.width || 0, px = (opts.minPx === undefined ? 1.25 : opts.minPx) / 2, dash = opts.dash || 0;
  for (i = 0; i < n; i++) {
    var a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], t = vec3.norm(vec3.sub(b, a));
    if (opts.closed) { a = points[(i + n - 1) % n]; b = points[(i + 1) % n]; t = vec3.norm(vec3.sub(b, a)); }
    if (i > 0) len += vec3.dist(points[i], points[i - 1]);
    var ww = (points[i].length > 3 ? points[i][3] : 1), al = (points[i].length > 4 ? points[i][4] : 1);
    for (var s = -1; s <= 1; s += 2) { B.v(points[i][0], points[i][1], points[i][2], t[0], t[1], t[2], dash, 0, s, len, w * ww / 2, px * ww); col.push(c[0] * 255, c[1] * 255, c[2] * 255, c[3] * al * 255); }
    if (i > 0) { var k = i * 2; B.tri(k - 2, k - 1, k); B.tri(k - 1, k + 1, k); }
  }
  if (opts.closed && n > 2) { var e = n * 2; B.tri(e - 2, e - 1, 0); B.tri(e - 1, 1, 0); }
  var sp = B.spec(); sp.col = new Uint8Array(col); sp.ribbon = true; return sp;
}
function outlineNormals(spec) {
  var n = spec.pos.length / 3, map = {}, o = new Float32Array(n * 3), i, key;
  for (i = 0; i < n; i++) { key = Math.round(spec.pos[i * 3] * 500) + ',' + Math.round(spec.pos[i * 3 + 1] * 500) + ',' + Math.round(spec.pos[i * 3 + 2] * 500);
    var e = map[key] || (map[key] = [0, 0, 0]); e[0] += spec.nrm[i * 3]; e[1] += spec.nrm[i * 3 + 1]; e[2] += spec.nrm[i * 3 + 2]; }
  for (i = 0; i < n; i++) { key = Math.round(spec.pos[i * 3] * 500) + ',' + Math.round(spec.pos[i * 3 + 1] * 500) + ',' + Math.round(spec.pos[i * 3 + 2] * 500);
    var v = vec3.norm(map[key]); o[i * 3] = v[0]; o[i * 3 + 1] = v[1]; o[i * 3 + 2] = v[2]; }
  return o;
}

/* ===================================================== the GL engine ===================================================== */
var SH = null;   // BBShaders, read at create time
var A = { pos: 0, nrm: 1, uv: 2, col: 3, aux: 4, joints: 5, weights: 6, m0: 7, tint: 11 };
var XMODE = { keep: 0, drain: 1, hairline: 2, hide: 3, grey: 4, soft: 5 };
var BLEND = { glass: 'alpha', flat: 'alpha', wire: 'alpha', glow: 'add', marks: 'alpha', board: 'alpha' };
var TWO_SIDED = { quill: 1, cloth: 1, paper: 1, glass: 1, flat: 1, glow: 1, marks: 1, board: 1, wire: 1 };

function Engine(gl, isGL2) {
  var E = this; E.gl = gl; E.isGL2 = isGL2;
  var inst = isGL2 ? null : gl.getExtension('ANGLE_instanced_arrays');
  E.instancing = isGL2 || !!inst;
  E.uint32 = isGL2 || !!gl.getExtension('OES_element_index_uint');
  E.calls = 0; E.tris = 0; E.meshes = []; E.textures = [];
  var progs = {};
  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { var log = gl.getShaderInfoLog(s); throw new Error('BBScene shader: ' + log + '\n' + src.split('\n').slice(0, 6).join('\n')); }
    return s;
  }
  E.program = function (key, vsrc, fsrc) {
    if (progs[key]) return progs[key];
    var p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vsrc)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsrc));
    for (var i = 0; i < SH.ATTR.length; i++) gl.bindAttribLocation(p, i, SH.ATTR[i]);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('BBScene link (' + key + '): ' + gl.getProgramInfoLog(p));
    var P = { p: p, key: key, u: {}, frame: -1 };
    P.loc = function (n) { var l = P.u[n]; if (l === undefined) l = P.u[n] = gl.getUniformLocation(p, n); return l; };
    progs[key] = P; return P;
  };
  E.progFor = function (kind, mat, variant, skin) {
    var defs = []; if (skin) defs.push('SKIN'); if (variant === 'hull') defs.push('HULL'); if (variant === 'depth') defs.push('DEPTH');
    if (mat && mat.params && mat.params.billboard) defs.push('BILL');
    var fk = variant === 'hull' ? 'hull' : variant === 'depth' ? 'depth' : kind, vk = kind === 'wire' && !variant ? 'ribbon' : kind === 'sky' ? 'sky' : 'mesh';
    if (kind === 'wire' && variant) return null;
    var key = fk + '|' + vk + '|' + defs.join(',') + (kind === 'sky' && !variant ? '|' + mat.id : '');
    if (progs[key]) return progs[key];
    var fsrc = kind === 'sky' && !variant ? SH.skyFS(mat.params.source || SH.SKY_DEFAULT, mat.decl) : SH.fs(fk);
    return E.program(key, SH.vs(vk, defs), fsrc);
  };
  E.setU = function (P, name, v) {
    var l = P.loc(name); if (l === null || l === undefined || v === undefined || v === null) return;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (typeof v === 'boolean') gl.uniform1f(l, v ? 1 : 0);
    else if (v.isTexture) { gl.activeTexture(gl.TEXTURE0 + (v.unit || 0)); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(l, v.unit || 0); }
    else if (v.length === 2) gl.uniform2fv(l, v);
    else if (v.length === 3) gl.uniform3fv(l, v);
    else if (v.length === 4) gl.uniform4fv(l, v);
    else if (v.length === 16 && !v.vec4s) gl.uniformMatrix4fv(l, false, v);
    else if (v.length % 4 === 0) gl.uniform4fv(l, v);
  };

  /* ---- meshes ---- */
  function buf(target, data, dyn) { var b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }
  function upload(M) {
    var s = M.spec; M.b = { pos: buf(gl.ARRAY_BUFFER, s.pos, M.dyn), nrm: buf(gl.ARRAY_BUFFER, s.nrm, M.dyn) };
    if (s.uv) M.b.uv = buf(gl.ARRAY_BUFFER, s.uv, M.dyn); if (s.col) M.b.col = buf(gl.ARRAY_BUFFER, s.col, M.dyn); if (s.aux) M.b.aux = buf(gl.ARRAY_BUFFER, s.aux, M.dyn);
    if (s.joints) M.b.joints = buf(gl.ARRAY_BUFFER, s.joints); if (s.weights) M.b.weights = buf(gl.ARRAY_BUFFER, s.weights);
    var idx = s.idx; if (idx instanceof Uint32Array && !E.uint32) { idx = new Uint16Array(idx); }
    M.ibo = buf(gl.ELEMENT_ARRAY_BUFFER, idx, M.dyn); M.itype = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; M.n = idx.length; M.b.onrm = null;
  }
  E.mesh = function (spec, dyn) { var M = { spec: spec, dyn: !!dyn, isMesh: true, ribbon: !!spec.ribbon }; upload(M); E.meshes.push(M); return M; };
  E.remesh = function (M, spec) {   // replace a dynamic mesh's arrays
    M.spec = spec; var s = spec;
    gl.bindBuffer(gl.ARRAY_BUFFER, M.b.pos); gl.bufferData(gl.ARRAY_BUFFER, s.pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, M.b.nrm); gl.bufferData(gl.ARRAY_BUFFER, s.nrm, gl.DYNAMIC_DRAW);
    if (s.uv) { if (!M.b.uv) M.b.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, M.b.uv); gl.bufferData(gl.ARRAY_BUFFER, s.uv, gl.DYNAMIC_DRAW); }
    if (s.col) { if (!M.b.col) M.b.col = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, M.b.col); gl.bufferData(gl.ARRAY_BUFFER, s.col, gl.DYNAMIC_DRAW); }
    if (s.aux) { if (!M.b.aux) M.b.aux = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, M.b.aux); gl.bufferData(gl.ARRAY_BUFFER, s.aux, gl.DYNAMIC_DRAW); }
    var idx = s.idx; if (idx instanceof Uint32Array && !E.uint32) idx = new Uint16Array(idx);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, M.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW); M.itype = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; M.n = idx.length;
  };
  var tri = E.mesh({ pos: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), nrm: new Float32Array(9), idx: new Uint16Array([0, 1, 2]) });

  /* ---- textures ---- */
  function pot(n) { return (n & (n - 1)) === 0; }
  E.texture = function (canvas, opts) {
    opts = opts || {}; var T = { isTexture: true, canvas: canvas, unit: 0, tex: gl.createTexture(), opts: opts };
    T.mips = (isGL2 || (pot(canvas.width) && pot(canvas.height))) && opts.mips !== false;
    T.update = function (rect) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (rect && T.ready) {
        var x = Math.max(0, rect.x | 0), y = Math.max(0, rect.y | 0), w = Math.min(canvas.width - x, Math.ceil(rect.w)), h = Math.min(canvas.height - y, Math.ceil(rect.h));
        if (w > 0 && h > 0) { var c2 = canvas.getContext('2d'), id = c2.getImageData(x, y, w, h);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x, canvas.height - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, id.data); }
      } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      T.ready = true;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (T.mips) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); E.dirty = true;
    };
    T.update(); E.textures.push(T); return T;
  };

  /* ---- the shadow map ---- */
  E.shadow = null;
  E.setShadow = function (size) {
    if (E.shadow && E.shadow.size === size) return;
    if (E.shadow) { gl.deleteFramebuffer(E.shadow.fbo); gl.deleteTexture(E.shadow.tex); E.shadow = null; }
    if (!size || !isGL2) return;
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (ok) E.shadow = { fbo: f, tex: t, size: size, isTexture: true, unit: 7 }; else { gl.deleteFramebuffer(f); gl.deleteTexture(t); }
  };
  /* ---- an off-screen target for the trial ---- */
  E.target = function (w, h) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    var r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
    return { fbo: f, tex: t, rb: r, w: w, h: h, free: function () { gl.deleteFramebuffer(f); gl.deleteTexture(t); gl.deleteRenderbuffer(r); } };
  };

  /* ---- drawing one drawable ---- */
  function attr(loc, b, size, type, norm) {
    if (b) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, !!norm, 0, 0); }
    else gl.disableVertexAttribArray(loc);
  }
  function divisor(loc, d) { if (isGL2) gl.vertexAttribDivisor(loc, d); else if (inst) inst.vertexAttribDivisorANGLE(loc, d); }
  E.draw = function (D, P, G, variant) {
    var M = D.mesh, mat = D.material, i, k;
    if (P.frame !== G.frame || P.variantTag !== G.tag) {   // the uniforms every program shares, once a frame for each
      gl.useProgram(P.p); P.frame = G.frame; P.variantTag = G.tag;
      for (k in G.u) E.setU(P, k, G.u[k]);
    } else gl.useProgram(P.p);
    if (!variant) { for (k in mat.uniforms) E.setU(P, k, mat.uniforms[k]); for (k in D.uniforms) E.setU(P, k, D.uniforms[k]); }
    E.setU(P, 'uXmode', D.xmode); E.setU(P, 'uUseCol', M.spec.col ? 1 : 0);
    E.setU(P, 'uFade', D.fade === undefined ? 1 : D.fade);
    if (D.joints && D.jointData) { var l = P.loc('uJ[0]') || P.loc('uJ'); if (l) gl.uniform4fv(l, D.jointData); }
    if (mat.kind === 'sky') M = tri;
    var hull = variant === 'hull';
    if (hull && !M.b.onrm) M.b.onrm = buf(gl.ARRAY_BUFFER, outlineNormals(M.spec));
    attr(A.pos, M.b.pos, 3, gl.FLOAT); attr(A.nrm, hull ? M.b.onrm : M.b.nrm, 3, gl.FLOAT);
    attr(A.uv, M.b.uv, 2, gl.FLOAT); if (!M.b.uv) gl.vertexAttrib2f(A.uv, 0, 0);
    attr(A.col, M.b.col, 4, gl.UNSIGNED_BYTE, true); if (!M.b.col) gl.vertexAttrib4f(A.col, 1, 1, 1, 1);
    attr(A.aux, M.b.aux, 4, gl.FLOAT); if (!M.b.aux) gl.vertexAttrib4f(A.aux, 0, 0, 0, 0);
    if (D.joints) { attr(A.joints, M.b.joints, 4, gl.UNSIGNED_BYTE, false); attr(A.weights, M.b.weights, 4, gl.FLOAT);
      if (!M.b.joints) gl.vertexAttrib4f(A.joints, 0, 0, 0, 0); if (!M.b.weights) gl.vertexAttrib4f(A.weights, 1, 0, 0, 0); }
    else { gl.disableVertexAttribArray(A.joints); gl.disableVertexAttribArray(A.weights); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, M.ibo);
    var n = Math.max(0, Math.min(D.count, D.instances));
    if (n > 1 && E.instancing) {
      if (!D.ib) { D.ib = gl.createBuffer(); D.idirty = true; }
      gl.bindBuffer(gl.ARRAY_BUFFER, D.ib);
      if (D.idirty) { gl.bufferData(gl.ARRAY_BUFFER, D.data, gl.DYNAMIC_DRAW); D.idirty = false; }
      for (i = 0; i < 5; i++) { gl.enableVertexAttribArray(A.m0 + i); gl.vertexAttribPointer(A.m0 + i, 4, gl.FLOAT, false, 80, i * 16); divisor(A.m0 + i, 1); }
      if (isGL2) gl.drawElementsInstanced(gl.TRIANGLES, M.n, M.itype, 0, n); else inst.drawElementsInstancedANGLE(gl.TRIANGLES, M.n, M.itype, 0, n);
      for (i = 0; i < 5; i++) { divisor(A.m0 + i, 0); gl.disableVertexAttribArray(A.m0 + i); }
      E.calls++; E.tris += M.n / 3 * n;
    } else {
      for (i = 0; i < 5; i++) gl.disableVertexAttribArray(A.m0 + i);
      var d = D.data;
      for (var q = 0; q < n; q++) { var o = q * 20;
        for (i = 0; i < 5; i++) gl.vertexAttrib4f(A.m0 + i, d[o + i * 4], d[o + i * 4 + 1], d[o + i * 4 + 2], d[o + i * 4 + 3]);
        gl.drawElements(gl.TRIANGLES, M.n, M.itype, 0); E.calls++; E.tris += M.n / 3; }
    }
  };
}

function Material(kind, params, id) {
  var m = this; m.kind = kind; m.params = params || {}; m.id = id; m.uniforms = {}; m.isMaterial = true; m.decl = '';
  var p = m.params, u = m.uniforms;
  function rgb(c, d) { c = hex(c || d); return [c[0], c[1], c[2]]; }
  if (kind === 'wash') { u.uBase = rgb(p.base, [1, 1, 1]); u.uShade = rgb(p.shade, [0.4, 0.4, 0.6]); u.uNoise = p.noise === undefined ? 1 : p.noise; }
  else if (kind === 'feather') { var r = new Float32Array(64); r.vec4s = true; for (var i = 0; i < 16; i++) { var c = hex((p.regions || [])[i] || [0.5, 0.5, 0.5, 1]); r.set([c[0], c[1], c[2], 1], i * 4); }
    u['uReg[0]'] = r; u.uCell = p.cell === undefined ? 14 : p.cell; u.uStreak = p.streak || 0; u.uRuffle = 0; }
  else if (kind === 'quill') { u.uBase = rgb(p.base, [0.5, 0.45, 0.35]); u.uEdge = rgb(p.edge, [0.8, 0.75, 0.6]); }
  else if (kind === 'eye') { u.uBase = rgb(p.base, [0.06, 0.05, 0.045]); }
  else if (kind === 'glass') { var t = hex(p.tint || [0.9, 0.95, 1, 0.12]); u.uGTint = [t[0], t[1], t[2], p.tint && p.tint.length > 3 ? t[3] : 0.12]; u.uLevel = p.level === undefined ? -1e6 : p.level; u.uLiquid = rgb(p.liquid, '#7a1f2b'); }
  else if (kind === 'cloth') { u.uA = rgb(p.a, '#0d7a70'); u.uB = rgb(p.b, '#fffdf8'); u.uSize = p.size || 0.1; }
  else if (kind === 'paper') { u.uTex = p.texture; u.uLit = p.lit === undefined ? 1 : p.lit; }
  else if (kind === 'wire') { u.uBase = rgb(p.colour, [1, 1, 1]); u.uDash = p.plain ? 1 : 0; }
  else if (kind === 'glow') { u.uSoft = p.soft ? 1 : 0; }
  else if (kind === 'board') { u.uTex = p.texture; u.uGlass = 1; }
  else if (kind === 'sky') {
    var un = p.uniforms || {}, k;
    if (Array.isArray(un)) { for (k = 0; k < un.length; k++) m.decl += 'uniform ' + (un[k].indexOf(' ') > 0 ? un[k] : 'float ' + un[k]) + ';\n'; }
    else for (k in un) { var v = un[k], ty = typeof v === 'number' ? 'float' : 'vec' + v.length; m.decl += 'uniform ' + ty + ' ' + k + ';\n'; u[k] = v; }
    m.decl += 'uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uSunDisc; uniform float uWind; uniform float uPhase; uniform float uCamYaw; uniform float uCamPitch;\n';
  }
  m.blend = BLEND[kind] || 'none'; m.twoSided = p.twoSided === undefined ? !!TWO_SIDED[kind] : !!p.twoSided;
}

function Drawable(o) {
  var D = this; D.mesh = o.mesh; D.material = o.material; D.instances = Math.max(1, o.instances | 0 || 1); D.layer = o.layer || (o.material.kind === 'sky' ? 'sky' : 'solid');
  D.shadow = !!o.shadow; D.outline = !!o.outline; D.joints = o.joints | 0; D.xray = o.xray || 'drain'; D.xmode = XMODE[D.xray] || 0;
  D.visible = true; D.count = D.instances; D.uniforms = {}; D.part = o.part || 'scene'; D.isDrawable = true;
  D.data = new Float32Array(D.instances * 20);
  for (var i = 0; i < D.instances; i++) { var k = i * 20; D.data[k] = D.data[k + 5] = D.data[k + 10] = D.data[k + 15] = 1; D.data[k + 16] = D.data[k + 17] = D.data[k + 18] = D.data[k + 19] = 1; }
  D.jointData = null; D.idirty = true; D.changed = true;
  if (D.joints) { D.jointData = new Float32Array(144); for (var j = 0; j < 12; j++) { D.jointData[j * 12] = 1; D.jointData[j * 12 + 5] = 1; D.jointData[j * 12 + 10] = 1; } }
}
Drawable.prototype.setMatrix = function (i, m) { if (i < 0 || i >= this.instances) return; var d = this.data, o = i * 20, w = d[o + 15];
  for (var k = 0; k < 15; k++) d[o + k] = m[k]; d[o + 15] = w; this.idirty = this.changed = true; };
Drawable.prototype.setShape = function (i, s) { this.data[i * 20 + 15] = s; this.idirty = true; };
Drawable.prototype.setTint = function (i, c) { if (i < 0 || i >= this.instances) return; var d = this.data, o = i * 20 + 16;
  d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c.length > 3 ? c[3] : 1; this.idirty = this.changed = true; };
Drawable.prototype.setJoints = function (f) { if (this.jointData) { this.jointData.set(f.subarray ? f.subarray(0, Math.min(f.length, 144)) : f.slice(0, 144)); this.changed = true; } };
Drawable.prototype.setUniform = function (n, v) { this.uniforms[n] = v; this.changed = true; };

/* ===================================================== the Blake set ===================================================== */
/* Colours of 5.2. Each side keeps one silhouette for a type; the side shows in colour, in one attribute, and in the rings cut in the foot
   (one for flame, two for blue). Gold leaf is on one attribute a piece and nowhere else. */
var SET = {
  flame: { body: '#c8452c', light: '#f0d9b0', deep: '#7a3b22', soot: '#2b2420', head: '#f3dfb8', mid: '#dc7a4a' },
  blue:  { body: '#27496d', light: '#9fb4c2', deep: '#1d3552', soot: '#1d2c40', head: '#eed9d0', mid: '#4f7396', yellow: '#e8dc9a' },
  ink: '#3a2a1c', gold: '#c9a227'
};
var PROFILE = {
  king:   [[0.38, 0], [0.38, 0.06, 1], [0.33, 0.11], [0.35, 0.16], [0.30, 0.21], [0.20, 0.32], [0.14, 0.54], [0.12, 0.80], [0.13, 0.93], [0.18, 0.96, 1], [0.18, 0.99, 1], [0, 0.99]],
  queen:  [[0.38, 0], [0.38, 0.06, 1], [0.32, 0.10], [0.34, 0.15], [0.30, 0.20], [0.24, 0.45], [0.17, 0.80], [0.11, 1.01], [0.14, 1.08], [0.15, 1.14], [0.09, 1.18], [0, 1.18]],
  bishop: [[0.34, 0], [0.34, 0.05, 1], [0.28, 0.09], [0.30, 0.13], [0.24, 0.18], [0.12, 0.40], [0.10, 0.66], [0.15, 0.70, 1], [0.15, 0.73, 1], [0.09, 0.75]],
  bishopHead: [[0.09, 0.75], [0.17, 0.86], [0.18, 0.95], [0.13, 1.08], [0.05, 1.19], [0, 1.25]],
  knight: [[0.34, 0], [0.34, 0.05, 1], [0.28, 0.09], [0.30, 0.13], [0.24, 0.18], [0.20, 0.28, 1], [0, 0.28]],
  pawn:   [[0.28, 0], [0.28, 0.04, 1], [0.23, 0.07], [0.24, 0.11], [0.20, 0.16], [0.15, 0.34], [0.09, 0.52], [0.06, 0.56], [0, 0.56]]
};
var OUTLINE = {
  horse: [[-0.16, 0.28], [-0.20, 0.55], [-0.12, 0.84], [0.00, 1.03], [0.10, 1.09], [0.12, 1.00], [0.24, 0.86], [0.30, 0.70], [0.24, 0.62], [0.10, 0.70], [0.14, 0.50], [0.18, 0.28]],
  tyger: [[-0.16, 0.28], [-0.21, 0.56], [-0.16, 0.86], [-0.10, 1.02], [-0.02, 0.97], [0.06, 1.05], [0.13, 0.97], [0.24, 0.84], [0.26, 0.70], [0.16, 0.62], [0.12, 0.50], [0.18, 0.28]]
};
var HEIGHT = [0, 0.77, 1.09, 1.25, 0.96, 1.44, 1.60], BASE_R = [0, 0.28, 0.34, 0.34, 0.34, 0.38, 0.38];

function mixHex(a, b, t) { a = hex(a); b = hex(b); return [mixn(a[0], b[0], t), mixn(a[1], b[1], t), mixn(a[2], b[2], t), 1]; }
function octa(r) {
  var B = new Builder(), P = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (var f = 0; f < 8; f++) { var a = P[F[f][0]], b = P[F[f][1]], c = P[F[f][2]], n = vec3.norm(vec3.add(vec3.add(a, b), c)), i0 = B.pos.length / 3;
    B.v(a[0] * r, a[1] * r, a[2] * r, n[0], n[1], n[2]); B.v(b[0] * r, b[1] * r, b[2] * r, n[0], n[1], n[2]); B.v(c[0] * r, c[1] * r, c[2] * r, n[0], n[1], n[2]); B.tri(i0, i0 + 1, i0 + 2); }
  return B.spec();
}
function torus(R, r, segs, sides) { var p = []; for (var i = 0; i <= segs; i++) { var a = i / segs * Math.PI * 2; p.push([R * Math.cos(a), 0, R * Math.sin(a)]); } return tube(p, r, sides); }
function teardrop(r, h, segs) { return lathe([[0, 0], [r * 0.75, h * 0.14], [r, h * 0.34], [r * 0.72, h * 0.62], [r * 0.28, h * 0.86], [0, h]], segs); }
function archOutline(w, h) {   // a pointed arch struck from two centres, standing on y = 0
  var o = [[-w / 2, 0], [w / 2, 0]], spring = h - w * 0.866, i;
  for (i = 0; i <= 6; i++) { var a = i / 6 * Math.PI / 3; o.push([-w / 2 + w * Math.cos(a), spring + w * Math.sin(a)]); }
  for (i = 5; i >= 0; i--) { var b = i / 6 * Math.PI / 3; o.push([w / 2 - w * Math.cos(b), spring + w * Math.sin(b)]); }
  return o;
}

/* one piece, standing at the origin and facing -z (the Robin's way forward). side 0 flame, 1 blue. */
function buildPiece(type, side, segs) {
  var L = side === 0 ? SET.flame : SET.blue, parts = [], small = Math.max(6, segs >> 2), mid = Math.max(8, segs >> 1), H = HEIGHT[type];
  function add(spec, colour, reg, crev) { paint(spec, colour); if (!spec.aux) spec.aux = new Float32Array(spec.pos.length / 3 * 4); region(spec, reg || 0, crev || 0); parts.push(spec); return spec; }
  function wash(y) { var t = clamp(y / H, 0, 1); return t < 0.16 ? mixHex(L.deep, L.body, t / 0.16) : mixHex(L.body, side === 0 ? L.mid : L.light, smooth((t - 0.16) / 0.84) * (side === 0 ? 0.9 : 0.75)); }
  function body(spec) { return add(spec, function (x, y) { return wash(y); }, 0); }
  function gold(spec) { return add(spec, SET.gold, 1); }
  function rings(r) {   // the rings cut in the foot: one for flame, two for blue
    var ys = side === 0 ? [0.03] : [0.018, 0.042];
    for (var i = 0; i < ys.length; i++) add(lathe([[r + 0.004, ys[i] - 0.006], [r + 0.004, ys[i] + 0.006]], segs), L.soot, 2);
  }
  function at(spec, x, y, z) { return transform(spec, mat4.translation(x, y, z)); }
  var m, i, s;
  if (type === 6) {   /* KING: the Sun-disc */
    body(lathe(PROFILE.king, segs, { capBottom: true })); rings(0.38);
    var turn = side === 0 ? Math.PI / 4 : -Math.PI / 4;
    var place = mat4.compose(mat4.translation(0, 1.29, 0), mat4.rotY(turn), mat4.rotX(Math.PI / 2));
    add(transform(lathe([[0, -0.05], [0.27, -0.05, 1], [0.27, 0.05, 1], [0, 0.05]], segs), place), function (x, y) { return mixHex(side === 0 ? '#f6d489' : L.yellow, side === 0 ? '#ee9a4a' : '#cfd6c4', smooth((1.56 - y) / 0.54) * 0.8); }, 0);
    add(transform(torus(0.27, 0.028, segs, 5), place), L.deep, 0, 0.5);
    if (side === 0) {
      /* a gold hammer across the disc, and three tongues of flame behind */
      for (var hz = -1; hz <= 1; hz += 2) { var ham = mat4.compose(mat4.translation(0, 1.29, 0), mat4.rotY(turn), mat4.translation(0, 0, hz * 0.07), mat4.rotZ(-0.6 * hz));
        gold(transform(box(0.02, 0.2, 0.018), mat4.compose(ham, mat4.translation(0, -0.03, 0))));
        gold(transform(box(0.085, 0.045, 0.03), mat4.compose(ham, mat4.translation(0, 0.17, 0)))); }
      for (i = -1; i <= 1; i++) { s = teardrop(0.07, 0.2 - Math.abs(i) * 0.04, small);   /* three tongues of flame rising from the rim */
        transform(s, mat4.compose(mat4.translation(0, 1.29, 0), mat4.rotY(turn), mat4.rotZ(-i * 0.62), mat4.translation(0, 0.25, 0), mat4.scaling(1, 1, 0.7)));
        add(s, function (x, y) { return mixHex('#c8452c', '#f2b24a', smooth((y - 1.45) / 0.22)); }, 0); }
    } else {
      /* gold compasses: an inverted V under the disc */
      for (var fz = -1; fz <= 1; fz += 2) { for (i = -1; i <= 1; i += 2) gold(transform(box(0.02, 0.215, 0.016), mat4.compose(mat4.translation(0, 1.29, 0), mat4.rotY(turn), mat4.translation(i * 0.088, -0.215, fz * 0.075), mat4.rotZ(i * 0.40))));
        gold(transform(sphere(0.036, small), mat4.compose(mat4.translation(0, 1.29, 0), mat4.rotY(turn), mat4.translation(0, -0.02, fz * 0.075)))); }
    }
  } else if (type === 5) {   /* QUEEN: the Emanation */
    body(lathe(PROFILE.queen, segs, { capBottom: true })); rings(0.38);
    add(at(sphere(0.12, mid), 0, 1.28, 0), L.head, 0);
    var sheet = [[0.08, 1.12], [0.20, 1.20], [0.34, 1.36], [0.40, 1.24], [0.36, 1.02], [0.26, 0.84], [0.22, 0.98], [0.16, 1.06]];
    for (i = -1; i <= 1; i += 2) { s = extrude(sheet.map(function (q) { return [q[0] * i, q[1]]; }), 0.03, 0.01);
      transform(s, mat4.compose(mat4.rotY(-i * 0.85), mat4.translation(0, 0, 0.03)));
      add(s, function (x, y) { return mixHex(side === 0 ? '#e9a070' : L.light, side === 0 ? L.body : L.mid, smooth((1.36 - y) / 0.5)); }, 0); }
    if (side === 0) {   /* a gold crescent moon on its back */
      var cr = [[0, -0.15]], k; for (k = 1; k <= 6; k++) { var a = k / 6 * Math.PI / 2; cr.push([0.17 * Math.sin(a), -0.15 * Math.cos(a)]); }
      cr[cr.length - 1][2] = 1; for (k = 5; k >= 1; k--) { var b = k / 6 * Math.PI / 2; cr.push([0.15 * Math.sin(b), -0.075 * Math.cos(b) - 0.012]); } cr.push([0, -0.087]);
      s = lathe(cr, mid); gold(at(s, 0, 1.575, 0));
    } else {            /* a ring of seven small gold stars */
      for (i = 0; i < 7; i++) { var an = i / 7 * Math.PI * 2 + 0.2; gold(at(octa(0.038), 0.15 * Math.cos(an), 1.45, 0.15 * Math.sin(an))); }
    }
  } else if (type === 3) {   /* BISHOP: Devil and Angel */
    body(lathe(PROFILE.bishop, segs, { capBottom: true })); rings(0.34);
    var head = lathe(PROFILE.bishopHead, segs);
    if (side === 0) {   /* the teardrop twists a quarter turn into a flame point */
      for (i = 0; i < head.pos.length; i += 3) { var t = clamp((head.pos[i + 1] - 0.75) / 0.5, 0, 1), an2 = t * Math.PI / 2, x = head.pos[i], z = head.pos[i + 2] * (1 - 0.3 * t);
        x += 0.05 * Math.sin(t * 5.0) * t; head.pos[i] = x * Math.cos(an2) - z * Math.sin(an2); head.pos[i + 2] = x * Math.sin(an2) + z * Math.cos(an2); }
      add(head, function (x2, y) { return y > 1.15 ? hex(SET.gold) : mixHex('#b93a22', '#f0a04a', smooth((y - 0.78) / 0.38)); }, 0);
      for (i = 0; i < head.pos.length / 3; i++) if (head.pos[i * 3 + 1] > 1.15) head.aux[i * 4] = 1;
      for (i = -1; i <= 1; i += 2) add(transform(teardrop(0.06, 0.24, small), mat4.compose(mat4.translation(i * 0.17, 0.76, 0), mat4.rotZ(-i * 0.3))), function (x2, y) { return mixHex('#c8452c', '#f2b24a', smooth((y - 0.78) / 0.2)); }, 0);
    } else {            /* the teardrop sits on a cloud; two wings meet above as a pointed arch */
      add(head, function (x2, y) { return mixHex(L.mid, L.light, smooth((y - 0.78) / 0.4)); }, 0);
      for (i = 0; i < 3; i++) { var ca = i / 3 * Math.PI * 2 + 0.5; add(transform(sphere(0.105, Math.max(8, small + 2)), mat4.compose(mat4.translation(0.13 * Math.cos(ca), 0.77, 0.13 * Math.sin(ca)), mat4.scaling(1, 0.62, 1))), '#e9d6cf', 0); }
      var wing = [[0.15, 0.80], [0.25, 0.94], [0.24, 1.10], [0.13, 1.25], [0.0, 1.36], [0.07, 1.22], [0.155, 1.08], [0.19, 0.95]];
      for (i = -1; i <= 1; i += 2) add(transform(extrude(wing.map(function (q) { return [q[0] * i, q[1]]; }), 0.05, 0.018), mat4.compose(mat4.rotY(i * 0.7), mat4.translation(i * 0.02, 0, 0.0))), function (x2, y) { return mixHex(L.yellow, '#f3ead2', smooth((y - 0.8) / 0.5)); }, 0);
      gold(at(octa(0.04), 0, 1.38, 0));
    }
    /* the slit: the narrow chink, one dark cut at 35 degrees from upright */
    add(transform(lathe([[0, -0.018], [side === 0 ? 0.178 : 0.195, -0.018, 1], [side === 0 ? 0.178 : 0.195, 0.018, 1], [0, 0.018]], mid), mat4.compose(mat4.translation(0, 0.955, 0), mat4.rotX(-(90 - 35) * Math.PI / 180))), L.soot, 2);
  } else if (type === 2) {   /* KNIGHT: Tyger and Horse. The outline's nose points +x; turn it to face -z. */
    body(lathe(PROFILE.knight, segs, { capBottom: true })); rings(0.34);
    var face = mat4.rotY(Math.PI / 2);
    s = transform(extrude(side === 0 ? OUTLINE.tyger : OUTLINE.horse, 0.21, side === 0 ? 0.03 : 0.045), face);
    if (side === 0) { add(s, function (x, y) { return mixHex('#d9582e', '#f0b062', smooth((y - 0.3) / 0.75)); }, 4);
      for (i = -1; i <= 1; i += 2) { gold(transform(sphere(0.044, small), mat4.compose(face, mat4.translation(0.11, 0.87, i * 0.092))));
        add(transform(sphere(0.016, 6), mat4.compose(face, mat4.translation(0.118, 0.87, i * 0.131))), L.soot, 2); }
    } else { add(s, function (x, y) { return mixHex(L.body, L.light, smooth((y - 0.3) / 0.8) * 0.8); }, 0);
      for (i = -1; i <= 1; i += 2) {   /* the eye closed: one ink arc. The mane: three swept ridges. */
        var arc = []; for (var q = 0; q <= 6; q++) { var ea = Math.PI * (0.15 + 0.7 * q / 6); arc.push([0.115 + 0.045 * Math.cos(ea), 0.925 - 0.022 * Math.sin(ea), i * 0.106]); }
        add(transform(tube(arc, 0.009, 4), face), L.soot, 2);
        for (var r = 0; r < 3; r++) { var y0 = 0.52 + r * 0.14; add(transform(tube([[-0.19 + r * 0.035, y0, i * 0.02], [-0.215 + r * 0.04, y0 + 0.08, i * 0.07], [-0.14 + r * 0.045, y0 + 0.17, i * 0.085]], 0.02, 5), face), L.deep, 0, 0.3); }
      }
      gold(at(torus(0.205, 0.018, segs, 5), 0, 0.285, 0));
    }
  } else if (type === 4) {   /* ROOK: the Tower. The only square piece. */
    add(at(box(0.34, 0.04, 0.34), 0, 0.04, 0), L.deep, 0);
    var tower = at(box(0.30, 0.38, 0.30), 0, 0.46, 0);
    for (i = 0; i < tower.pos.length; i += 3) { var tt = (tower.pos[i + 1] - 0.08) / 0.76, f = 1 - tt * (0.04 / 0.30); tower.pos[i] *= f; tower.pos[i + 2] *= f; }
    body(tower);
    add(at(box(0.29, 0.03, 0.29), 0, 0.87, 0), side === 0 ? L.deep : L.body, 0);
    for (i = 0; i < 4; i++) { var fx = (i & 1 ? 1 : -1) * 0.255, fz = (i & 2 ? 1 : -1) * 0.255; s = transform(octa(0.055), mat4.compose(mat4.translation(fx, 0.925, fz), mat4.scaling(1, 1.25, 1)));
      if (side === 0) gold(s); else add(s, L.light, 0); }
    for (i = 0; i < 4; i++) {
      var rot = mat4.rotY(i * Math.PI / 2), dz = -0.292;
      add(transform(extrude(archOutline(0.27, 0.50), 0.012, 0), mat4.compose(rot, mat4.translation(0, 0.155, dz))), L.soot, 2);
      if (side === 0) { s = transform(extrude(archOutline(0.21, 0.43), 0.014, 0), mat4.compose(rot, mat4.translation(0, 0.17, dz - 0.006))); add(s, '#f6a13a', 3); }
      else {
        add(transform(extrude(archOutline(0.21, 0.43), 0.014, 0), mat4.compose(rot, mat4.translation(0, 0.17, dz - 0.006))), L.light, 0);
        for (var sx = -1; sx <= 1; sx += 2) for (var sy = 0; sy < 3; sy++) gold(transform(octa(0.02), mat4.compose(rot, mat4.translation(sx * 0.05, 0.24 + sy * 0.09, dz - 0.016))));
        gold(transform(octa(0.036), mat4.compose(rot, mat4.translation(0, 0.745, dz + 0.012), mat4.scaling(1, 1, 0.4))));
      }
    }
  } else {                    /* PAWN: the Traveller. Leans 6 degrees the way it is going. */
    var lean = mat4.rotX(-6 * Math.PI / 180);
    body(transform(lathe(PROFILE.pawn, segs, { capBottom: true }), lean)); rings(0.28);
    add(transform(at(sphere(0.10, mid), 0, 0.66, 0), lean), L.head, 0);
    add(transform(tube([[0.20, 0, -0.02], [0.20, 0.77, -0.02]], 0.017, 5), lean), L.soot, 2);
    if (side === 1) gold(transform(at(sphere(0.03, 6), 0.20, 0.785, -0.02), lean));
    s = at(box(0.06, 0.035, 0.07), 0.02, 0.035, -0.28);   /* one foot ahead */
    for (i = 0; i < s.pos.length; i += 3) if (s.pos[i + 2] < -0.3 && s.pos[i + 1] > 0.04) s.pos[i + 1] = 0.025;
    add(s, L.deep, 0);
    if (side === 0) gold(transform(at(transform(lathe([[0, -0.01], [0.135, -0.01, 1], [0.135, 0.01, 1], [0, 0.01]], mid), mat4.rotX(Math.PI / 2)), 0, 0.685, 0.105), lean));
    else { add(transform(at(lathe([[0, -0.012], [0.185, -0.012, 1], [0.185, 0.012, 1], [0.1, 0.02], [0.085, 0.09], [0, 0.10]], mid), 0, 0.735, 0), lean), L.deep, 0); }
  }
  var out = merge(parts); out.height = H; return out;
}

/* ===================================================== the board ===================================================== */
function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
var BOARD = { x0: -6.1, x1: 4.4, z0: -4.4, z1: 4.4 };

/* The sheet the game is played on, painted once on a 2D canvas: washes for the squares, an inked border of leaf and tendril,
   engraved file letters and rank numbers, the shelf, the ruler's ticks. Canvas x runs with world x, canvas y with world z. */
function paintBoard(cv, K, fontOK) {
  var W = cv.width, Hh = cv.height, c = cv.getContext('2d'), R = rng(1794), sx = W / (BOARD.x1 - BOARD.x0), sz = Hh / (BOARD.z1 - BOARD.z0);
  function X(x) { return (x - BOARD.x0) * sx; } function Z(z) { return (z - BOARD.z0) * sz; }
  var u = sx;   // pixels for one square
  c.fillStyle = '#f1e8d2'; c.fillRect(0, 0, W, Hh);
  var i, j, k;
  /* a mottled ground, like a sheet tinted by hand */
  for (i = 0; i < 260; i++) { var gx = R() * W, gy = R() * Hh, gr = (0.3 + R() * 1.2) * u, g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    var warm = R() < 0.5; g.addColorStop(0, warm ? 'rgba(226,204,150,0.10)' : 'rgba(255,252,240,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
  function wobblyRect(x0, z0, x1, z1, amp) {
    var pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; c.beginPath();
    for (var e = 0; e < 4; e++) { var a = pts[e], b = pts[(e + 1) % 4];
      for (var q = 0; q < 5; q++) { var t = q / 5, px = X(a[0] + (b[0] - a[0]) * t) + (q ? (R() - 0.5) * amp : (R() - 0.5) * amp * 0.5), py = Z(a[1] + (b[1] - a[1]) * t) + (q ? (R() - 0.5) * amp : (R() - 0.5) * amp * 0.5);
        if (e === 0 && q === 0) c.moveTo(px, py); else c.lineTo(px, py); } }
    c.closePath();
  }
  for (j = 0; j < 8; j++) for (i = 0; i < 8; i++) {
    var dark = ((i + j) & 1) === 1, x0 = -4 + i, z0 = -4 + j;   // a1 (file 0, rank 0, z = +3.5) is dark
    dark = ((i + (7 - j)) & 1) === 0;
    if (dark) {
      wobblyRect(x0 + 0.012, z0 + 0.012, x0 + 0.988, z0 + 0.988, u * 0.022); c.fillStyle = 'rgba(111,143,134,0.86)'; c.fill();
      c.save(); c.clip();
      for (k = 0; k < 7; k++) { var bx = X(x0 + R()), by = Z(z0 + R()), br = (0.25 + R() * 0.5) * u, gg = c.createRadialGradient(bx, by, 0, bx, by, br);
        var dk = R() < 0.55; gg.addColorStop(0, dk ? 'rgba(70,108,104,0.30)' : 'rgba(170,196,180,0.26)'); gg.addColorStop(1, 'rgba(111,143,134,0)'); c.fillStyle = gg; c.fillRect(bx - br, by - br, br * 2, br * 2); }
      c.restore();
      wobblyRect(x0 + 0.012, z0 + 0.012, x0 + 0.988, z0 + 0.988, u * 0.02); c.strokeStyle = 'rgba(58,60,52,0.42)'; c.lineWidth = Math.max(1, u * 0.014); c.stroke();
    } else {
      wobblyRect(x0 + 0.01, z0 + 0.01, x0 + 0.99, z0 + 0.99, u * 0.02); c.fillStyle = 'rgba(240,224,170,0.34)'; c.fill();
    }
  }
  c.lineJoin = 'round'; c.lineCap = 'round';
  /* ink rules round the squares and the slab */
  wobblyRect(-4.0, -4.0, 4.0, 4.0, u * 0.012); c.strokeStyle = 'rgba(58,42,28,0.85)'; c.lineWidth = Math.max(1.2, u * 0.022); c.stroke();
  wobblyRect(BOARD.x0 + 0.07, BOARD.z0 + 0.07, BOARD.x1 - 0.07, BOARD.z1 - 0.07, u * 0.012); c.strokeStyle = 'rgba(58,42,28,0.7)'; c.lineWidth = Math.max(1, u * 0.016); c.stroke();
  /* the shelf: a pale wash and faint rings where taken pieces stand */
  wobblyRect(-5.98, -4.22, -4.5, 4.22, u * 0.03); c.fillStyle = 'rgba(208,192,150,0.30)'; c.fill(); c.strokeStyle = 'rgba(58,42,28,0.45)'; c.lineWidth = Math.max(1, u * 0.012); c.stroke();
  for (var s = 0; s < 2; s++) for (k = 0; k < 16; k++) { var p = shelfSlot(K, s, k); c.beginPath(); c.arc(X(p[0]), Z(p[2]), u * 0.17, 0, 7); c.strokeStyle = 'rgba(58,42,28,0.16)'; c.lineWidth = Math.max(1, u * 0.01); c.stroke(); }
  /* leaf and tendril along the rim */
  function tendril(ax, az, bx2, bz2, n) {
    var dx = bx2 - ax, dz = bz2 - az, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    c.strokeStyle = 'rgba(13,86,81,0.72)'; c.lineWidth = Math.max(1, u * 0.016); c.beginPath();
    for (var q = 0; q <= 60; q++) { var t = q / 60, w = Math.sin(t * Math.PI * n) * 0.05, px = X(ax + dx * t + nx * w), py = Z(az + dz * t + nz * w); if (q) c.lineTo(px, py); else c.moveTo(px, py); }
    c.stroke();
    for (q = 0; q < n; q++) { var tt = (q + 0.5) / n, sgn = q % 2 ? 1 : -1, cx = ax + dx * tt + nx * sgn * 0.085, cz = az + dz * tt + nz * sgn * 0.085, an = Math.atan2(dz, dx) + sgn * 0.9;
      c.save(); c.translate(X(cx), Z(cz)); c.rotate(an); c.beginPath(); c.moveTo(-u * 0.07, 0); c.quadraticCurveTo(0, -u * 0.05, u * 0.08, 0); c.quadraticCurveTo(0, u * 0.05, -u * 0.07, 0);
      c.fillStyle = q % 3 === 0 ? 'rgba(168,72,31,0.65)' : 'rgba(13,122,112,0.55)'; c.fill(); c.restore(); }
  }
  tendril(-6.0, -4.3, -6.0, 4.3, 22); tendril(-4.42, -4.3, -4.42, 4.3, 22);
  tendril(-3.9, -4.3, 4.2, -4.3, 20); tendril(-3.9, 4.3, 4.2, 4.3, 20);
  /* the ruler along x = +4.2: a tick every ten, a short one every five */
  c.strokeStyle = 'rgba(58,42,28,0.85)';
  for (k = 0; k <= 20; k++) { var zz = 4 - k * 0.4, big = k % 2 === 0; c.lineWidth = Math.max(1, u * (big ? 0.02 : 0.012)); c.beginPath(); c.moveTo(X(big ? 4.09 : 4.14), Z(zz)); c.lineTo(X(4.31), Z(zz)); c.stroke(); }
  c.lineWidth = Math.max(1, u * 0.012); c.beginPath(); c.moveTo(X(4.2), Z(4)); c.lineTo(X(4.2), Z(-4)); c.stroke();
  /* engraved file letters and rank numbers */
  c.fillStyle = 'rgba(58,42,28,0.9)'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'italic ' + Math.round(u * 0.26) + 'px ' + (fontOK ? '"IM Fell English", ' : '') + 'Georgia, serif';
  for (i = 0; i < 8; i++) {
    var ch = 'abcdefgh'[i];
    c.save(); c.translate(X(-3.5 + i), Z(4.19)); c.fillText(ch, 0, 0); c.restore();
    c.save(); c.translate(X(-3.5 + i), Z(-4.19)); c.rotate(Math.PI); c.fillText(ch, 0, 0); c.restore();
    c.save(); c.translate(X(-4.2), Z(3.5 - i)); c.fillText(String(i + 1), 0, 0); c.restore();
  }
}
function shelfSlot(K, side, k) {
  var x = K.SHELF_X - 0.55 * (k >= 8 ? 1 : 0), z = 0.45 + 0.5 * (k % 8);
  return [x, 0, side === 0 ? z : -z];
}
function sqXZ(s) { return [(s & 7) - 3.5, 3.5 - (s >> 3)]; }

/* the slab, the pedestal and the gold inner rule, as two specs: wash and gold */
function buildFurniture(K, segs) {
  var parts = [], i;
  /* slab sides and underside (the top is the painted sheet) */
  /* the slab is a tray: a floor, and a frame round a shallow well under the 64 squares, where the pawn plate lies */
  var slab = transform(box((BOARD.x1 - BOARD.x0) / 2, 0.08, (BOARD.z1 - BOARD.z0) / 2), mat4.translation((BOARD.x0 + BOARD.x1) / 2, -0.222, 0));
  paint(slab, '#b9a57c'); region(slab, 0); parts.push(slab);
  var fr = [[(BOARD.x0 - 4) / 2, 0, (-4 - BOARD.x0) / 2, 4.4], [4.2, 0, 0.2, 4.4], [0, -4.2, 4, 0.2], [0, 4.2, 4, 0.2]];
  for (i = 0; i < 4; i++) { var fb = transform(box(fr[i][2], 0.07, fr[i][3]), mat4.translation(fr[i][0], -0.072, fr[i][1])); paint(fb, function (x, y) { return y > -0.1 ? '#e2d5b4' : '#b9a57c'; }); region(fb, 0); parts.push(fb); }
  var lip = transform(box((BOARD.x1 - BOARD.x0) / 2 + 0.06, 0.04, (BOARD.z1 - BOARD.z0) / 2 + 0.06), mat4.translation((BOARD.x0 + BOARD.x1) / 2, -0.34, 0)); paint(lip, '#8f7a55'); region(lip, 0); parts.push(lip);
  /* the pedestal: a turned column from the cage floor to the slab */
  var fy = K.FLOOR_Y, ped = lathe([[1.9, fy], [1.9, fy + 0.18, 1], [1.5, fy + 0.3], [1.62, fy + 0.5], [1.25, fy + 0.8], [1.05, fy + 1.8], [0.95, -2.6], [1.05, -1.6], [1.2, -1.1], [1.0, -0.9], [1.3, -0.62], [1.9, -0.46], [2.3, -0.38, 1], [2.3, -0.38]], segs);
  paint(ped, function (x, y) { return mixHex('#7d6846', '#cdb98f', smooth((y - fy) / (-0.4 - fy))); }); region(ped, 0); parts.push(ped);
  var rule = [[0, -4.07, 4.07, 0.016], [0, 4.07, 4.07, 0.016], [-4.07, 0, 0.016, 4.07], [4.07, 0, 0.016, 4.07]];
  for (i = 0; i < 4; i++) { var g = transform(box(rule[i][2], 0.004, rule[i][3]), mat4.translation(rule[i][0], 0.003, rule[i][1])); paint(g, '#c9a227'); region(g, 1); parts.push(g); }
  return { wash: merge(parts) };
}
function boardTop() {
  var s = transform(grid(1, 1, BOARD.x1 - BOARD.x0, BOARD.z1 - BOARD.z0), mat4.compose(mat4.translation((BOARD.x0 + BOARD.x1) / 2, 0, 0), mat4.rotX(-Math.PI / 2)));
  /* after the turn, uv.y = 1 is at z = -4.4, which is the top row of the canvas once it is flipped on upload */
  return s;
}

/* ===================================================== the registry, the tiers, the camera ===================================================== */
var PARTS = [];
function register(part) {
  if (!part || !part.name) return false;
  for (var i = 0; i < PARTS.length; i++) if (PARTS[i].name === part.name) { PARTS[i] = part; return true; }
  PARTS.push(part); return true;
}
/* dpr cap, share of the pixels kept, lathe segments, shadow map, ink hull, granulation, thinking lines at once, pixel cap */
var TIERS = [
  { name: 'Lite',     dpr: 1,   px: 0.62, segs: 16, shadow: 0,    hull: false, gran: 0, lines: 12,  cap: 3.4e6, cuts: [1, 2, 3, 4, 5, 6, 10] },
  { name: 'Standard', dpr: 1.5, px: 0.85, segs: 32, shadow: 1024, hull: true,  gran: 1, lines: 40,  cap: 3.4e6, cuts: [] },
  { name: 'Full',     dpr: 2,   px: 1,    segs: 48, shadow: 2048, hull: true,  gran: 1, lines: 120, cap: 2.2e6, cuts: [] }
];
var COST = [0.42, 0.7, 1];
var FOV = 32 * Math.PI / 180, NEAR = 0.5, FAR = 900;
var SHOT = {
  arch:    { dir: [0.93, 0.37, 0], tall: [0.83, 0.56, 0], at: [0, 2.5, 0], box: [-6.1, -0.5, -8.4, 4.4, 5.5, 8.4], tallBox: [-4.6, -0.5, -7.6, 4.4, 4.2, 7.6] },
  /* [B] on a picture taller than wide the two shoulder shots turn nearly square-on and fit the board alone, or a square could not be 40 px wide at 390 (5.7) */
  robin:   { dir: [0.10, 0.60, 0.79], at: [0, 0.3, -0.6], box: [-4.6, 0, -7.4, 4.6, 2.4, 5.2], fov: 42 * Math.PI / 180, tall: [0.0, 0.72, 0.69], tallAt: [0, 0.3, -1.0], tallBox: [-4.03, 0, -4.3, 4.03, 0.5, 4.05] },
  tit:     { dir: [-0.10, 0.60, -0.79], at: [0, 0.3, 0.6], box: [-4.6, 0, -5.2, 4.6, 2.4, 7.4], fov: 42 * Math.PI / 180, tall: [0.0, 0.72, -0.69], tallAt: [0, 0.3, 1.0], tallBox: [-4.03, 0, -4.05, 4.03, 0.5, 4.3] },
  above:   { dir: [0, 1, 0.5], at: [0, 0, 0], box: [-6.1, 0, -6.6, 4.4, 0, 6.6], up: [0, 0, -1], fixed: true },
  posters: { dir: [1, 0.05, 0], at: [-10.5, 5.5, 0], box: [-10.5, 0, -7, -10.5, 11, 7] },
  'break': { dir: [0.9, 0.12, 0.42], tall: [0.9, 0.14, 0.42], tallAt: [-6.8, -6.3, 0], tallBelow: 0.7, tallFov: 60 * Math.PI / 180, at: [-6.8, -3.2, 0], box: [-7.8, -5, -3.4, -5.8, -0.6, 3.4] },
  sky:     { pos: [2, 1, 2], at: [0, 18, 0], up: [-0.7, 0, -0.7], fixed: true, fov: 96 * Math.PI / 180 }
};
function guessTier(info) {
  var s = String(info || '').toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(s)) return 0;
  var n = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4, mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 4;
  var coarse = false; try { coarse = window.matchMedia('(pointer:coarse)').matches; } catch (e) { }
  if (n <= 4 || mem <= 2) return coarse ? 0 : 1;
  if (coarse) return 1;
  return n >= 8 && mem >= 8 ? 2 : 1;
}
function defaultEnv(K, now) {
  var st = K.BREAK_STAND, b = K.BREAK_AT;
  return { phase: 0.35, sun: { dir: vec3.norm([0.42, 0.86, 0.30]), disc: 0 }, key: [1, 0.965, 0.878], fill: [0.76, 0.83, 0.90],
    zenith: hex('#5f93b8').slice(0, 3), horizon: hex('#e9efe6').slice(0, 3), cloudLit: hex('#fffdf8').slice(0, 3), cloudShade: hex('#b9c6cf').slice(0, 3),
    shadowTint: hex('#6a6f9a').slice(0, 3), night: 0, wind: 0, intro: { t: 1e9, done: true },
    spots: { swing: [-5.5, 6, -6.5], dish: [3.2, 1.6, K.PERCH_Z + 1.2], p16: [-10.9, 0.2, -4.4],
      stand: [[b[0], b[1], b[2] + st], [b[0], b[1], b[2] - st]], glass: [[b[0], b[1] + 1.33, b[2] + 0.3], [b[0], b[1] + 1.33, b[2] - 0.3]], rim: 1.07,
      cracker: [b[0] + 0.3, b[1] + 1.33, b[2]], cheese: [b[0] - 0.25, b[1] + 1.33, b[2] + 0.1], lid: [b[0], b[1] + 1.33, b[2] - 0.05] } };
}

/* ===================================================== create ===================================================== */
function create(glCanvas, overlayCanvas, opts) {
  opts = opts || {}; SH = window.BBShaders;
  var K = (window.BBCore && window.BBCore.K) || (window.BBMock && window.BBMock.K);
  if (!K) throw new Error('BBScene.create: BBCore.K is not there');
  var COL = opts.colours || K.COL;
  var S = { kind: 'none', info: '', tier: 0, trialMs: null };
  var gl = null, isGL2 = false, E = null, lost = false;
  var reduce = !!opts.reduce, paused = false, chosen = opts.tier !== undefined && opts.tier >= 0;
  var layers = {}, i; for (i = 0; i < K.LAYERS.length; i++) layers[K.LAYERS[i]] = false; for (i = 0; i < K.EXTRAS.length; i++) layers[K.EXTRAS[i]] = false;
  var cursor = -1, selection = -1, targets = [], focusPiece = -1;
  var W = 2, H = 2, cssW = 1, cssH = 1, dpr = 1, quality = 1, frames = 0, frameId = 0, dirty = true;
  var xray = 0, xrayFrom = 0, xrayT0 = -1e9, xrayTarget = 0;
  var last = { rev: -1, view: -1, head: -1, seed: null, now: 0, auxSig: '', drawAt: -1e9, partsMoving: false, start: null };
  var pickBoxes = {}, drawables = [], matId = 0;
  var env = defaultEnv(K, 0), camNow = null, VP = mat4.create(), IVP = mat4.create(), SVP = mat4.create(), VPsky = mat4.create(), IVPsky = mat4.create();
  var partState = {}, stats = { calls: 0, tris: 0, passes: 0, shadowCalls: 0, submitted: 0, by: {} }, gov = { n: 0, slow: 0, fast: 0, spells: 0, min: 1, max: 0, lastT: 0, extra: 0, stepped: false };
  var own = null;   // B's own drawables for this context
  var c2d = null, ov = null;   // the flat board's context; the overlay's context

  /* ---- context ---- */
  var software = false;
  function getGL() {
    if (opts.noGL) return;
    var attrs = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep };
    try { if (!opts.gl1) gl = glCanvas.getContext('webgl2', attrs); } catch (e) { gl = null; }
    if (gl) isGL2 = true; else { try { gl = glCanvas.getContext('webgl', attrs) || glCanvas.getContext('experimental-webgl', attrs); } catch (e2) { gl = null; } }
    if (!gl) return;
    try { var x = gl.getExtension('WEBGL_debug_renderer_info'); S.info = String((x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || ''); } catch (e3) { S.info = ''; }
    software = /swiftshader|llvmpipe|software|basic render/i.test(S.info);
    var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || !hp.precision) { gl = null; return; }
  }
  getGL();
  if (gl) S.kind = isGL2 ? 'webgl2' : 'webgl1';
  else { try { c2d = glCanvas.getContext('2d'); } catch (e) { c2d = null; } S.kind = c2d ? '2d' : 'none'; }
  try { ov = overlayCanvas ? overlayCanvas.getContext('2d') : null; } catch (e4) { ov = null; }
  var maxTier = S.kind === 'webgl2' ? 2 : 0;
  S.tier = S.kind === '2d' || S.kind === 'none' ? 0 : chosen ? Math.min(maxTier, opts.tier) : Math.min(maxTier, guessTier(S.info));

  function cutsNow() { var c = TIERS[S.tier].cuts.slice(), n = gov.extra, k = 1; while (n > 0 && k <= 10) { if (c.indexOf(k) < 0) { c.push(k); n--; } k++; } return c; }
  function hasCut(k) { return cutsNow().indexOf(k) >= 0; }

  /* ---- the ctx handed to parts, and used by B for its own things ---- */
  function makeCtx(partName) {
    var ctx = { K: K, tier: S.tier, isGL2: isGL2, reduce: reduce, mat4: mat4, vec3: vec3, quat: quat };
    ctx.lathe = lathe; ctx.extrude = extrude; ctx.box = box; ctx.sphere = sphere; ctx.tube = tube; ctx.merge = merge; ctx.transform = transform; ctx.paint = paint;
    ctx.quad = function (w, h) { return quad(w, h); }; ctx.grid = function (nx, ny) { return grid(nx, ny, 1, 1); };
    ctx.mesh = function (spec) { return E.mesh(spec); };
    ctx.ribbon = function (points, o) { return E.mesh(ribbonSpec(points, o)); };
    ctx.material = function (kind, params) { if (SH.KINDS.indexOf(kind) < 0 && kind !== 'marks' && kind !== 'board') throw new Error('BBScene: no material called ' + kind); return new Material(kind, params, ++matId); };
    ctx.drawable = function (o) { o.part = partName; var D = new Drawable(o); drawables.push(D); dirty = true; return D; };
    ctx.textCanvas = function (w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var fr = (document.fonts && document.fonts.ready) ? document.fonts.ready.then(function () { return true; }) : Promise.resolve(true);
      return { canvas: cv, c2d: cv.getContext('2d'), fontsReady: fr }; };
    ctx.texture = function (canvas, o) { var T = E.texture(canvas, o); var up = T.update; T.update = function (r) { up(r); dirty = true; }; return T; };
    ctx.pickBox = function (id, min, max) { pickBoxes[partName + ':' + id] = { part: partName, id: id, min: min.slice(), max: max.slice() }; };
    ctx.skyColour = function (dir) { var t = smooth((dir[1] + 0.05) / 0.8); return vec3.lerp(env.horizon, env.zenith, t); };
    return ctx;
  }

  /* ---- camera ---- */
  var cam = { shot: 'arch', opts: {}, yawOff: 0, pitchOff: 0, zoom: 1, from: null, t0: -1e9, pending: null, moved: true, pos: [20, 8, 0], at: [0, 2.5, 0], up: [0, 1, 0] };
  var proj = mat4.create(), view = mat4.create();
  function fitDist(dir, at, bx, up, aspect, lim, fov) {
    var P = mat4.perspective(mat4.create(), fov || FOV, aspect, NEAR, FAR), V = mat4.create(), lo = 2, hi = 400, corners = [], a, b, c; lim = lim || 0.96;
    for (a = 0; a < 2; a++) for (b = 0; b < 2; b++) for (c = 0; c < 2; c++) corners.push([bx[a * 3], bx[1 + b * 3], bx[2 + c * 3]]);
    for (var it = 0; it < 22; it++) {
      var d = (lo + hi) / 2, ok = true; mat4.lookAt(V, vec3.add(at, vec3.scale(dir, d)), at, up); var M = mat4.mul(mat4.create(), P, V);
      for (var k = 0; k < 8; k++) { var q = mat4.point4(M, corners[k]); if (q[3] <= 0.01 || Math.abs(q[0] / q[3]) > lim || Math.abs(q[1] / q[3]) > lim) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    return hi;
  }
  function isTall(s, aspect) { return !!s.tall && (aspect < (s.tallBelow || 1) || (!!s.tallBox && cssW < 520)); }
  function shotFov(name, aspect) { var s = SHOT[name] || SHOT.arch; return (isTall(s, aspect) ? s.tallFov : s.fov) || FOV; }
  function shotPose(name, o, aspect, orbit) {
    var s = SHOT[name] || SHOT.arch, up = s.up || [0, 1, 0];
    if (s.pos) return { pos: s.pos.slice(), at: s.at.slice(), up: up };
    var tall = isTall(s, aspect), dir = vec3.norm(tall ? s.tall : s.dir), at = (tall && s.tallAt ? s.tallAt : s.at).slice(), bx = tall && s.tallBox ? s.tallBox : s.box;
    if (name === 'posters' && o && o.poster) {
      var pb = partBox('world', o.poster);
      if (pb) { var cx = [(pb.min[0] + pb.max[0]) / 2, (pb.min[1] + pb.max[1]) / 2, (pb.min[2] + pb.max[2]) / 2], ex = [pb.max[0] - pb.min[0], pb.max[1] - pb.min[1], pb.max[2] - pb.min[2]];
        /* square-on: look along the poster's thin side, from inside the cage */
        var n = ex[0] <= ex[2] ? [1, 0, 0] : [0, 0, 1]; if (vec3.dot(n, cx) > 0) n = vec3.scale(n, -1);
        var hyp = Math.hypot(cx[0], cx[2]) || 1; if (Math.abs(ex[0] - ex[2]) < Math.max(ex[0], ex[2]) * 0.7 && ex[0] > 0.3 && ex[2] > 0.3) n = [-cx[0] / hyp, 0, -cx[2] / hyp];
        dir = vec3.norm([n[0], 0.03, n[2]]); at = cx; var wd = Math.max(ex[0], ex[2]) * 0.8, tx = [-n[2] * wd, 0, n[0] * wd];
        bx = [cx[0] - Math.abs(tx[0]), pb.min[1], cx[2] - Math.abs(tx[2]), cx[0] + Math.abs(tx[0]), pb.max[1], cx[2] + Math.abs(tx[2])]; }
    }
    if (orbit && !s.fixed && (cam.yawOff || cam.pitchOff)) {
      var az = Math.atan2(dir[0], dir[2]) + cam.yawOff, el = clamp(Math.asin(dir[1]) + cam.pitchOff, 10 * Math.PI / 180, 60 * Math.PI / 180);
      dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    }
    var d = fitDist(dir, at, bx, up, aspect, name === 'posters' && o && o.poster ? 0.74 : (name === 'robin' || name === 'tit') && !tall ? 0.8 : 0, shotFov(name, aspect));   // over a shoulder the board keeps clear of the buttons on the picture
    /* test 4 of 12.2: both birds stay in the picture over a shoulder. Their boxes are read once a shot, so a leaning bird does not move the camera. */
    /* [integration] over a shoulder the eye stays inside the cage, above and behind the near bird: no wire or gold band crosses the board, and the near bird
       does not stand over its own back rank. The far bird is kept in the picture as far as that allows. (Test 4 of 12.2 asked for both birds; the near one is now below the picture.) */
    if ((name === 'robin' || name === 'tit') && !tall) {
      if (!cam.birds || cam.birdsFor !== name) { cam.birds = [birdWorldBox(0), birdWorldBox(1)]; cam.birdsFor = name; }
      var bb = cam.birds[name === 'robin' ? 1 : 0]; d = Math.max(d, fitDist(dir, at, [bb.min[0], bb.min[1], bb.min[2], bb.max[0], bb.max[1], bb.max[2]], up, aspect, 0.995, shotFov(name, aspect)));
      d = Math.min(d, (K.CAGE_R - 1.2) / Math.max(0.2, Math.hypot(dir[0], dir[2])));
    }
    d *= orbit ? cam.zoom : 1;
    return { pos: vec3.add(at, vec3.scale(dir, d)), at: at, up: up };
  }
  /* Act 2: a camera handed in by the director (aux.act.camera: pos, at, up, fov, and k, its weight against the shot's own pose). It eases in over 900 ms
     from wherever the picture was, and the shot eases back over 800 ms when it is let go; act.cut makes either a cut. Orbit and zoom are ignored while it holds. */
  var free = { on: false, t0: -1e9, from: null, last: null, k: 0 };
  function cameraAt(now, state, aux) {
    var aspect = cssW / cssH, act = aux && aux.act, fc = act && act.camera && act.camera.pos ? act.camera : null;
    if (fc && !free.on) { free.on = true; free.from = camNow && !act.cut && !reduce ? { pos: cam.pos.slice(), at: cam.at.slice(), up: cam.up.slice(), fov: cam.fov || FOV } : null; free.t0 = free.from ? now : -1e9; }
    else if (!fc && free.on) { free.on = false; if (free.last && !(act && act.cut) && !reduce && vec3.len(vec3.sub(free.last.pos, shotPose(cam.shot, cam.opts, aspect, true).pos)) < 80) { cam.from = free.last; cam.t0 = now; }   /* from far off (the park, the open sky) it is a cut */ else { cam.from = null; cam.t0 = -1e9; } free.last = null; dirty = true; }
    if (cam.pending && !(state && state.flight)) { var p = cam.pending; cam.pending = null; startShot(p.name, p.opts, now); }
    var to = shotPose(cam.shot, cam.opts, aspect, !fc), t = reduce ? 1 : clamp((now - cam.t0) / 800, 0, 1), e = smooth(t);
    var c = cam.from && t < 1 ? { pos: vec3.lerp(cam.from.pos, to.pos, e), at: vec3.lerp(cam.from.at, to.at, e), up: vec3.norm(vec3.lerp(cam.from.up, to.up, e)) } : to;
    cam.easing = t < 1 && !!cam.from; cam.pos = c.pos; cam.at = c.at; cam.up = c.up;
    var fovTo = shotFov(cam.shot, aspect), fovFrom = cam.from && cam.from.fov ? cam.from.fov : fovTo; cam.fov = t < 1 ? fovFrom + (fovTo - fovFrom) * e : fovTo;
    free.k = 0;
    if (fc) {
      var fk = fc.k === undefined ? 1 : clamp(fc.k, 0, 1), fu = fc.up || [0, 1, 0], ft = free.from ? clamp((now - free.t0) / 900, 0, 1) : 1, fe = 1 - (1 - ft) * (1 - ft) * (1 - ft), ffov = fc.fov || cam.fov;
      if (fk < 1) c = { pos: vec3.lerp(c.pos, fc.pos, fk), at: vec3.lerp(c.at, fc.at, fk), up: vec3.norm(vec3.lerp(c.up, fu, fk)) }; else c = { pos: [fc.pos[0], fc.pos[1], fc.pos[2]], at: [fc.at[0], fc.at[1], fc.at[2]], up: [fu[0], fu[1], fu[2]] };
      ffov = cam.fov + (ffov - cam.fov) * fk;
      if (ft < 1) { c = { pos: vec3.lerp(free.from.pos, c.pos, fe), at: vec3.lerp(free.from.at, c.at, fe), up: vec3.norm(vec3.lerp(free.from.up, c.up, fe)) }; ffov = free.from.fov + (ffov - free.from.fov) * fe; }
      cam.fov = ffov; cam.pos = c.pos; cam.at = c.at; cam.up = c.up; cam.easing = cam.easing || ft < 1; free.k = fk;
      free.last = { pos: c.pos.slice(), at: c.at.slice(), up: c.up.slice(), fov: ffov };
    }
    mat4.perspective(proj, cam.fov, aspect, NEAR, FAR); mat4.lookAt(view, c.pos, c.at, c.up);
    mat4.mul(VPsky, proj, view); mat4.invert(IVPsky, VPsky);
    var sway = (reduce || paused || opts.still || fc) ? 0 : 0.4 * Math.PI / 180 * Math.sin(now / 1000 * 2 * Math.PI * 0.13);
    if (sway) mat4.mul(view, mat4.rotZ(sway), view);
    mat4.mul(VP, proj, view); mat4.invert(IVP, VP);
    var f = vec3.norm(vec3.sub(c.at, c.pos));
    camNow = { pos: c.pos, at: c.at, fwd: f, yaw: Math.atan2(f[0], f[2]), pitch: Math.asin(clamp(f[1], -1, 1)), shot: cam.shot, aspect: aspect, fov: cam.fov, free: !!fc,
      right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]] };
    return camNow;
  }
  function startShot(name, o, now) {
    if (!SHOT[name]) return false;
    cam.from = camNow ? { pos: cam.pos.slice(), at: cam.at.slice(), up: cam.up.slice(), fov: cam.fov || FOV } : null;
    cam.shot = name; cam.opts = o || {}; cam.birds = null; cam.yawOff = 0; cam.pitchOff = 0; cam.zoom = 1; cam.t0 = (o && o.instant) || reduce || !camNow ? -1e9 : now; dirty = true; return true;
  }
  function birdWorldBox(side) { var z = (side === 0 ? 1 : -1) * K.PERCH_Z; return partBox('birds', K.SIDE_KEY[side]) || { min: [-1.1, K.PERCH_Y, z - 1.5], max: [1.1, K.PERCH_Y + 3.2, z + 1.5] }; }
  function partBox(name, id) { for (var k = 0; k < PARTS.length; k++) if (PARTS[k].name === name && PARTS[k].box) { try { return PARTS[k].box(id); } catch (e) { return null; } } return null; }
  function projectPoint(p) {
    var q = mat4.point4(VP, p); if (q[3] <= 1e-4) return { x: -1e4, y: -1e4, visible: false };
    var x = (q[0] / q[3] * 0.5 + 0.5) * cssW, y = (1 - (q[1] / q[3] * 0.5 + 0.5)) * cssH;
    return { x: x, y: y, visible: x >= 0 && x <= cssW && y >= 0 && y <= cssH && q[2] / q[3] <= 1 };
  }
  function rayAt(clientX, clientY) {
    var r = glCanvas.getBoundingClientRect(), nx = (clientX - r.left) / (r.width || 1) * 2 - 1, ny = 1 - (clientY - r.top) / (r.height || 1) * 2;
    var a = mat4.point(IVP, [nx, ny, -1]), b = mat4.point(IVP, [nx, ny, 1]); return { o: a, d: vec3.norm(vec3.sub(b, a)) };
  }

  /* ---- B's own things in the picture ---- */
  var ctxOwn = null, LB = null, labels = [], nMark = 0, nUnder = 0, nCol = 0, fontOK = false, boardCv = null;
  var TMP = mat4.create();
  function glInit() {
    E = new Engine(gl, isGL2); drawables = []; pickBoxes = {}; var T = TIERS[S.tier], ctx = ctxOwn = makeCtx('scene'), s, t, D;
    own = { pieces: [[], []] };
    function mk(o, ord) { var d = ctx.drawable(o); d.ord = ord || 0; d.own = true; return d; }
    var mWash = ctx.material('wash', { base: [1, 1, 1] }), mMarks = ctx.material('marks', {}), mFlat = ctx.material('flat', {});
    own.sky = mk({ mesh: E.meshes[0], material: ctx.material('sky', { source: SH.SKY_DEFAULT }), layer: 'sky', xray: 'keep' });
    var f = buildFurniture(K, T.segs);
    own.furn = mk({ mesh: E.mesh(f.wash), material: mWash, shadow: true, outline: true, xray: 'drain' });
    boardCv = document.createElement('canvas'); boardCv.width = boardCv.height = S.tier === 0 ? 1024 : 2048; paintBoard(boardCv, K, fontOK);
    own.boardTex = E.texture(boardCv);
    own.board = mk({ mesh: E.mesh(boardTop()), material: ctx.material('board', { texture: own.boardTex }), xray: 'soft' }, 2);
    for (s = 0; s < 2; s++) for (t = 1; t <= 6; t++) {
      var spec = buildPiece(t, s, T.segs);
      own.pieces[s][t] = mk({ mesh: E.mesh(spec), material: mWash, instances: t === 1 ? 8 : 10, shadow: true, outline: true, xray: 'keep' });
      own.pieces[s][t].tris = spec.idx.length / 3;
    }
    var flatQuad = E.mesh(transform(quad(1, 1), mat4.rotX(-Math.PI / 2)));
    own.plate = mk({ mesh: flatQuad, material: mFlat, layer: 'clear', xray: 'keep' }, 0); own.plate.setMatrix(0, mat4.compose(mat4.translation(0, -0.12, 0), mat4.scaling(8, 1, 8))); own.plate.setTint(0, [0.93, 0.90, 0.80, 1]);
    own.under = mk({ mesh: flatQuad, material: mMarks, instances: 240, layer: 'clear', xray: 'keep' }, 1);
    own.marks = mk({ mesh: flatQuad, material: mMarks, instances: 500, layer: 'clear', xray: 'keep' }, 4);
    own.cols = mk({ mesh: E.mesh(paint(transform(box(0.5, 0.5, 0.5), mat4.translation(0, 0.5, 0)), function (x, y) { return [1, 1, 1, 1 - 0.8 * y]; })), material: mFlat, instances: 140, layer: 'clear', xray: 'keep' }, 5);
    own.linesMesh = E.mesh({ pos: new Float32Array(3), nrm: new Float32Array(3), uv: new Float32Array(2), col: new Uint8Array(4), aux: new Float32Array(4), idx: new Uint16Array(0), ribbon: true }, true);
    own.lines = mk({ mesh: own.linesMesh, material: ctx.material('wire', { plain: true }), layer: 'clear', xray: 'keep' }, 6);
    E.setShadow(T.shadow && !hasCut(3) ? T.shadow : 0);
    for (var k = 0; k < PARTS.length; k++) initPart(PARTS[k]);
    dirty = true;
  }
  function initPart(p) {
    var st = partState[p.name] = { ok: false, moving: false };
    try { p.init(makeCtx(p.name)); st.ok = true; } catch (e) { st.err = String(e && e.message || e); if (window.console) console.error('BBScene: part ' + p.name + ' failed in init: ' + st.err); }
  }
  /* when the page's own type arrives, the engraved letters are painted again */
  if (S.kind !== 'none' && typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { var ok = false; try { ok = document.fonts.check('16px "IM Fell English"'); } catch (e) { }
      if (ok && !fontOK) { fontOK = true; if (E && boardCv && !lost) { paintBoard(boardCv, K, true); own.boardTex.update(); } dirty = true; } });
  }

  /* ---- where every piece is, as a pure function of state ---- */
  function arcY(t, h) { return 4 * h * t * (1 - t); }
  function piecePose(state, p, flat) {
    var o = { x: 0, y: 0, z: 0, s: 1, a: 1, type: p.type, on: true }, xz, fl = state.flight, b = state.beat || {}, still = reduce || flat;
    if (p.alive) {
      xz = sqXZ(p.square); o.x = xz[0]; o.z = xz[1];
      if (fl && fl.rec && !still) {
        var r = fl.rec, t = smooth(fl.t === undefined ? b.t || 0 : fl.t), a, c;
        if (p.id === r.id) { a = sqXZ(r.from); c = sqXZ(r.to); o.x = mixn(a[0], c[0], t); o.z = mixn(a[1], c[1], t); o.y = arcY(t, r.type === 2 ? 0.9 : 0.35 + 0.08 * (r.step || 1)); }
        else if (r.castle && p.id === r.castle.rookId) { a = sqXZ(r.castle.rookFrom); c = sqXZ(r.castle.rookTo); o.x = mixn(a[0], c[0], t); o.z = mixn(a[1], c[1], t); }
        else if (p.id === r.takenId) { o.y = smooth(((fl.t || 0) - 0.6) / 0.4) * 0.55; }
      }
      if (selection >= 0 && p.square === selection && !fl) o.y += 0.28;
      if (layers.lift && p.type === 1) { o.y += 1.2 * xray; o.a = 1 - 0.75 * xray; }
    } else {
      var taker = 1 - p.side, k = state.shelf && state.shelf[taker] ? state.shelf[taker].indexOf(p.id) : -1;
      if (k < 0) { o.on = false; return o; }
      var slot = shelfSlot(K, taker, k); o.x = slot[0]; o.z = slot[2]; o.s = 0.7;
      var L = state.last;
      if (!still && L && L.takenId === p.id && b.name === 'sense' && b.dur > 0 && state.live !== false) {
        var tt = smooth(b.t || 0), from = sqXZ(L.takenAt >= 0 ? L.takenAt : L.to);
        o.x = mixn(from[0], slot[0], tt); o.z = mixn(from[1], slot[2], tt); o.y = 0.55 * (1 - tt) + arcY(tt, 0.5); o.s = mixn(1, 0.7, tt);
      }
    }
    return o;
  }
  var poses = [];
  var UPR = mat4.create();
  function placePieces(state, aux) {
    var n = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], s, t, i, sunx = env.sun.dir, dec = own.marks; nMark = 0; poses.length = 0;
    var ap = aux && aux.act && aux.act.pieces && aux.act.pieces.m ? aux.act.pieces : null, apk = ap ? clamp(ap.k || 0, 0, 1) : 0;   /* Act 2: the pieces where the topple has them */
    var pawnsOn = layers.pawns || layers.lift;
    var pcs = state.pieces || [];
    for (i = 0; i < pcs.length; i++) {
      var p = pcs[i], o = piecePose(state, p); poses[p.id] = o; if (!o.on) continue;
      var am = ap ? ap.m[p.id] : undefined; if (am === null) { o.gone = true; continue; }
      var D = own.pieces[p.side][o.type]; if (!D) continue; var k = n[p.side][o.type]++; if (k >= D.instances) continue;
      mat4.trs(TMP, o.x, o.y, o.z, p.side === 0 ? 0 : Math.PI, o.s);
      var onBoard = true;
      if (am) { if (apk > 0) { mat4.trs(UPR, o.x, o.y, o.z, p.side === 0 ? 0 : Math.PI, o.s); for (var q = 0; q < 16; q++) TMP[q] = am[q] + (UPR[q] - am[q]) * apk; } else TMP.set(am);
        /* where its middle is now: the blot follows it, and is drawn only while the piece is on or just above the board */
        var hh = HEIGHT[o.type] * 0.5, mx0 = TMP[12] + TMP[4] * hh, my0 = TMP[13] + TMP[5] * hh, mz0 = TMP[14] + TMP[6] * hh, low = Math.min(TMP[13], TMP[13] + TMP[5] * hh * 2);
        onBoard = low < 0.4 && low > -0.4 && mx0 > BOARD.x0 && mx0 < BOARD.x1 && mz0 > BOARD.z0 && mz0 < BOARD.z1; o = { x: mx0, y: Math.max(0, low), z: mz0, s: o.s, a: o.a, type: o.type, on: true, lying: TMP[5] < 0.7 }; poses[p.id] = o; }
      D.setMatrix(k, TMP);
      var hi = focusPiece === p.id ? 1.12 : 1; D.setTint(k, [hi, hi, hi, o.a]);
      if (nMark < 70 && onBoard) {   /* the contact blot, and on Lite a soft blob thrown away from the sun */
        var r = BASE_R[o.type] * o.s * (o.lying ? 1.5 : 1), fade = clamp(1 - o.y * 1.3, 0, 1) * o.a;
        putMark(dec, nMark++, 7, o.x, 0.004, o.z, r * 2.9, r * 2.9, [env.shadowTint[0] * 0.5, env.shadowTint[1] * 0.5, env.shadowTint[2] * 0.6, 0.55 * fade]);
        if (!E.shadow || hasCut(3)) { var hgt = HEIGHT[o.type] * o.s, l = Math.hypot(sunx[0], sunx[2]) || 1, off = Math.min(1.2, hgt * 0.5 * l / Math.max(0.25, sunx[1]));
          putMark(dec, nMark++, 7, o.x - sunx[0] / l * (off + o.y * 0.5), 0.005, o.z - sunx[2] / l * (off + o.y * 0.5), r * 2.4 + off * 1.6, r * 2.6, [env.shadowTint[0] * 0.6, env.shadowTint[1] * 0.6, env.shadowTint[2] * 0.7, 0.32 * o.a], Math.atan2(-sunx[2], sunx[0])); }
      }
    }
    for (s = 0; s < 2; s++) for (t = 1; t <= 6; t++) { var d = own.pieces[s][t]; d.count = n[s][t]; d.visible = n[s][t] > 0;
      d.xmode = pawnsOn && t !== 1 ? XMODE.grey : XMODE.keep; }
  }
  function putMark(D, i, shape, x, y, z, sx, sz, rgba, yaw) {
    if (i >= D.instances) return; var d = D.data, o = i * 20, c = Math.cos(yaw || 0), s = Math.sin(yaw || 0);
    d[o] = c * sx; d[o + 1] = 0; d[o + 2] = -s * sx; d[o + 3] = 0; d[o + 4] = 0; d[o + 5] = 1; d[o + 6] = 0; d[o + 7] = 0; d[o + 8] = s * sz; d[o + 9] = 0; d[o + 10] = c * sz; d[o + 11] = 0;
    d[o + 12] = x; d[o + 13] = y; d[o + 14] = z; d[o + 15] = shape; d[o + 16] = rgba[0]; d[o + 17] = rgba[1]; d[o + 18] = rgba[2]; d[o + 19] = rgba.length > 3 ? rgba[3] : 1; D.idirty = true;
  }
  function mark(shape, x, y, z, sx, sz, rgba, yaw) { putMark(own.marks, nMark++, shape, x, y, z, sx, sz, rgba, yaw); }
  function under(shape, x, z, sx, sz, rgba) { putMark(own.under, nUnder++, shape, x, -0.117, z, sx, sz, rgba); }
  function column(x, z, w, h, rgba, y0) {
    var D = own.cols; if (nCol >= D.instances || h <= 0.001) return; var d = D.data, o = nCol++ * 20; d.fill(0, o, o + 16);
    d[o] = w; d[o + 5] = h; d[o + 10] = w; d[o + 12] = x; d[o + 13] = y0 || 0.006; d[o + 14] = z; d[o + 15] = 1; d[o + 16] = rgba[0]; d[o + 17] = rgba[1]; d[o + 18] = rgba[2]; d[o + 19] = rgba[3]; D.idirty = true;
  }
  /* ---- lines: arcs, trails, arrows. One dynamic ribbon mesh, widths in CSS pixels ---- */
  function lbBegin() { LB = { B: new Builder(), col: [], n: 0 }; }
  function lbLine(pts, px, rgba, dash) {
    var B = LB.B, n = pts.length, len = 0, base = B.pos.length / 3; if (n < 2) return;
    for (var i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = vec3.norm(vec3.sub(b, a)); if (i > 0) len += vec3.dist(pts[i], pts[i - 1]);
      var w = pts[i].length > 3 ? pts[i][3] : 1, al = pts[i].length > 4 ? pts[i][4] : 1;
      for (var s = -1; s <= 1; s += 2) { B.v(pts[i][0], pts[i][1], pts[i][2], t[0], t[1], t[2], dash || 0, 0, s, len, 0, px * w / 2); LB.col.push(rgba[0] * 255, rgba[1] * 255, rgba[2] * 255, (rgba.length > 3 ? rgba[3] : 1) * al * 255); }
      if (i > 0) { var k = base + i * 2; B.tri(k - 2, k - 1, k); B.tri(k - 1, k + 1, k); }
    }
    LB.n++;
  }
  function arcPts(a, b, apex, n) { var p = []; n = n || 14; for (var i = 0; i <= n; i++) { var t = i / n; p.push([mixn(a[0], b[0], t), mixn(a[1], b[1], t) + arcY(t, apex), mixn(a[2], b[2], t)]); } return p; }
  function lbArrow(pts, px, rgba, dash) {
    var n = pts.length, tip = pts[n - 1], prev = pts[n - 2], d = vec3.norm(vec3.sub(tip, prev)), hl = Math.min(0.34, vec3.dist(pts[0], tip) * 0.3), back = vec3.sub(tip, vec3.scale(d, hl));
    var body = pts.slice(0, n - 1); body.push(back); lbLine(body, px, rgba, dash);
    lbLine([[back[0], back[1], back[2], 3.4], [tip[0], tip[1], tip[2], 0.05]], px, rgba, 0);
  }
  function lbEnd() {
    var sp = LB.B.spec(); sp.col = new Uint8Array(LB.col); if (!sp.pos.length) { own.lines.visible = false; return; }
    E.remesh(own.linesMesh, sp); own.lines.visible = true;
  }
  function sq3(s, y) { var q = sqXZ(s); return [q[0], y || 0, q[1]]; }
  function rgbA(c, a) { c = hex(c); return [c[0], c[1], c[2], a === undefined ? 1 : a]; }
  function sideCol(s, a) { return rgbA(s === 0 ? COL.robin : COL.tit, a); }
  function label(p, text, col, size) { labels.push({ p: p, text: String(text), col: col || COL.ink, size: size || 12 }); }
  function num2(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function birdPoint(side) {
    var b = partBox('birds', K.SIDE_KEY[side]);
    if (b) return [(b.min[0] + b.max[0]) / 2, b.max[1] - (b.max[1] - b.min[1]) * 0.22, side === 0 ? b.min[2] + 0.4 : b.max[2] - 0.4];
    return [0, K.PERCH_Y + 2.6, side === 0 ? K.PERCH_Z - 0.7 : -K.PERCH_Z + 0.7];
  }

  /* ---- the X-ray layers in 3D, and the marks that are always drawn ---- */
  function buildLayers(state, aux, now) {
    nUnder = 0; nCol = 0; labels.length = 0; lbBegin();
    var b = state.beat || {}, th = state.think, gs = state.guess, F = state.fields, Ly = state.layers || {}, i, k, q, p, mover = state.toMove || 0;
    var asking = b.name === 'ask', pawnsOn = layers.pawns || layers.lift, T = TIERS[S.tier];
    if (th && th.side !== undefined) mover = th.side;
    /* always: check, cursor, selection, seeds */
    if (state.check >= 0 && state.check !== undefined && state.check !== null) { q = sqXZ(state.check); mark(9, q[0], 0.012, q[1], 0.98, 0.98, rgbA(COL.rust, 0.95)); }
    if (selection >= 0) {
      q = sqXZ(selection); mark(6, q[0], 0.011, q[1], 0.98, 0.98, rgbA(COL.leaf, 0.95));
      for (i = 0; i < targets.length; i++) { q = sqXZ(targets[i].to); if (targets[i].capture) mark(2, q[0], 0.013, q[1], 0.92, 0.92, rgbA(COL.viridian, 0.85)); else mark(1, q[0], 0.013, q[1], 0.3, 0.3, rgbA(COL.viridian, 0.8)); }
    }
    if (cursor >= 0) { q = sqXZ(cursor); mark(6, q[0], 0.014, q[1], 1.0, 1.0, rgbA(COL.viridian, 1)); }
    var seeds = aux && aux.guessSeeds;
    if (seeds) for (i = 0; i < seeds.length; i++) { q = sqXZ(seeds[i].to); mark(1, q[0], 0.015, q[1], 0.26, 0.2, rgbA('#b08a3c', 0.95), 0.5);
      lbLine([sq3(seeds[i].from, 0.02), sq3(seeds[i].to, 0.02)], 1.2, rgbA(COL.soft, 0.7), 0); label([q[0] + 0.22, 0.05, q[1] - 0.2], seeds[i].n, COL.ink, 13); }

    /* think: ghost lines above the board. Nothing here touches the board. */
    if (layers.think && th && !th.human && !asking && th.log) {
      var log = th.log, rev = Math.min(th.reveal === undefined ? log.length : th.reveal, log.length), first = Math.max(0, rev - T.lines), deep = 0, lastBest = -1;
      for (i = 0; i < rev; i++) { if (log[i].depth > deep) deep = log[i].depth; if (log[i].kind === 'best') lastBest = i; }
      var committing = (b.name === 'commit' || b.name === 'move') && th.chosen, fadeAll = committing ? (b.name === 'commit' ? 1 - 0.85 * smooth(b.t || 0) : 0.15) : 1;
      for (i = first; i < rev; i++) {
        var en = log[i]; if (!en.pv || !en.pv.length) continue;
        var age = rev - 1 - i, al = (en.depth < deep ? 0.3 : 1) * fadeAll, isBest = i === lastBest, dropped = en.kind === 'dropped';
        if (dropped) al *= Math.max(0.15, 1 - age * 0.3); else if (!isBest) al *= 0.55;
        for (k = 0; k < en.pv.length && k < 6; k++) {
          var st = en.pv[k], h0 = 0.5 + 0.14 * k, A0 = sq3(st.from, h0), B0 = sq3(st.to, h0 + 0.14), dist = Math.max(Math.abs(A0[0] - B0[0]), Math.abs(A0[2] - B0[2]));
          var colr = dropped ? rgbA(COL.drop, al * (k ? 0.6 : 1)) : sideCol(st.side === undefined ? (mover + k) % 2 : st.side, al * (k ? 0.5 : 0.95));
          lbArrow(arcPts(A0, B0, 0.22 + 0.07 * dist, 12), (k === 0 ? (isBest ? 4.2 : 2.2) : 1.4), colr, 0);
        }
        if (dropped && en.refutation) { var rf = en.refutation; lbArrow(arcPts(sq3(rf.from, 0.9), sq3(rf.to, 0.62), 0.25, 8), 2, sideCol(1 - mover, Math.max(0.15, al)), 0); }
      }
      if (committing) { var ch = th.chosen; lbArrow(arcPts(sq3(ch.from, 0.5), sq3(ch.to, 0.64), 0.4, 14), 4.6, sideCol(mover, 1), 0); }
    }
    /* trails: travel against net change */
    if (layers.trails && state.pieces) {
      for (i = 0; i < state.pieces.length; i++) {
        p = state.pieces[i]; if (!p.alive || (focusPiece >= 0 && focusPiece !== p.id)) continue; if (!p.path || p.path.length < 2) continue;
        var pts = [], np = p.path.length, lift = p.type === 1 ? 0.02 : 0.03;
        for (k = 0; k < np; k++) { q = sq3(p.path[k], lift); var wob = p.type === 1 ? 0 : (hash32(p.id * 131 + k) - 0.5) * 0.16; pts.push([q[0] + wob, q[1], q[2] + (hash32(p.id * 17 + k * 7) - 0.5) * (p.type === 1 ? 0 : 0.16), 1, 0.25 + 0.75 * (k / (np - 1))]); }
        lbLine(pts, focusPiece === p.id ? 2.6 : 1.7, rgbA(SET.ink, 0.8), 0);
        lbLine([sq3(p.origin, lift + 0.012), sq3(p.square, lift + 0.012)], focusPiece === p.id ? 3 : 2, rgbA(COL.leaf, 0.95), 0);
        if (p.travel > 0 && focusPiece === p.id) { var po = poses[p.id] || { x: 0, z: 0 }; label([po.x + 0.3, HEIGHT[p.type] * 0.55, po.z], p.travel + ' · ' + p.net, COL.ink, focusPiece === p.id ? 14 : 11); }
      }
    }
    /* pawns: the held under-layer, an engraved plate beneath the glass */
    if (pawnsOn && state.pieces) {
      for (i = 0; i < state.pieces.length; i++) { p = state.pieces[i]; if (!p.alive || p.type !== 1) continue; q = sqXZ(p.square);
        under(5, q[0], q[1], 0.62, 0.62, rgbA(p.side === 0 ? SET.flame.body : SET.blue.body, 0.95)); }
      if (F && F.closed) for (i = 0; i < 64; i++) { var c0 = F.closed[0][i], c1 = F.closed[1][i]; if (!c0 && !c1) continue; q = sqXZ(i);
        if (c0 && c1) { under(3, q[0], q[1], 0.94, 0.94, rgbA(SET.flame.body, 0.8)); under(4, q[0], q[1], 0.94, 0.94, rgbA(SET.blue.body, 0.8)); }
        else under(c0 ? 3 : 4, q[0], q[1], 0.94, 0.94, rgbA(c0 ? SET.flame.body : SET.blue.body, 0.8)); }
      mark(0, K.SHELF_X - 0.27, 0.007, 0, 1.5, 8.5, rgbA(COL.leaf, 0.10 * xray));   /* the shelf of taken pieces is lit */
      if (layers.lift && F && F.reach && F.reachLifted) for (i = 0; i < 64; i++) { var gain = F.reachLifted[i] - F.reach[i]; if (gain > 0) { q = sqXZ(i); column(q[0], q[1], 0.5, gain * 0.28 * xray, rgbA(COL.viridian, 0.75)); } }
    }
    /* guess: the watcher's guess, and the gap */
    if (layers.guess && gs && gs.top) {
      var wc = gs.side, res = gs.result, sense = b.name === 'sense' || b.name === 'settle', fall = sense && res ? (res.rank <= 3 ? 1 : 1 - smooth((b.t || 0) * (b.name === 'settle' ? 4 : 1.2))) : 1;
      for (i = 0; i < Math.min(3, gs.top.length); i++) { var g = gs.top[i], hit = sense && res && res.uci === g.uci, a0 = (0.9 - i * 0.2) * (hit ? 0.6 + 0.4 * Math.abs(Math.sin((b.ms || 0) / 110)) : fall);
        if (a0 <= 0.02) continue; var drop = sense && res && res.rank > 3 ? -0.0 : 0;
        lbArrow(arcPts(sq3(g.from, 0.03 + drop), sq3(g.to, 0.03 + drop), 0.02, 6), hit ? 3.6 : 2.4, sideCol(wc, a0), hit ? 0 : 0.16);
        q = sqXZ(g.to); label([q[0] - 0.24, 0.08, q[1] + 0.26], num2(g.p), wc === 0 ? COL.robin : COL.tit, 12); }
      if (sense && state.last) { lbArrow(arcPts(sq3(state.last.from, 0.035), sq3(state.last.to, 0.035), 0.02, 6), 3.4, sideCol(1 - wc, 0.95), 0); }
      if (res && sense) { column(3.72, wc === 0 ? 4.2 : -4.2, 0.16, Math.min(1, res.bits / 8), sideCol(wc, 0.85)); mark(0, 3.72, 0.008, wc === 0 ? 4.2 : -4.2, 0.26, 0.26, rgbA(COL.ink, 0.5)); }
    }
    /* land: likely landing squares */
    if (layers.land && F && F.landing && !asking) {
      for (i = 0; i < 64; i++) { var lp = F.landing[i]; q = sqXZ(i);
        if (lp > 0.004) { column(q[0], q[1], 0.6, lp * 2.5, sideCol(mover, 0.5 + 0.4 * Math.min(1, lp * 3))); mark(7, q[0], 0.012, q[1], 1.2, 1.2, sideCol(mover, Math.min(0.7, lp * 2.2))); }
        if (F.closed && F.closed[1 - mover][i]) mark(mover === 0 ? 4 : 3, q[0], 0.009, q[1], 0.94, 0.94, sideCol(1 - mover, 0.6)); }
    }
    /* clock: the counter as a ruler. The bead always stands at the count. */
    var count = Ly.counter || 0, bz = 4 - count * 0.08;
    mark(1, K.RULER_X, 0.016, bz, layers.clock ? 0.26 : 0.2, layers.clock ? 0.26 : 0.2, rgbA(SET.gold, 1)); mark(9, K.RULER_X, 0.017, bz, layers.clock ? 0.27 : 0.21, layers.clock ? 0.27 : 0.21, rgbA(SET.ink, 0.9));
    if (layers.clock || layers.crr) {
      var crr = layers.crr;
      mark(0, K.RULER_X, 0.008, (4 + bz) / 2, 0.1, Math.max(0.001, 4 - bz), rgbA(crr ? COL.viridian : COL.leaf, 0.75));
      var hist = state.history || [], span = Math.max(100, Math.ceil((state.head || 1) / 100) * 100), view = state.view === undefined ? hist.length : state.view;
      for (i = 0; i < hist.length && i < view; i++) if (hist[i].resetsCounter) mark(0, 4.345, 0.009, 4 - 8 * (hist[i].ply / span), 0.07, 0.035, rgbA(crr ? COL.rust : COL.cut, 1));
      for (i = 0; i < Math.min(3, Ly.repeats || 0); i++) mark(9, 4.2 - 0.0, 0.01, 4.22 + 0.0, 0.14 + i * 0.1, 0.14 + i * 0.1, rgbA(COL.ink, 0.9));
      if (state.last && state.last.resetsCounter && b.name === 'sense') mark(8, K.RULER_X, 0.02, 4, 1.1, 1.1, rgbA(COL.leaf, 0.9 * (1 - (b.t || 0))));
    }
    /* arrows: act and news. Never both at once; they pass through the board and nowhere else. */
    if (layers.arrows) {
      if ((b.name === 'commit' || b.name === 'move') && th && th.chosen && !th.human) {
        var bp = birdPoint(th.side), f3 = sq3(th.chosen.from, 0.5), t3 = sq3(th.chosen.to, 0.12);
        lbLine(arcPts(bp, f3, 0.15, 10), 3, sideCol(th.side, 0.95), 0); lbArrow(arcPts(f3, t3, 0.3, 10), 3, sideCol(th.side, 0.95), 0);
      } else if (b.name === 'sense' && state.last && gs) { lbArrow(arcPts(sq3(state.last.to, 0.1), birdPoint(gs.side), 0.2, 12), 2.6, sideCol(gs.side, 0.95), 0.22); }
    }
    /* promotion: a gold sunburst for the sense beat */
    if (state.last && state.last.promo && b.name === 'sense' && b.dur > 0) { q = sqXZ(state.last.to); mark(8, q[0], 0.02, q[1], 2.6, 2.6, rgbA(COL.leaf, 0.95 * (1 - 0.6 * (b.t || 0)))); }
  }

  /* ---- size ---- */
  function resize() {
    cssW = Math.max(1, glCanvas.clientWidth || glCanvas.width || 1); cssH = Math.max(1, glCanvas.clientHeight || glCanvas.height || 1);
    var T = TIERS[S.tier], d = Math.min(window.devicePixelRatio || 1, S.kind === '2d' ? 1.5 : T.dpr) * (S.kind === '2d' ? 1 : Math.sqrt(T.px) * Math.sqrt(quality));
    var w = Math.round(cssW * d), h = Math.round(cssH * d), cap = T.cap;
    if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    w = Math.max(2, w); h = Math.max(2, h);
    if (glCanvas.width !== w || glCanvas.height !== h) { glCanvas.width = w; glCanvas.height = h; }
    W = w; H = h; dpr = w / cssW;
    if (overlayCanvas) { var od = Math.min(window.devicePixelRatio || 1, 2), ow = Math.round(cssW * od), oh = Math.round(cssH * od);
      if (overlayCanvas.width !== ow || overlayCanvas.height !== oh) { overlayCanvas.width = ow; overlayCanvas.height = oh; } }
    dirty = true;
  }

  /* ---- the passes ---- */
  var shadowSig = '';
  function setState(mat, layer, variant) {
    if (variant) { gl.disable(gl.BLEND); gl.depthMask(true); return; }
    if (mat.blend === 'alpha') { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else if (mat.blend === 'add') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    else gl.disable(gl.BLEND);
    gl.depthMask(layer === 'solid' && mat.blend !== 'add');
    if (mat.twoSided) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
  }
  function drawSet(list, G, variant, layer) {
    for (var i = 0; i < list.length; i++) { var D = list[i]; if (!D.visible || D.count <= 0 || !D.mesh || !D.material) continue;
      var P = E.progFor(D.material.kind, D.material, variant, D.joints > 0); if (!P) continue;
      if (!variant) setState(D.material, layer); E.draw(D, P, G, variant); }
  }
  var noShadow = false, actNow = null;
  function render(now, state, target, tw, th2) {
    var T = TIERS[S.tier], w = target ? tw : W, h = target ? th2 : H, i, D, lists = { sky: [], solid: [], clear: [], front: [] }, partSky = false;
    E.calls = 0; E.tris = 0; stats.passes = 0;
    for (i = 0; i < drawables.length; i++) { D = drawables[i]; if (!D.visible) continue; if (D.layer === 'sky' && !D.own) partSky = true; (lists[D.layer] || lists.solid).push(D); }
    if (partSky) lists.sky = lists.sky.filter(function (d) { return !d.own; });
    lists.clear.sort(function (a, b) { return (a.ord === undefined ? 100 : a.ord) - (b.ord === undefined ? 100 : b.ord); });
    var sun = env.sun.dir, shOn = !!E.shadow && !hasCut(3) && !noShadow, tsec = (reduce || opts.still) ? 0 : (now / 1000) % 3600;
    /* the shadow map, fitted to the board box and the two perches; drawn again only when something has moved */
    if (shOn) {
      var c = [-0.8, 2.6, 0], up = Math.abs(sun[1]) > 0.97 ? [1, 0, 0] : [0, 1, 0], LV = mat4.lookAt(mat4.create(), vec3.add(c, vec3.scale(sun, 40)), c, up);
      var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], bx = [-6.6, -0.5, -8.6, 5.0, 5.8, 8.6];
      for (i = 0; i < 8; i++) { var q = mat4.point(LV, [bx[(i & 1) * 3], bx[1 + ((i >> 1) & 1) * 3], bx[2 + ((i >> 2) & 1) * 3]]); for (var k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); } }
      mat4.mul(SVP, mat4.ortho(mat4.create(), mn[0], mx[0], mn[1], mx[1], -mx[2] - 1, -mn[2] + 1), LV);
      var sig = (state ? state.rev : 0) + '|' + sun[0].toFixed(2) + sun[1].toFixed(2) + sun[2].toFixed(2) + '|' + selection + '|' + S.tier + '|' + xray.toFixed(2);
      if (sig !== shadowSig || last.partsMoving || target) {
        shadowSig = sig;
        gl.bindFramebuffer(gl.FRAMEBUFFER, E.shadow.fbo); gl.viewport(0, 0, E.shadow.size, E.shadow.size); gl.colorMask(false, false, false, false);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
        drawSet(lists.solid.filter(function (d) { return d.shadow; }), { frame: ++frameId, tag: 'sh', u: { uVP: SVP, uSVP: SVP, uRes: [E.shadow.size, E.shadow.size] } }, 'depth');
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); stats.passes++; stats.shadowCalls = E.calls;
      }
    }
    stats.submitted = E.tris; E.calls = 0; E.tris = 0;
    var G = { frame: ++frameId, tag: 'main', u: {
      uVP: VP, uSVP: SVP, uRes: [w, h], uCam: camNow.pos, uCamR: camNow.right, uCamU: camNow.up, uSun: sun, uKey: env.key, uFill: env.fill, uShTint: env.shadowTint,
      uZen: env.zenith, uHor: env.horizon, uTime: tsec, uXray: xray, uGran: T.gran && !hasCut(2) ? 1 : 0, uRim: T.hull && !hasCut(10) ? 0 : 1, uDpr: w / cssW * (target ? 1 : 1),
      uShOn: shOn ? 1 : 0, uShPx: shOn ? 1 / E.shadow.size : 0, uNight: env.night || 0, uPxPerUnit: proj[5] * h / 2, uHullPx: 1.25 * (w / cssW), uInk: hex(SET.ink).slice(0, 3),
      uIVP: IVPsky, uCloudLit: env.cloudLit, uCloudShade: env.cloudShade, uSunDisc: env.sun.disc || 0, uWind: env.wind || 0, uPhase: env.phase || 0, uCamYaw: camNow.yaw, uCamPitch: camNow.pitch, uPaper: 0 } };
    G.u.uShMap = shOn ? E.shadow : { isTexture: true, unit: 7, tex: null };
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null); gl.viewport(0, 0, w, h);
    gl.clearColor(1, 0.992, 0.972, 1); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    drawSet(lists.sky, G, null, 'sky'); stats.skyCalls = E.calls;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    drawSet(lists.solid, G, null, 'solid'); var solidTris = E.tris, hullTris = 0;
    if (T.hull && !hasCut(10)) {   /* the ink contour: each outlined thing drawn again inside out, a hair larger */
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.disable(gl.BLEND); gl.depthMask(true);
      drawSet(lists.solid.filter(function (d) { return d.outline; }), G, 'hull'); gl.cullFace(gl.BACK); hullTris = E.tris - solidTris;
    }
    stats.by = {};
    for (i = 0; i < drawables.length; i++) { D = drawables[i]; if (D.visible && D.count > 0) stats.by[D.part] = (stats.by[D.part] || 0) + 1 + (T.hull && !hasCut(10) && D.outline && D.layer === 'solid' ? 1 : 0); }
    drawSet(lists.clear, G, null, 'clear');
    gl.disable(gl.DEPTH_TEST); drawSet(lists.front, G, null, 'front');
    gl.depthMask(true); gl.disable(gl.BLEND); stats.passes += 2;
    stats.calls = E.calls; stats.tris = Math.round(E.tris - hullTris); stats.submitted = Math.round(stats.submitted + E.tris);
  }
  function drawLabels() {
    if (!ov) return; var k = overlayCanvas.width / cssW; ov.setTransform(1, 0, 0, 1, 0, 0); ov.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    if (!labels.length) return; ov.setTransform(k, 0, 0, k, 0, 0); ov.textAlign = 'center'; ov.textBaseline = 'middle'; ov.lineJoin = 'round';
    for (var i = 0; i < labels.length; i++) { var L = labels[i], q = L.px ? { x: L.p[0], y: L.p[1], visible: true } : projectPoint(L.p); if (!q.visible) continue;
      ov.font = (L.size || 12) + 'px ' + (fontOK ? '"IM Fell English", ' : '') + 'Georgia, serif'; ov.lineWidth = 3; ov.strokeStyle = 'rgba(255,253,248,0.9)'; ov.strokeText(L.text, q.x, q.y);
      ov.fillStyle = typeof L.col === 'string' ? L.col : COL.ink; ov.fillText(L.text, q.x, q.y); }
  }

  /* ---- the frame ---- */
  function auxSig(a) { if (!a) return ''; var b = a.brk || {}, s = a.guessSeeds, n = 0; if (s) for (var i = 0; i < s.length; i++) n += s[i].n * (i + 3) + s[i].to;
    return [b.stage, b.dialogue, b.line, b.cue ? b.cue.n + b.cue.name : '', b.t > 0 && b.stage !== 'off' && b.stage !== undefined ? Math.round(b.t / 16) : '', a.say ? a.say.t0 : '', a.poster, s ? s.length + ':' + n : '', a.act ? a.act.mode + (a.act.noShadow ? 'n' : '') : ''].join('|'); }
  function makeFrame(state, aux, now, jumped) {
    return { state: state, aux: aux || {}, now: now, dt: jumped || last.now === 0 ? 0 : Math.min(250, now - last.now), env: env,
      camera: { pos: camNow.pos, yaw: camNow.yaw, pitch: camNow.pitch, shot: cam.shot, aspect: camNow.aspect, fov: camNow.fov }, cursor: cursor, selection: selection,
      tier: S.tier, reduce: reduce, paused: paused, jumped: jumped, xray: xray,
      lod: cssH / 2 / Math.tan((cam.fov || FOV) / 2) / Math.max(1, vec3.len(camNow.pos)), quality: quality, cuts: cutsNow() };
  }
  function anyLayer() { for (var i = 0; i < K.LAYERS.length; i++) if (layers[K.LAYERS[i]]) return true; return layers.lift || layers.crr; }
  function draw(state, now, aux) {
    var res = { animating: false, drew: false, introDone: true };
    if (S.kind === 'none' || !state) return res;
    if (last.start === null) last.start = now;
    if (S.kind === '2d') return drawFlat(state, now, aux);
    if (lost || !E) return res;
    if ((glCanvas.clientWidth || cssW) !== cssW || (glCanvas.clientHeight || cssH) !== cssH) resize();
    var jumped = last.view >= 0 && (Math.abs(state.view - last.view) > 1 || Math.abs(state.head - last.head) > 1 || state.seed !== last.seed);
    /* the X-ray eases in and out over 600 ms; a cut under reduced motion */
    var want = anyLayer() ? 1 : 0; if (want !== xrayTarget) { xrayTarget = want; xrayFrom = xray; xrayT0 = now; }
    var xr = reduce ? 1 : clamp((now - xrayT0) / 600, 0, 1); xray = mixn(xrayFrom, xrayTarget, xr); var fading = xr < 1 && xray !== xrayTarget; if (!fading) xray = xrayTarget;
    var act = aux && aux.act ? aux.act : null; actNow = act; noShadow = !!(act && act.noShadow);
    var sig = auxSig(aux), changed = dirty || state.rev !== last.rev || sig !== last.auxSig || fading || xray !== last.xray || cam.pending || jumped || !!(act && act.moving) || (free.on && !(act && act.camera));
    var idle = !paused && !reduce && !opts.still;
    if (!changed && !cam.easing && !last.partsMoving && !(idle && now - last.drawAt >= 50) && !(now - cam.t0 < 850)) { res.animating = idle; res.introDone = env.intro ? !!env.intro.done : true; return res; }
    cameraAt(now, state, aux);
    /* the world sets the light first: each part that has an env is handed the one before it, and the last one stands */
    var e2 = null, k, p;
    for (k = 0; k < PARTS.length; k++) { p = PARTS[k]; if (p.env && partState[p.name] && partState[p.name].ok) { try { var er = p.env(state, now, aux || {}, e2); if (er) e2 = er; } catch (err) { if (!partState[p.name].envWarned) { partState[p.name].envWarned = true; if (window.console) console.error('BBScene: part ' + p.name + ' failed in env: ' + (err && err.message)); } } } }
    var de = defaultEnv(K, now); if (e2) { for (var key in de) if (e2[key] === undefined) e2[key] = de[key]; if (!e2.spots) e2.spots = de.spots; if (!e2.intro) e2.intro = de.intro; env = e2; } else env = de;
    if (opts.intro === false || reduce) env.intro = { t: env.intro.t, done: true };
    var frame = makeFrame(state, aux, now, jumped), moving = false;
    for (k = 0; k < PARTS.length; k++) { p = PARTS[k]; var ps = partState[p.name]; if (!ps || !ps.ok) continue;
      try { ps.moving = !!p.update(frame); } catch (err2) { ps.moving = false; if (!ps.warned) { ps.warned = true; if (window.console) console.error('BBScene: part ' + p.name + ' failed in update: ' + (err2 && err2.message)); } }
      moving = moving || ps.moving; }
    /* B's own things */
    var intro = env.intro && !env.intro.done ? smooth((env.intro.t - 2000) / 1000) : 1, glass = (layers.pawns || layers.lift) ? mixn(1, 0.55, xray) : 1;
    placePieces(state, aux); buildLayers(state, aux, now); lbEnd();
    own.marks.count = nMark; own.marks.visible = nMark > 0; own.under.count = nUnder; own.under.visible = nUnder > 0 && glass < 1; own.cols.count = nCol; own.cols.visible = nCol > 0;
    own.plate.visible = glass < 1; own.board.layer = glass < 1 ? 'clear' : 'solid'; own.board.setUniform('uGlass', glass);
    var od = [own.furn, own.board, own.marks]; for (k = 0; k < od.length; k++) od[k].fade = intro;
    for (k = 0; k < 2; k++) for (var t = 1; t <= 6; t++) own.pieces[k][t].fade = intro;
    render(now, state, null);
    drawLabels();
    frames++; res.drew = true; dirty = false;
    last.rev = state.rev; last.xray = xray; last.view = state.view; last.head = state.head; last.seed = state.seed; last.auxSig = sig; last.drawAt = now; last.partsMoving = moving; last.frame = frame;
    govern(now); last.now = now;
    res.animating = idle || moving || cam.easing || fading || !!cam.pending || !!(act && act.moving); res.introDone = !!env.intro.done;
    return res;
  }

  /* ---- tiers: a trial that draws the real scene, and a governor that cuts when frames are slow ---- */
  function pixelsFor(t) { var T = TIERS[t], d = Math.min(window.devicePixelRatio || 1, T.dpr); return Math.min(T.cap, cssW * cssH * d * d * T.px); }
  function trial(state) {
    if (!E || lost) return null;
    try {
      var tg = E.target(512, 512), n = 0, t0 = performance.now(), px = new Uint8Array(4), keepW = cssW, keepH = cssH;
      cameraAt(0, null);
      while (n < 5 && performance.now() - t0 < 220) { placePieces(state); buildLayers(state, null, 0); lbEnd(); render(0, state, tg, 512, 512); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n++; }
      var ms = (performance.now() - t0) / Math.max(1, n); tg.free(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); cssW = keepW; cssH = keepH; shadowSig = ''; dirty = true; return ms;
    } catch (e) { return null; }
  }
  function setTier(t, byHand) {
    t = clamp(t | 0, 0, maxTier); if (byHand) chosen = true;
    if (t === S.tier && E) return; S.tier = t; quality = 1; gov.extra = 0;
    if (S.kind === 'webgl2' || S.kind === 'webgl1') { glInit(); resize(); }
  }
  function govern(now) {
    var dt = now - gov.lastT; gov.lastT = now; if (chosen || paused || dt <= 0 || dt > 250 || frames < 120) return;
    gov.n++; if (dt > 26) gov.slow++; if (dt < 18.5) gov.fast++; gov.min = Math.min(gov.min, dt / 1000); gov.max = Math.max(gov.max, dt / 1000);
    if (gov.n < 120) return;
    var capped = gov.min > 0.030 && gov.max < 0.045;
    if (gov.slow > 55 && !capped) {
      if (gov.extra < 6 && S.tier > 0) gov.extra += 2; else if (quality > 0.56) { quality = Math.max(0.55, quality * 0.84); resize(); } else if (S.tier > 0) setTier(S.tier - 1);
      gov.spells = 0; if (E) E.setShadow(TIERS[S.tier].shadow && !hasCut(3) ? TIERS[S.tier].shadow : 0); dirty = true;
    } else if (gov.fast > 85) {
      if (quality < 1) { quality = Math.min(1, quality * 1.08); resize(); } else if (gov.extra > 0) { gov.extra--; E.setShadow(TIERS[S.tier].shadow && !hasCut(3) ? TIERS[S.tier].shadow : 0); }
      else if (++gov.spells >= 3 && !gov.stepped && S.tier < maxTier) { gov.stepped = true; setTier(S.tier + 1); }
    }
    gov.n = gov.slow = gov.fast = 0; gov.min = 1; gov.max = 0;
  }

  /* ===================================================== the flat board (no WebGL) ===================================================== */
  var flat = { s: 30, cx: 0, cy: 0, wide: false, sig: '' };
  function flatMap(x, z) { return flat.wide ? [flat.cx - z * flat.s, flat.cy + (x + 0.85) * flat.s] : [flat.cx + (x + 0.85) * flat.s, flat.cy + z * flat.s]; }
  function flatUnmap(px, py) { return flat.wide ? [(py - flat.cy) / flat.s - 0.85, (flat.cx - px) / flat.s] : [(px - flat.cx) / flat.s - 0.85, (py - flat.cy) / flat.s]; }
  function flatLayout() {
    flat.wide = cssW > cssH * 1.15; var a = flat.wide ? 14.9 : 10.9, b = flat.wide ? 10.9 : 14.9;
    flat.s = Math.min(cssW / a, cssH / b); flat.cx = cssW / 2; flat.cy = cssH / 2;
  }
  /* a piece as a flat silhouette cut from the same profiles: the lathe profile mirrored, the knight's outline as it is */
  function flatPiece(c, type, side, px, py, k, alpha, grey) {
    var L = side === 0 ? SET.flame : SET.blue, i, prof = PROFILE[['', 'pawn', 'knight', 'bishop', '', 'queen', 'king'][type]];
    function P(x, y) { return [px + x * k, py - y * k]; }
    function poly(pts, fill, stroke) { c.beginPath(); for (var j = 0; j < pts.length; j++) { var q = P(pts[j][0], pts[j][1]); if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); } if (stroke !== false) { c.strokeStyle = grey ? '#7d8589' : SET.ink; c.lineWidth = 1; c.stroke(); } }
    function circ(x, y, r, fill, stroke) { var q = P(x, y); c.beginPath(); c.arc(q[0], q[1], r * k, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke !== false) { c.strokeStyle = grey ? '#7d8589' : SET.ink; c.lineWidth = 1; c.stroke(); } }
    function seg(a, b, col, w) { var p0 = P(a[0], a[1]), p1 = P(b[0], b[1]); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.strokeStyle = col; c.lineWidth = w || 1; c.stroke(); }
    var body = grey ? '#b9c0c2' : L.body, light = grey ? '#d5dadb' : (side === 0 ? L.mid : L.light), gold = grey ? '#9aa3a6' : SET.gold, head = grey ? '#d5dadb' : L.head, soot = grey ? '#7d8589' : L.soot;
    c.save(); c.globalAlpha = alpha; c.lineJoin = 'round';
    var gr = c.createLinearGradient(0, py, 0, py - HEIGHT[type] * k); gr.addColorStop(0, grey ? '#9aa3a6' : L.deep); gr.addColorStop(0.2, body); gr.addColorStop(1, light);
    function lathePoly(pr) { var pts = []; for (i = 0; i < pr.length; i++) pts.push([pr[i][0], pr[i][1]]); for (i = pr.length - 1; i >= 0; i--) pts.push([-pr[i][0], pr[i][1]]); poly(pts, gr); }
    if (type === 4) {
      poly([[-0.34, 0], [0.34, 0], [0.34, 0.08], [0.30, 0.08], [0.26, 0.84], [0.29, 0.84], [0.29, 0.90], [0.31, 0.96], [0.2, 0.9], [-0.2, 0.9], [-0.31, 0.96], [-0.29, 0.90], [-0.29, 0.84], [-0.26, 0.84], [-0.30, 0.08], [-0.34, 0.08]], gr);
      var ar = archOutline(0.21, 0.43).map(function (q) { return [q[0], q[1] + 0.17]; }); poly(ar, side === 0 && !grey ? '#f6a13a' : light);
      if (side === 1) circ(0, 0.745, 0.035, gold);
    } else {
      lathePoly(prof);
      if (type === 6) { circ(0, 1.29, 0.27, grey ? '#d5dadb' : (side === 0 ? '#f6d489' : L.yellow));
        if (side === 0) { seg([-0.17, 1.05], [0.17, 1.53], gold, Math.max(1.5, k * 0.05)); seg([0.10, 1.56], [0.24, 1.50], gold, Math.max(2.5, k * 0.09)); }
        else { seg([0, 1.24], [-0.17, 0.88], gold, Math.max(1.5, k * 0.045)); seg([0, 1.24], [0.17, 0.88], gold, Math.max(1.5, k * 0.045)); } }
      else if (type === 5) { poly([[0.08, 1.12], [0.34, 1.36], [0.36, 1.02], [0.22, 0.98]], light); poly([[-0.08, 1.12], [-0.34, 1.36], [-0.36, 1.02], [-0.22, 0.98]], light); circ(0, 1.28, 0.12, head);
        if (side === 0) { var q0 = P(0, 1.56); c.beginPath(); c.arc(q0[0], q0[1], 0.14 * k, 0.1, Math.PI - 0.1); c.strokeStyle = gold; c.lineWidth = Math.max(2, k * 0.07); c.stroke(); }
        else for (i = 0; i < 7; i++) circ(-0.18 + i * 0.06, 1.46 + (i % 2) * 0.04, 0.028, gold, false); }
      else if (type === 3) { var hp = PROFILE.bishopHead, pts = []; for (i = 0; i < hp.length; i++) pts.push([hp[i][0], hp[i][1]]); for (i = hp.length - 1; i >= 0; i--) pts.push([-hp[i][0], hp[i][1]]);
        if (side === 1) { poly([[0.15, 0.80], [0.25, 0.94], [0.24, 1.10], [0.0, 1.36], [0.155, 1.08]], grey ? '#d5dadb' : L.yellow); poly([[-0.15, 0.80], [-0.25, 0.94], [-0.24, 1.10], [0.0, 1.36], [-0.155, 1.08]], grey ? '#d5dadb' : L.yellow); }
        else { poly([[0.14, 0.78], [0.24, 0.9], [0.2, 1.02], [0.12, 0.9]], grey ? '#d5dadb' : '#f2b24a'); poly([[-0.14, 0.78], [-0.24, 0.9], [-0.2, 1.02], [-0.12, 0.9]], grey ? '#d5dadb' : '#f2b24a'); }
        poly(pts, side === 0 && !grey ? '#e0703a' : light); seg([-0.13, 0.86], [0.13, 1.04], soot, Math.max(1.5, k * 0.04)); }
      else if (type === 2) { var o = side === 0 ? OUTLINE.tyger : OUTLINE.horse, dir = side === 0 ? 1 : -1; poly(o.map(function (q) { return [q[0] * dir, q[1]]; }), side === 0 && !grey ? '#e0703a' : gr);
        if (side === 0) { for (i = 0; i < 4; i++) seg([dir * (-0.17 + i * 0.01), 0.42 + i * 0.13], [dir * (-0.03 + i * 0.02), 0.46 + i * 0.13], soot, Math.max(1, k * 0.03)); circ(dir * 0.10, 0.86, 0.03, gold, false); }
        else seg([dir * 0.08, 0.92], [dir * 0.15, 0.92], soot, 1.2); }
      else if (type === 1) { circ(0, 0.66, 0.10, head); seg([0.20, 0], [0.20, 0.77], soot, Math.max(1, k * 0.03));
        if (side === 0) { c.globalAlpha = alpha * 0.9; circ(0, 0.685, 0.135, null, false); var qh = P(0, 0.685); c.beginPath(); c.arc(qh[0], qh[1], 0.135 * k, 0, 7); c.strokeStyle = gold; c.lineWidth = Math.max(1.5, k * 0.04); c.stroke(); }
        else poly([[-0.185, 0.725], [0.185, 0.725], [0.185, 0.75], [0.09, 0.75], [0.08, 0.83], [-0.08, 0.83], [-0.09, 0.75], [-0.185, 0.75]], grey ? '#9aa3a6' : L.deep); }
    }
    /* the rings cut in the foot: one for flame, two for blue */
    var r = BASE_R[type]; seg([-r, 0.03], [r, 0.03], soot, 1); if (side === 1) seg([-r, 0.055], [r, 0.055], soot, 1);
    c.restore();
  }
  function drawFlat(state, now, aux) {
    var res = { animating: false, drew: false, introDone: true }, c = c2d;
    if ((glCanvas.clientWidth || cssW) !== cssW || (glCanvas.clientHeight || cssH) !== cssH || !flat.sized) { resize(); flat.sized = true; }
    var jumped = last.view >= 0 && (Math.abs(state.view - last.view) > 1 || Math.abs(state.head - last.head) > 1), sig = auxSig(aux);
    var actF = aux && aux.act ? aux.act : null, apF = actF && actF.pieces && actF.pieces.m ? actF.pieces.m : null;
    if (!dirty && state.rev === last.rev && sig === last.auxSig && !(actF && actF.moving)) return res;
    flatLayout(); xray = anyLayer() ? 1 : 0;
    var k, p, e2 = null, i, q, s = flat.s, M = flatMap;
    for (k = 0; k < PARTS.length; k++) { p = PARTS[k]; if (p.env) { try { var er = p.env(state, now, aux || {}, e2); if (er) e2 = er; } catch (err) { } } }
    var de = defaultEnv(K, now); if (e2) { for (var key in de) if (e2[key] === undefined) e2[key] = de[key]; env = e2; } else env = de; env.intro = { t: 1e9, done: true };
    camNow = { pos: [0, 30, 0], yaw: 0, pitch: -Math.PI / 2, aspect: cssW / cssH, right: [1, 0, 0], up: [0, 0, -1] };
    var frame = makeFrame(state, aux, now, jumped); frame.camera.shot = 'above';
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = COL.paper; c.fillRect(0, 0, cssW, cssH);
    function callFlat(name) { for (var j = 0; j < PARTS.length; j++) if (PARTS[j].name === name && PARTS[j].flat) { c.save(); try { PARTS[j].flat(c, frame, M); } catch (err2) { if (window.console && !PARTS[j].flatWarned) { PARTS[j].flatWarned = true; console.error('BBScene: part ' + name + ' failed in flat: ' + (err2 && err2.message)); } } c.restore(); } }
    callFlat('world');
    function rect(x0, z0, x1, z1) { var a = M(x0, z0), b = M(x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; }
    function fillRect(x0, z0, x1, z1, col) { var r = rect(x0, z0, x1, z1); c.fillStyle = col; c.fillRect(r[0], r[1], r[2], r[3]); }
    function line(pts, col, w, dash) { c.beginPath(); for (var j = 0; j < pts.length; j++) { var m = M(pts[j][0], pts[j][1]); if (j) c.lineTo(m[0], m[1]); else c.moveTo(m[0], m[1]); } c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash ? [4, 4] : []); c.stroke(); c.setLineDash([]); }
    function arrow(a, b, col, w, dash, bend) { var A = M(a[0], a[1]), B = M(b[0], b[1]), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, mx = (A[0] + B[0]) / 2 - dy / l * (bend || 0) * s, my = (A[1] + B[1]) / 2 + dx / l * (bend || 0) * s;
      c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(mx, my, B[0], B[1]); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash ? [4, 4] : []); c.stroke(); c.setLineDash([]);
      var ax = B[0] - mx, ay = B[1] - my, al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al; var hl = Math.min(9, l * 0.3) + w;
      c.beginPath(); c.moveTo(B[0], B[1]); c.lineTo(B[0] - ax * hl - ay * hl * 0.45, B[1] - ay * hl + ax * hl * 0.45); c.lineTo(B[0] - ax * hl + ay * hl * 0.45, B[1] - ay * hl - ax * hl * 0.45); c.closePath(); c.fillStyle = col; c.fill(); }
    function rgba(col, a) { var h = hex(col); return 'rgba(' + Math.round(h[0] * 255) + ',' + Math.round(h[1] * 255) + ',' + Math.round(h[2] * 255) + ',' + a + ')'; }
    function hatch(sq, col, way) { var r = rect((sq & 7) - 4, 3 - (sq >> 3), (sq & 7) - 3, 4 - (sq >> 3)); c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip(); c.strokeStyle = col; c.lineWidth = 1; c.beginPath();
      for (var d = -r[3]; d < r[2]; d += 5) { if (way) { c.moveTo(r[0] + d, r[1]); c.lineTo(r[0] + d + r[3], r[1] + r[3]); } else { c.moveTo(r[0] + d + r[3], r[1]); c.lineTo(r[0] + d, r[1] + r[3]); } } c.stroke(); c.restore(); }
    var b = state.beat || {}, th = state.think, gs = state.guess, F = state.fields, Ly = state.layers || {}, mover = th && th.side !== undefined ? th.side : (state.toMove || 0), asking = b.name === 'ask', pawnsOn = layers.pawns || layers.lift;
    /* the slab, the squares, the rim */
    var sr = rect(BOARD.x0, BOARD.z0, BOARD.x1, BOARD.z1); c.fillStyle = rgba(env.shadowTint, 0.25); c.fillRect(sr[0] + 3, sr[1] + 4, sr[2], sr[3]);
    fillRect(BOARD.x0, BOARD.z0, BOARD.x1, BOARD.z1, '#f1e8d2'); c.strokeStyle = SET.ink; c.lineWidth = 1; c.strokeRect(sr[0] + 0.5, sr[1] + 0.5, sr[2] - 1, sr[3] - 1);
    for (i = 0; i < 64; i++) { var f = i & 7, r8 = i >> 3, dark = ((f + r8) & 1) === 0; fillRect(f - 4, 3 - r8, f - 3, 4 - r8, dark ? (pawnsOn ? '#b9c9c3' : '#6f8f86') : (pawnsOn ? '#f7f2e4' : '#f0e4bc')); }
    var br = rect(-4, -4, 4, 4); c.strokeStyle = COL.leaf; c.lineWidth = 2; c.strokeRect(br[0] - 2.5, br[1] - 2.5, br[2] + 5, br[3] + 5); c.strokeStyle = SET.ink; c.lineWidth = 1; c.strokeRect(br[0] - 0.5, br[1] - 0.5, br[2] + 1, br[3] + 1);
    c.fillStyle = SET.ink; c.font = 'italic ' + Math.max(9, Math.round(s * 0.3)) + 'px ' + (fontOK ? '"IM Fell English", ' : '') + 'Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (i = 0; i < 8; i++) { q = M(-3.5 + i, 4.2); c.fillText('abcdefgh'[i], q[0], q[1]); q = M(-4.2, 3.5 - i); c.fillText(String(i + 1), q[0], q[1]); }
    /* pawns: lozenges and hatches under the pieces */
    if (pawnsOn) {
      if (F && F.closed) for (i = 0; i < 64; i++) { if (F.closed[0][i]) hatch(i, rgba(SET.flame.body, 0.8), 1); if (F.closed[1][i]) hatch(i, rgba(SET.blue.body, 0.8), 0); }
      for (i = 0; i < (state.pieces || []).length; i++) { p = state.pieces[i]; if (!p.alive || p.type !== 1) continue; var xz = sqXZ(p.square), m0 = M(xz[0], xz[1]); c.beginPath(); c.moveTo(m0[0], m0[1] - s * 0.42); c.lineTo(m0[0] + s * 0.42, m0[1]); c.lineTo(m0[0], m0[1] + s * 0.42); c.lineTo(m0[0] - s * 0.42, m0[1]); c.closePath(); c.fillStyle = rgba(p.side === 0 ? SET.flame.body : SET.blue.body, 0.35); c.fill(); }
      if (layers.lift && F && F.reach && F.reachLifted) for (i = 0; i < 64; i++) { var gain = F.reachLifted[i] - F.reach[i]; if (gain > 0) { q = sqXZ(i); var m1 = M(q[0], q[1]); c.fillStyle = rgba(COL.viridian, 0.5); c.fillRect(m1[0] - s * 0.4, m1[1] + s * 0.42 - Math.min(s * 0.8, gain * s * 0.16), s * 0.14, Math.min(s * 0.8, gain * s * 0.16)); } }
    }
    if (layers.land && F && F.landing && !asking) for (i = 0; i < 64; i++) { var lp = F.landing[i]; if (lp > 0.004) fillRect((i & 7) - 4, 3 - (i >> 3), (i & 7) - 3, 4 - (i >> 3), rgba(mover === 0 ? COL.robin : COL.tit, Math.min(0.85, 0.15 + lp * 2.2))); if (F.closed && F.closed[1 - mover][i]) hatch(i, rgba(mover === 0 ? COL.tit : COL.robin, 0.7), mover); }
    /* the ruler, the bead, the notches */
    var count = Ly.counter || 0; line([[K.RULER_X, 4], [K.RULER_X, -4]], SET.ink, 1);
    for (i = 0; i <= 10; i++) line([[K.RULER_X - 0.1, 4 - i * 0.8], [K.RULER_X + 0.1, 4 - i * 0.8]], SET.ink, 1);
    if (layers.clock || layers.crr) { line([[K.RULER_X, 4], [K.RULER_X, 4 - count * 0.08]], layers.crr ? COL.viridian : COL.leaf, 4);
      var hist = state.history || [], span = Math.max(100, Math.ceil((state.head || 1) / 100) * 100); for (i = 0; i < hist.length && i < state.view; i++) if (hist[i].resetsCounter) line([[4.3, 4 - 8 * hist[i].ply / span], [4.4, 4 - 8 * hist[i].ply / span]], layers.crr ? COL.rust : COL.cut, 2);
      for (i = 0; i < Math.min(3, Ly.repeats || 0); i++) { q = M(K.RULER_X, 4.22); c.beginPath(); c.arc(q[0], q[1], 2 + i * 2.5, 0, 7); c.strokeStyle = SET.ink; c.lineWidth = 1; c.stroke(); } }
    q = M(K.RULER_X, 4 - count * 0.08); c.beginPath(); c.arc(q[0], q[1], Math.max(3, s * 0.09), 0, 7); c.fillStyle = SET.gold; c.fill(); c.strokeStyle = SET.ink; c.lineWidth = 1; c.stroke();
    /* marks under the pieces */
    if (state.check >= 0 && state.check !== undefined && state.check !== null) { q = sqXZ(state.check); q = M(q[0], q[1]); c.beginPath(); c.arc(q[0], q[1], s * 0.45, 0, 7); c.strokeStyle = COL.rust; c.lineWidth = 2; c.stroke(); }
    if (layers.trails) for (i = 0; i < (state.pieces || []).length; i++) { p = state.pieces[i]; if (!p.alive || !p.path || p.path.length < 2 || (focusPiece >= 0 && focusPiece !== p.id)) continue;
      line(p.path.map(function (sq) { return sqXZ(sq); }), rgba(SET.ink, 0.6), 1.2); line([sqXZ(p.origin), sqXZ(p.square)], COL.leaf, 2); }
    /* the pieces, back to front */
    labels.length = 0; poses.length = 0;
    /* Act 2 on the flat board: a piece the topple has is drawn where its middle is, turned the way it fell, at 80 per cent; one gone into the cloud is not drawn */
    var order = (state.pieces || []).map(function (pc) { var o = piecePose(state, pc, true), am = apF ? apF[pc.id] : undefined, e = { p: pc, o: o, lie: null };
      if (am === null && o.on) { o.on = false; o.gone = true; }
      else if (am && o.on) { var hh = HEIGHT[o.type] * 0.5; o.x = am[12] + am[4] * hh; o.z = am[14] + am[6] * hh; if (am[5] < 0.7) { var a0 = M(0, 0), a1 = M(am[4], am[6]); e.lie = Math.atan2(a1[0] - a0[0], -(a1[1] - a0[1])); } }
      poses[pc.id] = o; e.m = M(o.x, o.z); return e; }).filter(function (e) { return e.o.on; }).sort(function (a, b2) { return a.m[1] - b2.m[1]; });
    for (i = 0; i < order.length; i++) { var en = order[i], kk = s * 0.64 * en.o.s, lifted = selection >= 0 && en.p.alive && en.p.square === selection ? s * 0.14 : 0;
      if (en.lie !== null) { c.save(); c.translate(en.m[0], en.m[1]); c.rotate(en.lie); c.globalAlpha = 0.8; flatPiece(c, en.o.type, en.p.side, 0, s * 0.3, kk, 0.8, false); c.restore(); continue; }
      c.fillStyle = rgba(env.shadowTint, 0.28); c.beginPath(); c.ellipse(en.m[0] + 1.5, en.m[1] + s * 0.36, BASE_R[en.o.type] * kk * 1.1, BASE_R[en.o.type] * kk * 0.4, 0, 0, 7); c.fill();
      flatPiece(c, en.o.type, en.p.side, en.m[0], en.m[1] + s * 0.36 - lifted, kk, layers.lift && en.p.type === 1 ? 0.45 : 1, pawnsOn && en.p.type !== 1);
      if (layers.trails && en.p.alive && en.p.travel > 0 && focusPiece === en.p.id) labels.push({ px: true, p: [en.m[0] + s * 0.3, en.m[1] - s * 0.3], text: en.p.travel + ' · ' + en.p.net, col: COL.ink, size: 10 }); }
    /* selection, cursor, seeds */
    if (selection >= 0) { for (i = 0; i < targets.length; i++) { q = sqXZ(targets[i].to); q = M(q[0], q[1]); c.beginPath(); c.arc(q[0], q[1], targets[i].capture ? s * 0.42 : s * 0.14, 0, 7); if (targets[i].capture) { c.strokeStyle = COL.viridian; c.lineWidth = 3; c.stroke(); } else { c.fillStyle = rgba(COL.viridian, 0.8); c.fill(); } }
      var sr2 = rect((selection & 7) - 4, 3 - (selection >> 3), (selection & 7) - 3, 4 - (selection >> 3)); c.strokeStyle = COL.leaf; c.lineWidth = 2; c.strokeRect(sr2[0] + 1, sr2[1] + 1, sr2[2] - 2, sr2[3] - 2); }
    if (cursor >= 0) { var cr = rect((cursor & 7) - 4, 3 - (cursor >> 3), (cursor & 7) - 3, 4 - (cursor >> 3)); c.strokeStyle = COL.viridian; c.lineWidth = 3; c.strokeRect(cr[0] + 1.5, cr[1] + 1.5, cr[2] - 3, cr[3] - 3); }
    var seeds = aux && aux.guessSeeds; if (seeds) for (i = 0; i < seeds.length; i++) { line([sqXZ(seeds[i].from), sqXZ(seeds[i].to)], rgba(COL.soft, 0.7), 1); q = sqXZ(seeds[i].to); q = M(q[0], q[1]); c.beginPath(); c.ellipse(q[0], q[1], s * 0.13, s * 0.09, 0.5, 0, 7); c.fillStyle = '#b08a3c'; c.fill(); labels.push({ px: true, p: [q[0] + s * 0.25, q[1] - s * 0.22], text: String(seeds[i].n), col: COL.ink, size: 12 }); }
    /* thinking, guessing, act and news, over the pieces */
    if (layers.think && th && !th.human && !asking && th.log) { var log = th.log, rev = Math.min(th.reveal === undefined ? log.length : th.reveal, log.length), lastBest = -1; for (i = 0; i < rev; i++) if (log[i].kind === 'best') lastBest = i;
      for (i = Math.max(0, rev - 12); i < rev; i++) { var e = log[i]; if (!e.pv || !e.pv.length) continue; var dr = e.kind === 'dropped', st = e.pv[0];
        arrow(sqXZ(st.from), sqXZ(st.to), dr ? rgba(COL.drop, 0.6) : rgba(mover === 0 ? COL.robin : COL.tit, i === lastBest ? 1 : 0.5), i === lastBest ? 3 : 1.5, false, 0.35);
        if (e.pv[1] && !dr) arrow(sqXZ(e.pv[1].from), sqXZ(e.pv[1].to), rgba(mover === 0 ? COL.tit : COL.robin, 0.35), 1, false, 0.35);
        if (dr && e.refutation) arrow(sqXZ(e.refutation.from), sqXZ(e.refutation.to), rgba(mover === 0 ? COL.tit : COL.robin, 0.6), 1.5, false, 0.2); }
      if ((b.name === 'commit' || b.name === 'move') && th.chosen) arrow(sqXZ(th.chosen.from), sqXZ(th.chosen.to), mover === 0 ? COL.robin : COL.tit, 3.5, false, 0.35); }
    if (layers.guess && gs && gs.top) { var wc = gs.side === 0 ? COL.robin : COL.tit, sense = b.name === 'sense' || b.name === 'settle';
      for (i = 0; i < Math.min(3, gs.top.length); i++) { var g = gs.top[i]; arrow(sqXZ(g.from), sqXZ(g.to), rgba(wc, 0.9 - i * 0.2), 2, true, 0); q = sqXZ(g.to); q = M(q[0], q[1]); labels.push({ px: true, p: [q[0] - s * 0.22, q[1] + s * 0.3], text: num2(g.p), col: wc, size: 11 }); }
      if (sense && state.last) arrow(sqXZ(state.last.from), sqXZ(state.last.to), gs.side === 0 ? COL.tit : COL.robin, 3, false, 0);
      if (sense && gs.result) { q = M(3.72, gs.side === 0 ? 4.2 : -4.2); var bh = Math.min(1, gs.result.bits / 8) * s; c.fillStyle = wc; c.fillRect(q[0] - 3, q[1] - bh, 6, bh); c.strokeStyle = SET.ink; c.lineWidth = 1; c.strokeRect(q[0] - 3.5, q[1] - s - 0.5, 7, s + 1); } }
    if (layers.arrows) { if ((b.name === 'commit' || b.name === 'move') && th && th.chosen && !th.human) { arrow([0, th.side === 0 ? 5.6 : -5.6], sqXZ(th.chosen.from), th.side === 0 ? COL.robin : COL.tit, 2.5, false, 0); arrow(sqXZ(th.chosen.from), sqXZ(th.chosen.to), th.side === 0 ? COL.robin : COL.tit, 2.5, false, 0.2); }
      else if (b.name === 'sense' && state.last && gs) arrow(sqXZ(state.last.to), [0, gs.side === 0 ? 5.6 : -5.6], gs.side === 0 ? COL.robin : COL.tit, 2, true, 0); }
    callFlat('birds');
    /* numerals */
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (i = 0; i < labels.length; i++) { var L = labels[i]; c.font = L.size + 'px ' + (fontOK ? '"IM Fell English", ' : '') + 'Georgia, serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(255,253,248,0.9)'; c.strokeText(L.text, L.p[0], L.p[1]); c.fillStyle = L.col; c.fillText(L.text, L.p[0], L.p[1]); }
    if (ov) { ov.setTransform(1, 0, 0, 1, 0, 0); ov.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height); }
    frames++; dirty = false; last.rev = state.rev; last.xray = xray; last.view = state.view; last.head = state.head; last.seed = state.seed; last.auxSig = sig; last.now = now; last.frame = frame; res.drew = true;
    return res;
  }

  /* ===================================================== the scene object ===================================================== */
  if (S.kind === 'webgl2' || S.kind === 'webgl1') {
    glInit();
    glCanvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; }, false);
    glCanvas.addEventListener('webglcontextrestored', function () { lost = false; shadowSig = ''; glInit(); resize(); }, false);
  } else if (S.kind === '2d') { for (i = 0; i < PARTS.length; i++) partState[PARTS[i].name] = { ok: true, flatOnly: true }; }
  resize();
  var firstDraw = true, loseExt = null;
  S.draw = function (state, now, aux) {
    if (firstDraw && E && !lost && state) { firstDraw = false;
      if (!chosen) { S.trialMs = trial(state);
        if (S.trialMs !== null && !software) { var t; for (t = maxTier; t > 0; t--) { if (S.trialMs * COST[t] / COST[S.tier] * (0.4 + 0.6 * pixelsFor(t) / 262144) < 13) break; } if (t !== S.tier) setTier(t); } } }
    return draw(state, now, aux);
  };
  S.resize = resize;
  S.setTier = function (t) { setTier(t, true); };
  S.setShot = function (name, o) { if (!SHOT[name]) return false; if (S.kind === '2d') { cam.shot = 'above'; return name === 'above'; }
    var now = last.now || 0; if (last.frame && last.frame.state && last.frame.state.flight && !(o && o.instant)) { cam.pending = { name: name, opts: o }; return true; } return startShot(name, o, now); };
  S.orbit = function (dx, dy) { if (SHOT[cam.shot].fixed || free.on) return; cam.yawOff = clamp(cam.yawOff - dx * 0.006, -50 * Math.PI / 180, 50 * Math.PI / 180); cam.pitchOff = clamp(cam.pitchOff + dy * 0.006, -1, 1); dirty = true; };
  S.zoom = function (f) { if (free.on) return; cam.zoom = clamp(cam.zoom * f, 0.6, 1.6); dirty = true; };
  S.setLayers = function (o) { if (!o) return; for (var k in o) if (k in layers) layers[k] = !!o[k]; if (o.lift) layers.pawns = true; if (o.crr) layers.clock = true; dirty = true; };
  S.setCursor = function (sq) { cursor = sq >= 0 && sq < 64 ? sq | 0 : -1; dirty = true; };
  S.setSelection = function (sq, tg) { selection = sq >= 0 && sq < 64 ? sq | 0 : -1; targets = selection >= 0 && tg ? tg.slice() : []; dirty = true; };
  S.setFocusPiece = function (id) { focusPiece = id >= 0 ? id | 0 : -1; dirty = true; };
  S.pick = function (clientX, clientY) {
    var x, z;
    if (S.kind === '2d') { var r = glCanvas.getBoundingClientRect(), u = flatUnmap((clientX - r.left) * cssW / (r.width || 1), (clientY - r.top) * cssH / (r.height || 1)); x = u[0]; z = u[1]; }
    else { if (!camNow) return -1; var ray = rayAt(clientX, clientY); if (Math.abs(ray.d[1]) < 1e-6) return -1; var t = -ray.o[1] / ray.d[1]; if (t <= 0) return -1; x = ray.o[0] + ray.d[0] * t; z = ray.o[2] + ray.d[2] * t; }
    if (Math.abs(x) > 4.3 || Math.abs(z) > 4.3) return -1;   /* a near miss still lands on a square */
    var f = clamp(Math.floor(x + 4), 0, 7), rk = clamp(Math.floor(4 - z), 0, 7); return rk * 8 + f;
  };
  S.pickThing = function (clientX, clientY) {
    if (S.kind === '2d' || !camNow) return null; var ray = rayAt(clientX, clientY), best = null, bt = 1e9;
    for (var k in pickBoxes) { var b = pickBoxes[k], t0 = -1e9, t1 = 1e9, ok = true;
      for (var a = 0; a < 3; a++) { if (Math.abs(ray.d[a]) < 1e-9) { if (ray.o[a] < b.min[a] || ray.o[a] > b.max[a]) { ok = false; break; } } else { var u0 = (b.min[a] - ray.o[a]) / ray.d[a], u1 = (b.max[a] - ray.o[a]) / ray.d[a]; t0 = Math.max(t0, Math.min(u0, u1)); t1 = Math.min(t1, Math.max(u0, u1)); } }
      if (ok && t1 >= Math.max(t0, 0) && t0 < bt) { bt = t0; best = { part: b.part, id: b.id }; } }
    return best;
  };
  S.projectPoint = function (p) { if (S.kind === '2d') { var m = flatMap(p[0], p[2]); return { x: m[0], y: m[1], visible: m[0] >= 0 && m[0] <= cssW && m[1] >= 0 && m[1] <= cssH }; } if (!camNow) return { x: 0, y: 0, visible: false }; return projectPoint(p); };
  S.project = function (sq) { var q = sqXZ(sq); return S.projectPoint([q[0], 0, q[1]]); };
  S.birdBox = function (side) {
    var b = birdWorldBox(side);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, vis = true;
    for (var i2 = 0; i2 < 8; i2++) { var q = S.projectPoint([i2 & 1 ? b.max[0] : b.min[0], i2 & 2 ? b.max[1] : b.min[1], i2 & 4 ? b.max[2] : b.min[2]]); if (q.x < -9000) vis = false; x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, visible: vis && x1 > 0 && y1 > 0 && x0 < cssW && y0 < cssH };
  };
  S.setPaused = function (b) { paused = !!b; dirty = true; };
  S.lose = function () { if (gl) { loseExt = loseExt || gl.getExtension('WEBGL_lose_context'); if (loseExt) loseExt.loseContext(); } };
  S.restore = function () { if (loseExt) loseExt.restoreContext(); };
  S.snapshot = function () { var cv = document.createElement('canvas'); cv.width = glCanvas.width; cv.height = glCanvas.height; var x = cv.getContext('2d'); x.drawImage(glCanvas, 0, 0); if (overlayCanvas && S.kind !== '2d') x.drawImage(overlayCanvas, 0, 0, cv.width, cv.height); return cv; };
  S._drawables = function () { return drawables; };   /* test handle: the live list, for bisecting a picture */
  S.dbg = function () {
    var parts = {}, L = {}, k; for (k = 0; k < PARTS.length; k++) { try { parts[PARTS[k].name] = PARTS[k].dbg ? PARTS[k].dbg() : {}; } catch (e) { parts[PARTS[k].name] = { error: String(e) }; } }
    for (k in layers) L[k] = layers[k];
    var pc = {}; if (own) for (var s2 = 0; s2 < 2; s2++) for (var t = 1; t <= 6; t++) pc[K.LIVERY[s2] + ' ' + K.TYPE_KEY[t]] = own.pieces[s2][t].tris;
    return { kind: S.kind, tier: S.tier, drawCalls: stats.calls, triangles: stats.tris, shadowCalls: stats.shadowCalls || 0, trianglesSubmitted: stats.submitted || 0, callsByPart: stats.by || {}, passes: stats.passes, shadow: E && E.shadow && !hasCut(3) ? E.shadow.size : 0, pixels: W * H, frames: frames, dpr: dpr, quality: quality,
      shot: cam.shot, xray: xray, layers: L, parts: parts, cuts: cutsNow(), pieceTriangles: pc, trialMs: S.trialMs, chosen: chosen, lost: lost, size: [cssW, cssH], partState: partState,
      camera: camNow ? { pos: camNow.pos, at: camNow.at, fov: camNow.fov, free: !!camNow.free, k: free.k } : null,
      shadowOn: !!(E && E.shadow) && !hasCut(3) && !noShadow, act: actNow ? { mode: actNow.mode, t: actNow.t, noShadow: !!actNow.noShadow, pieces: !!actNow.pieces, free: free.on } : null, poses: poses, jumped: last.frame ? last.frame.jumped : false, instancing: E ? E.instancing : false };
  };
  if (S.kind === 'none') { var noop = function () { }; S.draw = function () { return { animating: false, drew: false, introDone: true }; }; S.resize = noop; }
  return S;
}

window.BBScene = { register: register, create: create, parts: PARTS,
  /* for tests and for the other engineers' Node tests: the pure builders */
  builders: { lathe: lathe, extrude: extrude, box: box, sphere: sphere, tube: tube, quad: quad, grid: function (nx, ny) { return grid(nx, ny, 1, 1); }, merge: merge, transform: transform, paint: paint, ribbonSpec: ribbonSpec },
  mat4: mat4, vec3: vec3, quat: quat, buildPiece: buildPiece, SHOTS: SHOT, TIERS: TIERS, PIECE_H: HEIGHT, PIECE_R: BASE_R, BOARD: BOARD };
})();
