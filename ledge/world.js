"use strict";
/* The 3D side of the site: spawn, the clouds, the wild below it and the block lettering. No libraries. */
window.World = (() => {
const cv = document.getElementById("world"), gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
if (!gl || !window.ISLAND || !window.TILES) return null;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---- block textures, from tiles.png ----
const SAME = { dark_oak_fence: "dark_oak_planks", spruce_fence: "spruce_planks", dark_oak_slab: "dark_oak_planks", polished_blackstone_slab: "polished_blackstone", deepslate_brick_wall: "deepslate_bricks" };
const SEE = new Set(["glass"]), LAMPS = new Set(["lantern", "soul_lantern", "glowstone", "ochre_froglight", "respawn_anchor", "campfire"]);
// face order: +x -x +y -y +z -z, each [layer, turned]
function faces(name, axis) {
  const [t, s, b] = TILES.mat[SAME[name] || name] || TILES.mat.stone;
  if (axis === "x") return [[t], [t], [s, 1], [s, 1], [s, 1], [s, 1]];
  if (axis === "z") return [[s, 1], [s, 1], [s], [s], [t], [t]];
  return [[s], [s], [t], [b], [s], [s]];
}

// ---- blocks to triangles ----
const F = [[0, 1, 2, 1, .72], [0, -1, 2, 1, .64], [1, 1, 0, 2, 1], [1, -1, 0, 2, .5], [2, 1, 0, 1, .86], [2, -1, 0, 1, .58]]; // axis, sign, u axis, v axis, light
class Grid {
  constructor(o, s) { this.o = o; this.s = s; this.d = new Uint8Array(s[0] * s[1] * s[2]); this.kinds = [null]; this.ids = new Map(); }
  at(x, y, z) { const [X, Y, Z] = this.s; x -= this.o[0]; y -= this.o[1]; z -= this.o[2]; return x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? 0 : this.d[x + X * (z + Z * y)]; }
  put(x, y, z, name, axis = "y", shape = 0) {
    const k = name + axis + shape; let id = this.ids.get(k);
    if (id == null) { id = this.kinds.length; this.ids.set(k, id); this.kinds.push({ name, shape, f: faces(name, axis), lamp: LAMPS.has(name), see: SEE.has(name), cold: name === "soul_lantern" }); }
    const [X, Y, Z] = this.s; x -= this.o[0]; y -= this.o[1]; z -= this.o[2];
    if (x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z) this.d[x + X * (z + Z * y)] = id;
  }
  solid(x, y, z) { const i = this.at(x, y, z); return i > 0 && this.kinds[i].shape === 0; }
  hides(x, y, z) { const i = this.at(x, y, z); return i > 0 && this.kinds[i].shape === 0 && !this.kinds[i].see; }
}
function mesh(g, { scale = [1, 1, 1], light = true } = {}) {
  const P = [], C = [], I = [], [X, Y, Z] = g.s, [ox, oy, oz] = g.o, roof = new Int16Array(X * Z).fill(-9999), lamps = [];
  if (light) for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const id = g.d[x + X * (z + Z * y)]; if (!id) continue; const k = g.kinds[id]; if (k.shape === 0) roof[x + X * z] = y + oy; if (k.lamp) lamps.push([x + ox + .5, y + oy + .5, z + oz + .5, k.cold ? 1 : 0]); }
  let cold = 0;
  const cover = (x, z, y) => { const i = Math.floor(x) - ox, k = Math.floor(z) - oz; return i < 0 || k < 0 || i >= X || k >= Z ? 1 : roof[i + X * k] >= y ? .56 : 1; };
  const sky = (x, y, z) => { if (!light) return 1; let s = 0; for (let i = -1.5; i < 2; i++) for (let k = -1.5; k < 2; k++) s += cover(x + i, z + k, y); return s / 16; };
  const cells = new Map(); // lamps by 11-block square, so each corner only asks the ones close by
  for (const l of lamps) for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) { const c = Math.floor(l[0] / 11) + i + "," + (Math.floor(l[2] / 11) + k); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(l); }
  const near = (x, z) => cells.get(Math.floor(x / 11) + "," + Math.floor(z / 11)) || [];
  const warm = (x, y, z) => { let b = 0; cold = 0; for (const l of near(x, z)) { const a = x - l[0], c = y - l[1], e = z - l[2], d = a * a + c * c + e * e; if (d < 121) { const v = 1 - Math.sqrt(d) / 11; if (v > b) { b = v; cold = l[3]; } } } return b; };
  function quad(pts, uv, layer, sh, glow, chill) {
    const n = P.length / 4;
    for (let i = 0; i < 4; i++) { const p = pts[i]; P.push(Math.round(p[0] * scale[0] * 16), Math.round(p[1] * scale[1] * 16), Math.round(p[2] * scale[2] * 16), 0); C.push(uv[i][0], uv[i][1], layer, 0, Math.min(255, sh[i] * 255), Math.min(255, glow[i] * 255), (chill ?? cold) * 255, 0); }
    sh[0] + sh[2] > sh[1] + sh[3] ? I.push(n, n + 1, n + 2, n, n + 2, n + 3) : I.push(n + 1, n + 2, n + 3, n + 1, n + 3, n);
  }
  const Q = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let yy = 0; yy < Y; yy++) for (let zz = 0; zz < Z; zz++) for (let xx = 0; xx < X; xx++) {
    const id = g.d[xx + X * (zz + Z * yy)]; if (!id) continue;
    const k = g.kinds[id], x = xx + ox, y = yy + oy, z = zz + oz, B = [x, y, z];
    if (k.shape === 1) { // two crossed planes
      const s = sky(x + .5, y + .5, z + .5) * .95, w = light ? warm(x + .5, y + .5, z + .5) : 0, uv = [[0, 16], [16, 16], [16, 0], [0, 0]];
      for (const [a, b] of [[.1, .9], [.9, .1]]) quad([[x + a, y, z + .1], [x + b, y, z + .9], [x + b, y + .9, z + .9], [x + a, y + .9, z + .1]], uv, k.f[0][0], [s, s, s, s], [w, w, w, w]);
      continue;
    }
    if (k.shape === 3 || k.shape === 4 || k.shape === 8) { // lanterns, the campfire and chests are built from small boxes, like in the game
      const T = k.f[2][0], S = k.f[0][0], E = k.f[3][0], s = sky(x + .5, y + .7, z + .5), w = warm(x + .5, y + .5, z + .5), c0 = k.cold ? 1 : cold;
      const box = (x0, y0, z0, x1, y1, z1, uv, bright) => F.forEach(([ax, sg, ua, va, base], fi) => {
        const lo = [x0, y0, z0], hi = [x1, y1, z1], q = uv(fi), pts = Q.map(([a, b]) => { const p = [0, 0, 0]; p[ax] = sg > 0 ? hi[ax] : lo[ax]; p[ua] = a ? hi[ua] : lo[ua]; p[va] = b ? hi[va] : lo[va]; return p.map((v, i) => B[i] + v / 16); });
        const l = bright ? 1 : base * s, g = bright ? 1 : w * (.55 + base * .45); quad(pts, Q.map(([a, b]) => [q[1] + a * q[3], q[2] + (1 - b) * q[4]]), q[0], [l, l, l, l], [g, g, g, g], c0);
      });
      if (k.shape === 3) { box(5, 0, 5, 11, 7, 11, f => f === 2 || f === 3 ? [S, 0, 9, 6, 6] : [S, 0, 2, 6, 7], 1); box(6, 7, 6, 10, 9, 10, f => f === 2 || f === 3 ? [S, 1, 10, 4, 4] : [S, 1, 0, 4, 2], 1); }
      else if (k.shape === 8) box(1, 0, 1, 15, 14, 15, f => f === 2 || f === 3 ? [T, 1, 1, 14, 14] : [f === 0 ? E : S, 1, 2, 14, 14]);
      else { for (const i of [1, 11]) { box(i, 0, 0, i + 4, 4, 16, f => f < 4 ? [S, 0, 0, 16, 4] : [S, 0, 4, 4, 4]); box(0, 3, i, 16, 7, i + 4, f => f > 1 ? [S, 0, 0, 16, 4] : [S, 0, 4, 4, 4]); }
        for (const [a, b] of [[0, 1], [1, 0]]) quad([[x + a, y + .1, z], [x + b, y + .1, z + 1], [x + b, y + 1.2, z + 1], [x + a, y + 1.2, z]], [[0, 16], [16, 16], [16, 0], [0, 0]], E, [1, 1, 1, 1], [1, 1, 1, 1], 0); }
      continue;
    }
    const size = k.shape === 2 ? [.25, 1, .25] : k.shape === 6 ? [.5, 1, .5] : k.shape === 7 ? [1, .5, 1] : k.shape === 5 ? [1, .86, 1] : [1, 1, 1], off = [(1 - size[0]) / 2, 0, (1 - size[2]) / 2];
    F.forEach(([ax, sg, ua, va, base], fi) => {
      const nb = [x, y, z]; nb[ax] += sg;
      if (k.shape === 0 && (g.hides(...nb) || k.see && (sg < 0 || g.sparse) && g.at(...nb) === id) || k.shape === 5 && (fi !== 2 || g.at(...nb))) return;
      const [layer, turn] = k.f[fi], pts = [], uv = [], sh = [], gl_ = []; let ch = 0, cb = 0;
      for (const [a, b] of Q) {
        const p = [0, 0, 0]; p[ax] = sg > 0 ? 1 : 0; p[ua] = a; p[va] = b;
        const v = [0, 1, 2].map(i => B[i] + off[i] + p[i] * size[i]);
        let ao = 1;
        if (light && k.shape === 0) { const t = (i, j) => { const q = nb.slice(); q[ua] += i; q[va] += j; return g.solid(...q); }, A = a ? 1 : -1, D = b ? 1 : -1, s1 = t(A, 0), s2 = t(0, D); ao = [.46, .64, .82, 1][s1 && s2 ? 0 : 3 - s1 - s2 - t(A, D)]; }
        const n = v.slice(); n[ax] += sg * .5;
        pts.push(v); { const A = 16 * (off[ua] + a * size[ua]), D = 16 * (off[va] + b * size[va]); uv.push(turn ? [D, A] : [A, 16 - D]); }
        sh.push(k.lamp ? 1 : base * ao * sky(n[0], n[1], n[2])); const hot = light ? warm(...n) : 0; if (hot > cb) { cb = hot; ch = cold; } gl_.push(k.lamp ? 1 : hot * (.55 + base * .45) * (.5 + ao / 2));
      }
      quad(pts, uv, layer, sh, gl_, ch);
    });
  }
  return { P: new Int16Array(P), C: new Uint8Array(C), I: new Uint32Array(I) };
}

// ---- shaders ----
const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "c"); gl.bindAttribLocation(p, 2, "s"); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
const blocks = program(`in vec4 p;in vec4 c;in vec4 s;uniform mat4 m;uniform mat3 R;uniform vec3 o,eye;out vec3 t;out vec3 l;out float d;
void main(){vec3 w=R*p.xyz/16.+o;t=vec3(c.xy/(16.*(1.+c.w)),c.z);l=s.xyz;d=distance(w,eye);gl_Position=m*vec4(w,1.);}`,
`precision highp sampler2DArray;in vec3 t;in vec3 l;in float d;uniform sampler2DArray a;uniform vec3 sun,haze,lamp;uniform vec2 fog;uniform float lift;out vec4 r;
void main(){vec4 c=texture(a,vec3(t.xy,floor(t.z+.5)));if(c.a<.5)discard;vec3 q=max(sun*l.x,mix(lamp,vec3(lamp.z*.7,lamp.y*1.1,lamp.x),l.z)*l.y*l.y);q=max(q,vec3(l.y>.99?1.:0.));r=vec4(mix(c.rgb*(q+lift),haze,smoothstep(fog.x,fog.y,d)*(l.y>.99?.6:1.)),1.);}`);
const heaven = program(`in vec4 p;out vec2 n;void main(){n=p.xy;gl_Position=vec4(p.xy,.9999,1.);}`,
`in vec2 n;uniform vec3 X,Y,Z,top,haze,sd,su,sr,glow;uniform vec4 k;out vec4 r;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
void main(){vec3 d=normalize(X*(n.x-k.z)*k.x+Y*(n.y-k.w)*k.y-Z);vec3 c=mix(haze,top,smoothstep(-.04,.44,d.y));float f=max(dot(d,sd),0.);c+=glow*pow(f,5.)*.75;
vec2 g=floor(vec2(atan(d.x,d.z)*64.,d.y*90.));float st=step(.988,h(g))*smoothstep(.02,.3,d.y);c+=st*(1.-clamp(top.b*1.6,0.,1.))*vec3(.9,.95,1.);
vec2 e=vec2(dot(d,sr),dot(d,su))/max(f,.001);float b=max(abs(e.x),abs(e.y));if(f>0.&&b<.075)c=mix(vec3(1.,.97,.8),vec3(.9,.93,1.),step(top.b,.4));else if(f>0.&&b<.1)c+=.10;r=vec4(c,1.);}`);

function upload(m) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const b = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER, b[0]); gl.bufferData(gl.ARRAY_BUFFER, m.P, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, m.P instanceof Float32Array ? gl.FLOAT : gl.SHORT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b[1]); gl.bufferData(gl.ARRAY_BUFFER, m.C, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, 4);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  return { vao, n: m.I.length, free() { gl.deleteVertexArray(vao); b.forEach(x => gl.deleteBuffer(x)); } };
}

// ---- the places ----
const isle = new Grid([-94, 38, -84], [162, 54, 138]);
{ const raw = Uint8Array.from(atob(ISLAND.data), c => c.charCodeAt(0)), s = new Int8Array(raw.buffer); for (let i = 0; i < raw.length; i += 4) { const [n, a, h] = ISLAND.blocks[raw[i + 3]]; isle.put(s[i], raw[i + 1], s[i + 2], n, a, h); } }
const GY = -150, wild = new Grid([-96, GY, -10], [192, 46, 190]);
wild.sparse = true; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const hill = (x, z) => { const far = Math.min(1, Math.max(0, (z - 95) / 60)), wide = Math.min(1, Math.abs(x) / 90); return Math.round(12 + Math.sin(x * .045 + 1) * 2.4 + Math.sin(z * .06) * 2 + Math.sin((x + z) * .11) * 1.1 + Math.sin(x * .19 - z * .13) * .7 + far * far * (9 + Math.sin(x * .07) * 8 + Math.sin(x * .16 + 2) * 4) + wide * wide * 7 - 8.5 * Math.exp(-((x + 30) ** 2 / 420 + (z - 88) ** 2 / 560))); };
const SEA = 9, hut = [13, 98], flatY = hill(...hut);
const land = (x, z) => { const d = Math.max(Math.abs(x - hut[0]), Math.abs(z - hut[1])); return d < 8 ? flatY : d < 13 ? Math.round(flatY + (hill(x, z) - flatY) * (d - 7) / 6) : hill(x, z); };
for (let x = -96; x < 96; x++) for (let z = -10; z < 180; z++) {
  const h = land(x, z), peak = h > 27, shore = h <= SEA + 1;
  for (let y = Math.max(0, h - 5); y <= h; y++) wild.put(x, GY + y, z, peak ? "stone" : y === h ? (shore ? "sand" : "grass_block") : y > h - 3 ? (shore ? "sand" : "dirt") : "stone");
  for (let y = h + 1; y <= SEA; y++) wild.put(x, GY + y, z, "water", "y", 5);
  if (!shore && !peak && Math.max(Math.abs(x - hut[0]), Math.abs(z - hut[1])) > 5) { const k = rnd(); if (k < .13) wild.put(x, GY + h + 1, z, "short_grass", "y", 1); else if (k < .145) wild.put(x, GY + h + 1, z, ["poppy", "oxeye_daisy", "cornflower"][rnd() * 3 | 0], "y", 1); }
}
const oak = (x, z, t) => { const g = GY + land(x, z); if (g - GY <= SEA + 1) return; for (let dy = t - 3; dy <= t + 1; dy++) { const r = dy > t - 1 ? 1 : 2; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) < r * 2 || rnd() > .5 && dy < t) wild.put(x + a, g + dy, z + b, "oak_leaves"); } for (let i = 1; i <= t - 1; i++) wild.put(x, g + i, z, "oak_log"); };
for (let i = 0; i < 120; i++) { const x = (rnd() * 180 - 90) | 0, z = (rnd() * 150 + 14) | 0; if (Math.max(Math.abs(x - hut[0]), Math.abs(z - hut[1])) > 9 && !(Math.abs(x) < 12 && z < 86)) oak(x, z, 5 + (rnd() * 3 | 0)); }
{ // somebody already lives here
  const [cx, cz] = hut, g = GY + flatY;
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) { const wall = Math.abs(x) === 4 || Math.abs(z) === 3, post = Math.abs(x) === 4 && Math.abs(z) === 3; wild.put(cx + x, g, cz + z, wall ? "cobblestone" : "spruce_planks"); for (let y = 1; y <= 3; y++) if (wall) wild.put(cx + x, g + y, cz + z, post ? "spruce_log" : y === 1 ? "cobblestone" : y === 2 && (x === -2 || x === 2) && z ? "glass" : "oak_planks"); }
  for (let y = 1; y <= 2; y++) wild.d[cx - wild.o[0] + 192 * (cz - 3 - wild.o[2] + 190 * (g + y - GY))] = 0;
  for (let i = 0; i <= 4; i++) for (let x = -5; x <= 5; x++) for (const s of [-1, 1]) wild.put(cx + x, g + 4 + i, cz + s * (4 - i), "spruce_planks");
  for (let i = 0; i < 3; i++) for (let z = -3 + i + 1; z <= 3 - i - 1; z++) for (const x of [-4, 4]) wild.put(cx + x, g + 4 + i, cz + z, "oak_planks");
  for (const [x, z] of [[-2, -5], [2, -5], [-7, -7], [7, -7]]) { wild.put(cx + x, g + 1, cz + z, "spruce_fence", "y", 2); wild.put(cx + x, g + 2, cz + z, "lantern", "y", 3); }
  wild.put(cx, g + 2, cz, "glowstone"); wild.put(cx + 3, g + 1, cz - 4, "chest");
  for (let z = 4; z < 11; z++) wild.put(cx + (z > 7 ? 1 : 0), GY + land(cx, cz - z), cz - z, "dirt_path");
}
const puffs = (y, hole) => { const g = new Grid([-30, y, -26], [60, 1, 60]); for (let x = -30; x < 30; x++) for (let z = -26; z < 34; z++) { const n = Math.sin(x * .55 + y) + Math.sin(z * .47 + x * .22) + Math.sin((x - z) * .31 + y * 2) + rnd() * .5; if (n > 1.5 && !(hole && Math.hypot(x, z - 5) < 2)) g.put(x, y, z, "cloud"); } return mesh(g, { scale: [8, 4, 8], light: false }); };

const things = { isle: upload(mesh(isle)), wild: null, clouds: [] };
const tiles = gl.createTexture(); let ready = false;
const put = px => {
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tiles); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 32, 32, TILES.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LOD, 4);
  ready = true; kick(); };
{ // the page's own sheet, with the game's textures laid over it as soon as they're in; the page waits a moment for them so the look doesn't jump
  const own = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = "tiles.png"; });
  const game = Promise.allSettled(TILES.src.map(s => s ? GameTex.face(s) : Promise.reject()));
  const build = async faces => {
    const c = document.createElement("canvas"); c.width = 32; c.height = 32 * TILES.n; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(await own, 0, 0);
    faces?.forEach((f, i) => { if (f.status === "fulfilled") { g.clearRect(0, i * 32, 32, 32); g.drawImage(f.value, 0, i * 32, 32, 32); } });
    const d = g.getImageData(0, 0, 32, 32 * TILES.n).data;
    for (let i = 0; i < TILES.n; i++) { let n = 0; const s = [0, 0, 0], a = i * 4096; for (let k = a; k < a + 4096; k += 4) if (d[k + 3] > 128) { n++; for (let e = 0; e < 3; e++) s[e] += d[k + e]; } if (n && n < 1024) for (let k = a; k < a + 4096; k += 4) if (d[k + 3] <= 128) for (let e = 0; e < 3; e++) d[k + e] = s[e] / n; } // so far-off edges don't go dark
    for (const n in TILES.items) { const l = TILES.items[n][0]; let h = ""; for (let y = 0; y < 32; y++) { let v = 0; for (let x = 0; x < 32; x++) if (d[(l * 1024 + y * 32 + x) * 4 + 3] > 128) v |= 1 << x; h += (v >>> 0).toString(16).padStart(8, "0"); } TILES.items[n][1] = h; delete drops[n]; }
    put(new Uint8Array(d.buffer));
  };
  let late = 0; const wait = setTimeout(() => { late = 1; build(); }, 2500); game.then(f => { clearTimeout(wait); return build(f); }).catch(() => late || build()); }
const LOGO = { gold: "gold_block", diamond: "diamond_block", amethyst: "amethyst_block", copper: "copper_block", stone: "cobblestone", emerald: "emerald_block" };
things.clouds = [[puffs(4, true), 0], [puffs(-9), 1], [puffs(-22), 2]].map(([m, i]) => ({ ...upload(m), i }));
// the ground is a long way down, so it is built after the first picture is up
setTimeout(() => { things.wild = upload(mesh(wild)); kick(); }, 60);
const tri = gl.createVertexArray(); gl.bindVertexArray(tri); { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array([-1, -1, 0, 0, 3, -1, 0, 0, -1, 3, 0, 0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0); } gl.bindVertexArray(null);

// ---- items and people ----
/** An item with a pixel of thickness, the way it looks when you drop it. */
function solidItem(name) {
  const [layer, hex] = TILES.items[name], on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && (parseInt(hex.substr(y * 8, 8), 16) >> x & 1), P = [], C = [], I = [];
  const q = (pts, uv, sh) => { const n = P.length / 4; pts.forEach((p, i) => { P.push(p[0] / 2 - 8, 8 - p[1] / 2, p[2], 0); C.push(uv[i][0], uv[i][1], layer, 1, sh * 255, 0, 0, 0); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const all = [[0, 32], [32, 32], [32, 0], [0, 0]]; q(all.map(p => [...p, .5]), all, 1); q(all.map(p => [...p, -.5]), all, .86);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (on(x, y)) for (const [a, b, e, sh] of [[-1, 0, [[x, y], [x, y + 1]], .7], [1, 0, [[x + 1, y], [x + 1, y + 1]], .7], [0, -1, [[x, y], [x + 1, y]], .95], [0, 1, [[x, y + 1], [x + 1, y + 1]], .5]]) if (!on(x + a, y + b)) {
    const u = [x + (a < 0 ? 0 : a > 0 ? 1 : 0), y]; // the middle of the pixel can't be named in whole numbers, so use its own edge
    const uv = a ? [[x, y], [x, y + 1], [x + 1, y + 1], [x + 1, y]] : [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; q([[...e[0], .5], [...e[1], .5], [...e[1], -.5], [...e[0], -.5]], uv, sh); }
  return upload({ P: new Float32Array(P), C: new Uint8Array(C), I: new Uint32Array(I) });
}
/** One part of a body with the joint at 0,0,0. */
function limb(p, at) {
  const [w, h, d] = p.size, P = [], C = [], I = [], lo = at, hi = [at[0] + w, at[1] + h, at[2] + d];
  F.forEach(([ax, sg, ua, va, base], fi) => { const [l, u, v, a, b] = p.f[fi], n = P.length / 4, flip = fi === 0 || fi === 5;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = [0, 0, 0]; q[ax] = sg > 0 ? hi[ax] : lo[ax]; q[ua] = i ? hi[ua] : lo[ua]; q[va] = j ? hi[va] : lo[va]; P.push(...q, 0); C.push(u + (flip ? 1 - i : i) * a, v + (fi === 2 ? j : 1 - j) * b, l, 0, (.3 + base * .7) * 255, 0, 0, 0); }
    I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
  return upload({ P: new Float32Array(P), C: new Uint8Array(C), I: new Uint32Array(I) });
}
const bodies = {}, drops = {};
const drop = n => drops[n] ??= solidItem(n);
function body(n) { if (bodies[n]) return bodies[n]; const s = TILES.skins[n], a = s.arm.size[0], l = s.leg.size[0]; return bodies[n] = { head: limb(s.head, [-4, 0, -4]), body: limb(s.body, [-4, -12, -2]), armR: limb(s.arm, [-a, -10, -s.arm.size[2] / 2]), armL: limb(s.arm, [0, -10, -s.arm.size[2] / 2]), leg: limb(s.leg, [-l / 2, -12, -s.leg.size[2] / 2]), thin: a < 4 }; }
const RX = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)], RY = a => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)], RZ = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const M = (a, b) => { const o = Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; }, V3 = (m, v) => [0, 1, 2].map(r => m[r] * v[0] + m[3 + r] * v[1] + m[6 + r] * v[2]);

// ---- block lettering, made from whatever the server is called ----
let logo = null;
function setLogo(text, mat) {
  const U = 10, words = text.toUpperCase().replace(/[^A-Z0-9 !'&.-]/g, "").trim().split(/\s+/).slice(0, 5), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  const lines = []; for (const w of words) { const l = lines.at(-1); if (l && (l + " " + w).length <= 7) lines[lines.length - 1] = l + " " + w; else lines.push(w); }
  const rows = lines.slice(0, 3).map(t => {
    x.font = "186.667px Pixel"; c.width = Math.ceil(x.measureText(t).width) + 40; c.height = 220; x.font = "186.667px Pixel"; x.textBaseline = "alphabetic"; x.fillText(t, 0, 180);
    const d = x.getImageData(0, 0, c.width, c.height).data, W = Math.ceil(c.width / U), on = []; let a = 1e9, b = -1, lo = 1e9, hi = -1;
    for (let j = 0; j < 22; j++) for (let i = 0; i < W; i++) if (d[((j * U + 5) * c.width + i * U + 5) * 4 + 3] > 127) { on.push([i, j]); a = Math.min(a, i); b = Math.max(b, i); lo = Math.min(lo, j); hi = Math.max(hi, j); }
    return { on, a, b, lo, hi };
  }).filter(r => r.b >= 0);
  if (!rows.length) return;
  const w = Math.max(...rows.map(r => r.b - r.a + 1)), h = rows.reduce((s, r) => s + r.hi - r.lo + 3, -2), g = new Grid([0, 0, 0], [w, h, 3]);
  let y = h; for (const r of rows) { const pad = (w - (r.b - r.a + 1)) >> 1; for (const [i, j] of r.on) for (let k = 0; k < 3; k++) g.put(i - r.a + pad, y - 1 - (j - r.lo), k, k === 2 ? LOGO[mat] || LOGO.gold : "polished_blackstone"); y -= r.hi - r.lo + 3; }
  logo?.free(); logo = { ...upload(mesh(g, { light: false })), w, h }; kick();
}

// ---- where the camera goes ----
// eye, looking at, and which side of the screen the words are on
const KEYS = {
  title: { e: [46, 92, 76], t: [6, 72, 0], side: 0 }, sell: { e: [17, 77, 6], t: [0, 78, -21], side: -1 }, crates: { e: [-3.2, 69, 10.6], t: [-11, 66.9, 3.6], side: 1, near: 1 }, wheel: { e: [1.5, 73, 8], t: [-20, 71.6, 11.6], side: -1, near: 1 },
  knight: { e: [-61.5, 67.2, 4.6], t: [-72.4, 68.6, 0], side: 1, near: 1 }, king: { e: [31, 76, -56], t: [16, 67.6, -70], side: -1 }, market: { e: [10, 75, 17], t: [0, 69.4, 0], side: 1 },
  afk: { e: [44, 76.5, 11], t: [56, 71.5, 0], side: 1 }, jump: { e: [0, 68.6, 39], t: [0, 58.6, 60], side: -1 }, join: { e: [-3, GY + flatY + 7.5, 62], t: [8, GY + flatY + 4.2, 98], side: -1 }
};
// item, x, y, z, size
const HANG = {
  sell: [["diamond", 7, 80.5, -9, 1.7], ["netherite_scrap", 10.5, 78, -8.5, 1.7], ["iron_ingot", 3.5, 77.6, -8, 1.6], ["emerald", 0, 80.2, -9.5, 1.6], ["gold_ingot", 13, 80.8, -9.5, 1.6]],
  crates: [["diamond_pickaxe", -7.5, 68.3, 8.5, .95], ["elytra", -10.5, 68.3, 4.5, .95], ["netherite_sword", -10.5, 68.5, -3.5, 1.1]],
  wheel: [["netherite_pickaxe", -15.5, 77, 4.6, 1.8], ["netherite_sword", -15.5, 77, 17.6, 1.8]],
  king: [["golden_helmet", 16.5, 71.6, -69.5, 2.2]],
  market: [["totem_of_undying", -2.2, 73.2, 1.5, 1.4], ["elytra", .5, 74.4, .5, 1.5], ["enchanted_book", 3.2, 73.2, 1.5, 1.4], ["golden_apple", 1.8, 72.2, 3, 1.1], ["diamond_helmet", -1, 72, 3.2, 1.1]],
  afk: [["amethyst_shard", 53.6, 71.2, 2.2, 1.6], ["amethyst_shard", 57.6, 72.4, 1.6, 1.4], ["amethyst_shard", 55.4, 73.6, -.6, 1.7]]
};
const TUMBLE = ["diamond", "netherite_sword", "golden_apple", "ender_pearl", "water_bucket", "bread", "totem_of_undying", "experience_bottle", "gold_ingot", "trial_key", "feather", "diamond_pickaxe", "enchanted_book", "emerald", "golden_carrot", "bow", "name_tag", "nether_star", "blaze_rod", "ominous_trial_key"];
// who stands where: skin, x, y, z, facing, size
const FOLK = [["knight", -72, 65, 0, 1.25, 2.6, "boss"], ["steve", 16.5, 68, -69.2, .75, 1, "crown"], ["alex", 20.4, 66, -65.4, -2.35, 1, "chase"], ["steve", -19.5, 67, -6.5, Math.PI / 2, 1, "still"], ["alex", -19.5, 67, -9.5, Math.PI / 2, 1, "still"], ["steve", -19.5, 67, -12.5, Math.PI / 2, 1, "still"], ["alex", -19.5, 67, -15.5, Math.PI / 2, 1, "still"]];
let order = Object.keys(KEYS), u = 0, su = 0, mode = "day", gameTime = 6000, look = [0, 0], want = [0, 0], shift = [0, 0], dirty = true, running = false, shown = true;
const lerp = (a, b, f) => a + (b - a) * f, L3 = (a, b, f) => a.map((v, i) => lerp(v, b[i], f)), ease = f => f * f * (3 - 2 * f);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function camera(s, ms, asp) {
  const i = Math.min(order.length - 1, Math.floor(s)), j = Math.min(order.length - 1, i + 1), A = KEYS[order[i]], B = KEYS[order[j]]; let f = s - i, e, t;
  const tall = Math.max(1, 1.25 / asp), reach = (k, n) => { const d = sub(k.e, k.t), q = n === "title" ? Math.min(1.75, Math.max(1, 1.5 / asp)) : n === "join" || n === "jump" || k.near ? 1 : lerp(1, Math.min(tall, 1.7), .8); return k.t.map((v, c) => v + d[c] * q); };
  if (order[j] === "join" && order[i] !== "join") { // off the edge and down
    const from = reach(A, order[i]), out = ease(Math.min(1, f / .13)), down = ease(Math.max(0, Math.min(1, (f - .07) / .9))), level = ease(Math.max(0, (f - .74) / .26)), end = KEYS.join;
    const dive = norm([0, -1.1, .62]), d0 = norm(sub(A.t, A.e)), d1 = norm(sub(end.t, end.e)), d = norm(L3(L3(d0, dive, out), d1, level));
    e = [lerp(from[0], end.e[0], down), lerp(from[1] + Math.sin(out * Math.PI) * 1.5, end.e[1], down), lerp(from[2], 58, out)]; e[2] = lerp(e[2], end.e[2], level); t = e.map((v, c) => v + d[c] * 30);
    return { e, t, side: lerp(A.side * (1 - out), end.side, level), n: f > .5 ? "join" : order[i], fall: Math.sin(Math.min(1, Math.max(0, (f - .07) / .75)) * Math.PI) };
  }
  f = ease(Math.max(0, Math.min(1, (f - .2) / .6)));
  e = L3(reach(A, order[i]), reach(B, order[j]), f); t = L3(A.t, B.t, f); if (order[i] !== "title") { const far = Math.hypot(...sub(A.e, B.e)); e[1] += Math.sin(f * Math.PI) * Math.max(0, far - 18) * .32; }
  if (order[i] === "title") { const a = calm.matches ? 0 : Math.sin(ms / 16000) * .55 * (1 - f), d = sub(e, t), c = Math.cos(a), n = Math.sin(a); e = [t[0] + d[0] * c + d[2] * n, e[1], t[2] - d[0] * n + d[2] * c]; }
  return { e, t, side: lerp(A.side, B.side, f), n: f > .5 ? order[j] : order[i], fall: 0 };
}

// ---- light through the day ----
const DAY = [ // time, zenith, horizon, sunlight, glow round the sun
  [0, [.36, .52, .86], [1, .8, .62], [1, .88, .76], [.9, .45, .15]], [1500, [.35, .58, .98], [.76, .87, 1], [1.02, 1, .96], [.2, .16, .08]], [10500, [.35, .58, .98], [.76, .87, 1], [1.02, 1, .96], [.2, .16, .08]], [12300, [.15, .26, .6], [.9, .66, .6], [1.04, .82, .66], [1, .5, .1]], [13500, [.04, .06, .17], [.2, .19, .36], [.34, .38, .6], [.1, .06, .1]], [22300, [.03, .05, .14], [.13, .16, .32], [.3, .35, .58], [.05, .06, .1]], [24000, [.36, .52, .86], [1, .8, .62], [1, .88, .76], [.9, .45, .15]]];
function day(t) { const i = Math.max(1, DAY.findIndex(k => k[0] >= t)), a = DAY[i - 1], b = DAY[i], f = (t - a[0]) / (b[0] - a[0] || 1); return [1, 2, 3, 4].map(n => L3(a[n], b[n], f)); }
const clock = () => mode === "day" ? 5200 : mode === "sunset" ? 12050 : mode === "night" ? 17000 : gameTime;

const persp = (f, asp, n, r, X, Y, Z, e, sx, sy) => { const A = (r + n) / (n - r), B = 2 * r * n / (n - r), x = [...X, -dot(X, e)], y = [...Y, -dot(Y, e)], z = [...Z, -dot(Z, e)], m = new Float32Array(16); for (let i = 0; i < 4; i++) { m[i * 4] = x[i] * f / asp - z[i] * sx; m[i * 4 + 1] = y[i] * f - z[i] * sy; m[i * 4 + 2] = z[i] * A + (i === 3 ? B : 0); m[i * 4 + 3] = -z[i]; } return m; };
const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
let last = 0, slow = 0, ratio = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.75 : 2);
function frame(ms) {
  running = false;
  const real = last ? (ms - last) / 1000 : .016, dt = Math.min(.12, real); if (last && ms - last > 45 && ms - last < 400) slow++; else slow = Math.max(0, slow - .2); last = ms;
  if (slow > 25 && ratio > .8) { ratio *= .75; slow = 0; } // keep weaker phones smooth
  su = calm.matches ? Math.round(u) : su + (u - su) * (1 - Math.exp(-7 * Math.min(.6, real)));
  look = look.map((v, i) => v + (want[i] - v) * Math.min(1, dt * 4));
  const w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * ratio), H = Math.round(h * ratio), asp = w / h, wide = w > 860;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = camera(su, ms, asp), [top, haze, sun, glow] = day(clock()), T = clock();
  let d = norm(sub(c.t, c.e)); const yaw = look[0] * .22, ca = Math.cos(yaw), sa = Math.sin(yaw); d = norm([d[0] * ca + d[2] * sa, d[1] - look[1] * .1, d[2] * ca - d[0] * sa]);
  const Z = d.map(v => -v), X = norm(cross([0, 1, 0], Z)), Y = cross(Z, X), fov = 1.02 + c.fall * .28, f = 1 / Math.tan(fov / 2);
  const shake = calm.matches ? 0 : c.fall * .05, e = [c.e[0] + Math.sin(ms / 37) * shake, c.e[1] + Math.sin(ms / 29) * shake, c.e[2]];
  // slide the picture away from the words
  const sx = wide ? -c.side * .3 : 0, sy = wide ? 0 : c.n === "title" ? .1 : .34 * (1 - c.fall); shift = shift.map((v, i) => v + ([sx, sy][i] - v) * (last ? Math.min(1, dt * 5) : 1));
  const m = persp(f, asp, .15, 900, X, Y, Z, e, ...shift);
  const ang = (T - 6000) / 24000 * Math.PI * 2, nt = T > 12900 && T < 23100, sa_ = nt ? ang + Math.PI : ang, sd = norm([-Math.sin(sa_) * .92, Math.cos(sa_) * .9 + .12, .38]), sr = norm(cross(sd, [0, 0, 1])), sU = cross(sr, sd);
  gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST);
  gl.useProgram(heaven.p); let q = heaven.u; gl.uniform3fv(q.X, X); gl.uniform3fv(q.Y, Y); gl.uniform3fv(q.Z, Z); gl.uniform3fv(q.top, top); gl.uniform3fv(q.haze, haze); gl.uniform3fv(q.sd, sd); gl.uniform3fv(q.su, sU); gl.uniform3fv(q.sr, sr); gl.uniform3fv(q.glow, glow); gl.uniform4f(q.k, asp / f, 1 / f, shift[0], shift[1]); gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (!ready) { if (shown) kick(); return; } // the pictures are still on their way
  gl.useProgram(blocks.p); q = blocks.u; gl.uniformMatrix4fv(q.m, false, m); gl.uniform3fv(q.eye, e); gl.uniform3fv(q.sun, sun); gl.uniform3fv(q.haze, haze); const night = sun[2] < .8 ? 1 : .35; gl.uniform3f(q.lamp, 1.25 * night, .82 * night, .42 * night); gl.uniform1f(q.lift, .03);
  const low = Math.max(0, Math.min(1, (20 - e[1]) / 130)); gl.uniform2f(q.fog, lerp(wide ? 170 : 230, 62, low), lerp(wide ? 420 : 480, 128, low));
  gl.uniform3f(q.o, 0, 0, 0); gl.uniformMatrix3fv(q.R, false, ONE);
  if (e[1] > -90) { gl.bindVertexArray(things.isle.vao); gl.drawElements(gl.TRIANGLES, things.isle.n, gl.UNSIGNED_INT, 0); }
  if (things.wild) { gl.bindVertexArray(things.wild.vao); gl.drawElements(gl.TRIANGLES, things.wild.n, gl.UNSIGNED_INT, 0); }
  // items turn slowly and bob, like dropped ones
  const show = (v, R, o) => { gl.uniformMatrix3fv(q.R, false, R); gl.uniform3fv(q.o, o); gl.bindVertexArray(v.vao); gl.drawElements(gl.TRIANGLES, v.n, gl.UNSIGNED_INT, 0); }, big = (R, n) => R.map(v => v * n), tm = calm.matches ? 900 : ms;
  gl.uniform1f(q.lift, .16);
  if (e[1] > 20) for (const k in HANG) if (order.includes(k) && Math.hypot(...sub(KEYS[k].t, e)) < 75) HANG[k].forEach(([n, x, y, z, s], i) => show(drop(n), big(RY(tm / 1500 + i * 1.3), s), [x, y + Math.sin(tm / 620 + i * 1.7) * .16, z]));
  if (c.fall > .12) TUMBLE.forEach((n, i) => { // and some fall with you
    const a = i * 2.4, r = 2.6 + i % 4 * 1.3, up = ((i * 37 % 100) / 100 * 26 + tm / 700 * (1 + i % 3 * .4) + e[1] * .16) % 26 - 24; show(drop(n), big(M(RY(tm / 900 + i), RX(tm / 1300 * (i % 2 ? 1 : -1) + i)), 1.7), [e[0] + Math.cos(a) * r, e[1] + up, e[2] + 2 + Math.sin(a) * r]); });
  gl.uniform1f(q.lift, .06);
  if (e[1] > 20) for (const [skin, x, y, z, face, size, act] of FOLK) {
    if (Math.hypot(x - e[0], z - e[2]) > 80) continue;
    gl.uniform1f(q.lift, act === "boss" ? .3 : .06); const b = body(skin), R = RY(face + (act === "boss" ? Math.sin(tm / 1900) * .25 : act === "crown" ? Math.sin(tm / 800) * .3 : 0)), s = size * .9375, hop = act === "chase" ? Math.abs(Math.sin(tm / 260)) * .5 : 0, at = (v, r = R) => { const w = V3(R, v.map(n => n * s / 16)); return [x + w[0], y + hop + w[1], z + w[2]]; }, part = (v, r, p) => show(v, big(M(R, r), s), at(p));
    const sw = act === "chase" ? Math.sin(tm / 170) * .8 : 0, br = act === "still" ? 0 : Math.sin(tm / 900) * .05, w = b.thin ? 5 : 4, lift = act === "boss" ? -1.9 + Math.sin(tm / 1100) * .45 : act === "crown" ? -2.6 + Math.sin(tm / 300) * .3 : -sw - br;
    part(b.leg, RX(sw), [-2, 12, 0]); part(b.leg, RX(-sw), [2, 12, 0]); part(b.body, ONE, [0, 24, 0]); part(b.head, act === "boss" ? RX(.18 + br) : RX(br), [0, 24, 0]);
    part(b.armR, RX(lift), [-w + (b.thin ? 1 : 0), 22, 0]); part(b.armL, act === "crown" ? RX(-2.6 - Math.sin(tm / 300) * .3) : RX(sw + br), [w - (b.thin ? 1 : 0), 22, 0]);
    if (act === "boss") { const A = RX(lift), h = V3(A, [-1, -9, 0]); show(drop("netherite_sword"), big(M(R, M(A, M(RX(Math.PI / 2 - .2), M(RY(Math.PI / 2), RZ(Math.PI * .75))))), s * 1.35), at([-w + h[0], 22 + h[1] + V3(A, [0, 0, 8])[1], h[2] + V3(A, [0, 0, 8])[2]])); }
    if (act === "still") show(drop(["gold_ingot", "netherite_sword", "blaze_rod", "diamond_sword"][Math.round((-6.5 - z) / 3)]), big(M(R, M(RX(-.5), M(RY(Math.PI / 2), RZ(0)))), s * .7), at([-6, 13, 5]));
  }
  gl.uniformMatrix3fv(q.R, false, ONE);
  gl.uniform1f(q.lift, .1); for (const k of things.clouds) { gl.uniform3f(q.o, Math.sin(ms / 60000 + k.i) * 40, 0, 0); gl.bindVertexArray(k.vao); gl.drawElements(gl.TRIANGLES, k.n, gl.UNSIGNED_INT, 0); }
  if (logo && su < 1) { // the name, hung in front of everything
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const share = wide ? Math.min(.62, 760 / w) : .86, ff = 1 / Math.tan(.35), dist = Math.max(logo.w * ff / (2 * asp * share), logo.h * ff / (2 * (wide ? .36 : .22))), up = (wide ? .5 : .44) + su * 2.6, sw = calm.matches ? 0 : Math.sin(ms / 2600) * .05, a = sw + look[0] * .25, b = -.24 + look[1] * .1;
    const cy = Math.cos(a), sy_ = Math.sin(a), cp = Math.cos(b), sp = Math.sin(b), lx = [cy, 0, -sy_], ly = [sy_ * sp, cp, cy * sp], lz = [sy_ * cp, -sp, cy * cp], mid = [logo.w / 2, logo.h / 2, 1.5], eye = mid.map((v, i) => v + lz[i] * dist);
    gl.uniformMatrix4fv(q.m, false, persp(ff, asp, 1, dist * 4, lx, ly, lz, eye, wide ? .15 : 0, up)); gl.uniform3f(q.o, 0, 0, 0); gl.uniform3f(q.sun, 1.08, 1.05, 1); gl.uniform1f(q.lift, .02); gl.uniform2f(q.fog, 9e3, 9e4);
    gl.bindVertexArray(logo.vao); gl.drawElements(gl.TRIANGLES, logo.n, gl.UNSIGNED_INT, 0);
  }
  gl.bindVertexArray(null);
  if (shown && (!calm.matches || Math.abs(su - u) > .001)) kick();
}
function kick() { if (!running && shown) { running = true; requestAnimationFrame(frame); } }
addEventListener("resize", kick);
addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !calm.matches && matchMedia("(hover: hover)").matches) want = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
document.addEventListener("visibilitychange", () => { shown = !document.hidden; last = 0; kick(); });
kick();
return { go(v) { u = v; kick(); }, stops(l) { order = l.filter(k => KEYS[k]); su = Math.min(su, order.length - 1); kick(); }, sky(m, t) { mode = m; if (t != null) gameTime = t; kick(); }, logo: setLogo, side: n => KEYS[n]?.side ?? 0 };
})();
