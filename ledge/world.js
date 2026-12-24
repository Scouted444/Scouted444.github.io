"use strict";
/* The 3D side of the site: spawn, the clouds, the wild below it and the block lettering. No libraries. */
window.World = (() => {
const cv = document.getElementById("world"), gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
if (!gl || !window.ISLAND) return null;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---- block textures, 16 by 16, painted here ----
const TILES = [], tileOf = new Map();
function paint(name, fn) {
  if (tileOf.has(name)) return tileOf.get(name);
  let s = 7; for (const c of name) s = (s * 31 + c.charCodeAt(0)) % 2147483647;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, d = new Uint8Array(1024), lo = Array.from({ length: 25 }, rnd);
  const soft = (x, y) => { x /= 4; y /= 4; const i = x | 0, j = y | 0, f = x - i, g = y - j, a = (p, q) => lo[(p % 4) + (q % 4) * 5]; return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - g) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * g; };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y, rnd, soft), i = (y * 16 + x) * 4; d[i] = Math.max(0, Math.min(255, c[0])); d[i + 1] = Math.max(0, Math.min(255, c[1])); d[i + 2] = Math.max(0, Math.min(255, c[2])); d[i + 3] = c[3] ?? 255; }
  tileOf.set(name, TILES.length); TILES.push(d); return TILES.length - 1;
}
const add = (c, v) => [c[0] + v, c[1] + v, c[2] + v], mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const grain = (c, s = 26, b = 26) => (x, y, r, q) => add(c, (r() - .5) * s + (q(x, y) - .5) * b);
const spots = (c, d, p, s = 16) => (x, y, r, q) => r() < p ? add(d, (r() - .5) * 14) : add(c, (r() - .5) * s + (q(x, y) - .5) * 20);
const bark = c => { const col = {}; return (x, y, r) => { col[x] ??= (r() - .5) * 44; const gap = x % 4 === 0 && (y + x * 3) % 7 !== 0; return add(c, col[x] + (r() - .5) * 14 - (gap ? 26 : 0)); }; };
const rings = (c, b) => (x, y, r) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return d > 7 ? add(b, (r() - .5) * 24) : add(c, (Math.floor(d) % 2 ? -20 : 6) + (r() - .5) * 12); };
const planks = c => (x, y, r) => add(c, (y % 4 === 3 ? -36 : 0) + ((x + (y >> 2) * 7) % 16 === 0 ? -30 : 0) + (r() - .5) * 16);
const metal = c => (x, y, r) => { const e = x === 0 || y === 0, f = x === 15 || y === 15, g = (x + y) % 11; return add(c, (e ? 38 : f ? -52 : x === 1 || y === 1 ? 16 : g === 3 || g === 4 ? 26 : 0) + (r() - .5) * 8); };
const gem = c => (x, y, r) => { const e = x === 0 || y === 0, f = x === 15 || y === 15, k = ((x * 5 + y * 3) % 13) < 3 ? 40 : ((x * 2 + y * 7) % 11) < 3 ? -26 : 0; return add(c, (e ? 34 : f ? -48 : k) + (r() - .5) * 10); };
const leaves = (c, b) => (x, y, r) => { const k = r(); return k < .2 ? mul(c, .42) : b && k > .86 ? add(b, (r() - .5) * 30) : add(c, (r() - .5) * 46); };
const brick = c => (x, y, r) => add(c, (y % 8 === 7 || (x + (y >> 3) * 8) % 16 === 15 ? -20 : y % 8 === 0 ? 14 : 0) + (r() - .5) * 10);
const flat = c => grain(c, 7, 5);
const sprite = (rows, ink) => (x, y) => { const k = rows[y]?.[x]; return ink[k] || [0, 0, 0, 0]; };
const flower = (...head) => { const rows = Array.from({ length: 16 }, () => "................".split("")); for (let y = 8; y < 16; y++) rows[y][7] = "s"; rows[12][8] = rows[13][6] = rows[11][6] = "s"; head.forEach((h, j) => [...h].forEach((c, i) => { if (c !== ".") rows[3 + j][4 + i] = c; })); return rows; };
const wool = (n, c) => paint(n, (x, y, r) => add(c, ((x + y) % 4 === 0 ? -14 : (x - y + 16) % 4 === 0 ? 8 : 0) + (r() - .5) * 14)), ore = (n, c) => paint(n, (x, y, r, q) => { const k = [[3, 3], [10, 2], [12, 8], [5, 9], [9, 13], [2, 13]].some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) < 2.2); return k ? add(c, (r() - .5) * 50) : stone(x, y, r, q); });
const DIRT = [134, 96, 67], GRASS = [104, 156, 62];
const dirt = spots(DIRT, [104, 72, 50], .16), stone = (x, y, r, q) => add([126, 126, 127], (r() - .5) * 12 + (q(x, y) - .5) * 54);
/** name -> [top, side, bottom] */
const MAT = {
  grass_block: () => { const t = paint("grass", grain(GRASS, 34, 26)), edge = [3, 4, 2, 3, 3, 5, 3, 2, 4, 3, 2, 3, 4, 2, 3, 4]; return [t, paint("grass_side", (x, y, r, q) => y < edge[x] ? add(GRASS, (r() - .5) * 34 - y * 4) : dirt(x, y, r, q)), paint("dirt", dirt)]; },
  dirt: () => paint("dirt", dirt), stone: () => paint("stone", stone),
  coarse_dirt: () => paint("coarse", spots([119, 85, 59], [146, 126, 108], .2)), dirt_path: () => [paint("path", grain([150, 124, 68], 22, 20)), paint("dirt", dirt), paint("dirt", dirt)],
  andesite: () => paint("andesite", spots([136, 137, 137], [164, 165, 165], .22)), tuff: () => paint("tuff", spots([108, 110, 103], [82, 86, 80], .24)), deepslate: () => paint("deepslate", (x, y, r, q) => add([78, 78, 82], (y % 5 === 0 ? -16 : 0) + (r() - .5) * 18 + (q(x, y) - .5) * 24)), calcite: () => paint("calcite", grain([222, 223, 219], 14, 22)),
  amethyst_block: () => paint("amethyst", gem([138, 100, 200])), moss_block: () => paint("moss", grain([92, 114, 46], 30, 26)), packed_mud: () => paint("mud", spots([142, 106, 79], [122, 88, 62], .16)),
  hay_block: () => [paint("hay_top", rings([190, 160, 40], [150, 116, 20])), paint("hay", (x, y, r) => y === 3 || y === 4 || y === 11 || y === 12 ? add([150, 52, 30], (r() - .5) * 20) : add([188, 154, 34], ((x * 3 + y) % 5 === 0 ? -40 : 0) + (r() - .5) * 44))],
  grass_wild: () => MAT.grass_block(), sand: () => paint("sand", grain([222, 208, 162], 14, 12)), water: () => paint("water", (x, y, r, q) => add([52, 98, 200], (q(x, y) - .5) * 60 + (y % 5 === 2 && r() > .5 ? 26 : 0))),
  spruce_planks: () => paint("spruce_planks", planks([118, 87, 52])), oak_planks: () => paint("oak_planks", planks([164, 132, 80])), warped_planks: () => paint("warped", planks([44, 108, 102])), cobble: () => paint("cobble", (x, y, r) => { const k = (x * 7 + y * 13 + (x >> 2) * 5) % 9; return add([124, 124, 124], (k < 2 ? -46 : k > 6 ? 20 : 0) + (r() - .5) * 16); }), glass: () => paint("glass", (x, y) => x % 15 === 0 || y % 15 === 0 ? [200, 230, 235] : (x + y) % 12 < 2 ? [226, 246, 250] : [150, 200, 214]),
  gold_block: () => paint("gold", metal([247, 206, 58])), raw_gold_block: () => paint("raw_gold", spots([222, 170, 48], [250, 214, 100], .3, 40)), iron_block: () => paint("iron", metal([216, 216, 216])), waxed_copper_block: () => paint("copper", metal([196, 110, 80])), waxed_oxidized_copper: () => paint("oxide", spots([84, 162, 134], [66, 138, 112], .3)), diamond_block: () => paint("diamond", gem([104, 232, 224])), emerald_block: () => paint("emerald", gem([44, 200, 88])), lapis_block: () => paint("lapis", gem([36, 72, 156])), quartz_block: () => paint("quartz", grain([236, 230, 223], 6, 8)),
  light_blue_concrete: () => paint("pale", grain([150, 236, 236], 14, 10)), dark_prismarine: () => paint("deep", spots([38, 124, 130], [28, 100, 110], .3)),
  stone_bricks: () => paint("sbrick", (x, y, r, q) => add([124, 124, 126], (y % 8 === 7 || (x + (y >> 3) * 8) % 16 === 15 ? -38 : y % 8 === 0 || (x + (y >> 3) * 8) % 16 === 0 ? 18 : 0) + (r() - .5) * 14 + (q(x, y) - .5) * 22)), mossy_stone_bricks: () => paint("mbrick", (x, y, r, q) => q(x, y) > .6 && r() > .3 ? add([92, 112, 62], (r() - .5) * 30) : add([122, 123, 122], (y % 8 === 7 || (x + (y >> 3) * 8) % 16 === 15 ? -38 : 0) + (r() - .5) * 16)),
  cobblestone: () => MAT.cobble(), polished_andesite: () => paint("pandesite", metal([140, 142, 142])), gravel: () => paint("gravel", spots([132, 126, 122], [100, 94, 92], .3, 40)),
  gold_ore: () => ore("gold_ore", [250, 214, 80]), diamond_ore: () => ore("diamond_ore", [98, 236, 230]), emerald_ore: () => ore("emerald_ore", [40, 220, 100]),
  white_wool: () => wool("wool_w", [234, 236, 236]), red_wool: () => wool("wool_r", [176, 40, 36]), light_blue_wool: () => wool("wool_b", [62, 170, 214]), yellow_wool: () => wool("wool_y", [246, 196, 44]),
  barrel: () => [paint("barrel_top", (x, y, r) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return add(d > 6 ? [92, 66, 38] : [138, 104, 62], (x % 4 === 3 ? -22 : 0) + (r() - .5) * 14); }), paint("barrel", (x, y, r) => y === 2 || y === 3 || y === 12 || y === 13 ? add([92, 90, 88], (r() - .5) * 16) : add([136, 100, 58], (x % 4 === 3 ? -30 : 0) + (r() - .5) * 16))],
  crafting_table: () => [paint("craft_top", (x, y, r) => add(x % 5 === 0 || y % 5 === 0 ? [92, 62, 34] : [178, 136, 82], (r() - .5) * 14)), paint("craft", (x, y, r) => y < 4 ? add([110, 74, 42], (r() - .5) * 14) : (x > 2 && x < 6 && y > 5 && y < 12) || (x > 9 && x < 13 && y > 6) ? add([150, 150, 154], (r() - .5) * 30) : add([164, 126, 76], (r() - .5) * 14))],
  pumpkin: () => [paint("pump_top", rings([206, 128, 30], [190, 112, 22])), paint("pump", (x, y, r) => add([222, 134, 28], (x % 4 === 0 ? -42 : 0) + (r() - .5) * 18))], campfire: () => paint("fire", (x, y, r) => y > 11 ? add([82, 56, 34], (r() - .5) * 20) : r() < .55 ? [255, 170 + r() * 70, 50] : [246, 110, 26]),
  prismarine: () => paint("prism", spots([98, 160, 150], [120, 184, 170], .25)), polished_blackstone: () => paint("black", metal([58, 52, 62])), polished_blackstone_bricks: () => paint("blackbrick", brick([54, 48, 57])), chiseled_polished_blackstone: () => paint("chisel", (x, y, r) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return add([58, 52, 62], (d > 7 ? 20 : d > 5 ? -14 : d > 4 ? 18 : d < 2 ? 30 : 0) + (r() - .5) * 8); }),
  azalea_leaves: () => paint("azalea", leaves([98, 126, 48])), flowering_azalea_leaves: () => paint("azalea_f", leaves([98, 122, 48], [206, 98, 200])), oak_leaves: () => paint("oak_leaves", leaves([66, 118, 40])),
  glowstone: () => paint("glow", spots([244, 204, 120], [255, 240, 190], .35, 40)),
  chest: () => [paint("chest_top", (x, y, r) => add([170, 118, 46], (x % 15 === 0 || y % 15 === 0 ? -80 : 0) + (r() - .5) * 14)), paint("chest", (x, y, r) => x > 6 && x < 9 && y > 4 && y < 9 ? add([210, 212, 214], (r() - .5) * 20) : add([170, 118, 46], (x % 15 === 0 || y % 15 === 0 || y === 6 ? -84 : 0) + (r() - .5) * 18))],
  ender_chest: () => [paint("ender_top", (x, y, r) => add([36, 56, 58], (x % 15 === 0 || y % 15 === 0 ? -22 : 0) + (r() - .5) * 10)), paint("ender", (x, y, r) => { const d = Math.hypot(x - 7.5, y - 7); return d < 2.6 ? add([70, 214, 158], (r() - .5) * 40) : add([36, 56, 58], (x % 15 === 0 || y % 15 === 0 || y === 5 ? -22 : 0) + (r() - .5) * 10); })],
  respawn_anchor: () => [paint("anchor_top", (x, y, r) => Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) < 5 ? add([172, 74, 250], (r() - .5) * 90) : add([44, 20, 74], (r() - .5) * 24)), paint("anchor", (x, y, r) => y > 5 && y < 11 && x % 4 > 0 ? add([252, 210, 120], (r() - .5) * 40) : add([44, 20, 74], (r() - .5) * 30))],
  lantern: () => paint("lamp", (x, y, r) => y < 3 || y > 13 ? [60, 66, 84] : add([255, 200, 104], (r() - .5) * 40)),
  short_grass: () => paint("blades", (x, y, r) => { const top = [9, 4, 12, 6, 2, 10, 5, 13, 3, 8, 6, 11, 4, 9, 7, 12][x]; return y > top && (x + y) % 3 ? add([96, 158, 58], (y - 10) * -5) : [0, 0, 0, 0]; }),
  cornflower: () => paint("cornf", sprite(flower("..bbb...", ".bbBbb..", ".bBBBb..", "..bbb...", "...s...."), { b: [82, 122, 240], B: [40, 62, 170], s: [70, 130, 46] })), azure_bluet: () => paint("bluet", sprite(flower(".ww..ww.", ".wyw.wy.", "..w.w...", "...ww...", "...wy..."), { w: [244, 246, 248], y: [244, 220, 90], s: [84, 148, 54] })), oxeye_daisy: () => paint("daisy", sprite(flower("..www...", ".wwyww..", ".wyyyw..", ".wwyww..", "..www..."), { w: [246, 246, 246], y: [244, 206, 60], s: [84, 148, 54] })), white_tulip: () => paint("tulip", sprite(flower("..w.w...", "..www...", "..www...", "..www...", "...s...."), { w: [242, 244, 246], s: [84, 148, 54] })), poppy: () => paint("poppy", sprite(flower("..rrr...", ".rrkrr..", ".rrrrr..", "..rrr...", "...s...."), { r: [224, 50, 40], k: [60, 14, 20], s: [70, 130, 46] })), amethyst_cluster: () => paint("cluster", (x, y) => { const h = [16, 16, 9, 7, 8, 5, 2, 3, 1, 4, 7, 5, 9, 8, 16, 16][x]; return y >= h ? add([176, 130, 236], x % 3 * 22 - 20) : [0, 0, 0, 0]; }),
  cloud: () => paint("cloud", () => [255, 255, 255])
};
const LOGS = { spruce_log: [[74, 54, 32], [122, 92, 56]], dark_oak_log: [[62, 48, 28], [74, 50, 26]], stripped_oak_log: [[176, 142, 88], [170, 138, 86]], oak_log: [[112, 88, 54], [170, 138, 86]], stripped_spruce_log: [[124, 96, 56], [128, 98, 58]], stripped_dark_oak_log: [[98, 76, 48], [90, 64, 38]] };
// face order: +x -x +y -y +z -z, each [layer, turned]
function faces(name, axis) {
  if (LOGS[name]) { const [b, c] = LOGS[name], s = paint(name, name.startsWith("stripped") ? (x, y, r) => add(b, (x % 5 === 0 ? -16 : 0) + (r() - .5) * 14) : bark(b)), e = paint(name + "_end", rings(c, b)); return axis === "x" ? [[e], [e], [s, 1], [s, 1], [s, 1], [s, 1]] : axis === "z" ? [[s, 1], [s, 1], [s], [s], [e], [e]] : [[s], [s], [e], [e], [s], [s]]; }
  if (name.endsWith("_fence")) name = name.startsWith("dark") ? "polished_dark" : "spruce_planks";
  if (name === "polished_dark") { const t = paint("dark_planks", planks([70, 46, 24])); return Array(6).fill([t]); }
  const m = (MAT[name] || MAT.stone)(), [t, s, b] = Array.isArray(m) ? [m[0], m[1], m[2] ?? m[0]] : [m, m, m];
  return [[s], [s], [t], [b], [s], [s]];
}

// ---- blocks to triangles ----
const F = [[0, 1, 2, 1, .72], [0, -1, 2, 1, .64], [1, 1, 0, 2, 1], [1, -1, 0, 2, .5], [2, 1, 0, 1, .86], [2, -1, 0, 1, .58]]; // axis, sign, u axis, v axis, light
class Grid {
  constructor(o, s) { this.o = o; this.s = s; this.d = new Uint8Array(s[0] * s[1] * s[2]); this.kinds = [null]; this.ids = new Map(); }
  at(x, y, z) { const [X, Y, Z] = this.s; x -= this.o[0]; y -= this.o[1]; z -= this.o[2]; return x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? 0 : this.d[x + X * (z + Z * y)]; }
  put(x, y, z, name, axis = "y", shape = 0) {
    const k = name + axis + shape; let id = this.ids.get(k);
    if (id == null) { id = this.kinds.length; this.ids.set(k, id); this.kinds.push({ name, shape, f: faces(name, axis), lamp: name === "lantern" || name === "glowstone" || name === "respawn_anchor" || name === "campfire" }); }
    const [X, Y, Z] = this.s; x -= this.o[0]; y -= this.o[1]; z -= this.o[2];
    if (x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z) this.d[x + X * (z + Z * y)] = id;
  }
  solid(x, y, z) { const i = this.at(x, y, z); return i > 0 && this.kinds[i].shape === 0; }
}
function mesh(g, { scale = [1, 1, 1], light = true } = {}) {
  const P = [], C = [], I = [], [X, Y, Z] = g.s, [ox, oy, oz] = g.o, roof = new Int16Array(X * Z).fill(-9999), lamps = [];
  if (light) for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const id = g.d[x + X * (z + Z * y)]; if (!id) continue; const k = g.kinds[id]; if (k.shape === 0) roof[x + X * z] = y + oy; if (k.lamp) lamps.push([x + ox + .5, y + oy + .5, z + oz + .5]); }
  const cover = (x, z, y) => { const i = Math.floor(x) - ox, k = Math.floor(z) - oz; return i < 0 || k < 0 || i >= X || k >= Z ? 1 : roof[i + X * k] >= y ? .56 : 1; };
  const sky = (x, y, z) => { if (!light) return 1; let s = 0; for (let i = -1.5; i < 2; i++) for (let k = -1.5; k < 2; k++) s += cover(x + i, z + k, y); return s / 16; };
  const warm = (x, y, z) => { let b = 0; for (const l of lamps) { const a = x - l[0], c = y - l[1], e = z - l[2], d = a * a + c * c + e * e; if (d < 121) b = Math.max(b, 1 - Math.sqrt(d) / 11); } return b; };
  function quad(pts, uv, layer, sh, glow) {
    const n = P.length / 4;
    for (let i = 0; i < 4; i++) { const p = pts[i]; P.push(Math.round(p[0] * scale[0] * 16), Math.round(p[1] * scale[1] * 16), Math.round(p[2] * scale[2] * 16), 0); C.push(uv[i][0], uv[i][1], layer, 0, Math.min(255, sh[i] * 255), Math.min(255, glow[i] * 255), 0, 0); }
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
    const size = k.shape === 2 ? [.25, 1, .25] : k.shape === 3 ? [.42, .56, .42] : k.shape === 4 ? [.9, .5, .9] : k.shape === 5 ? [1, .86, 1] : [1, 1, 1], off = [(1 - size[0]) / 2, 0, (1 - size[2]) / 2];
    F.forEach(([ax, sg, ua, va, base], fi) => {
      const nb = [x, y, z]; nb[ax] += sg;
      if (k.shape === 0 && g.solid(...nb) || k.shape === 5 && (fi !== 2 || g.at(...nb))) return;
      const [layer, turn] = k.f[fi], pts = [], uv = [], sh = [], gl_ = [];
      for (const [a, b] of Q) {
        const p = [0, 0, 0]; p[ax] = sg > 0 ? 1 : 0; p[ua] = a; p[va] = b;
        const v = [0, 1, 2].map(i => B[i] + off[i] + p[i] * size[i]);
        let ao = 1;
        if (light && k.shape === 0) { const t = (i, j) => { const q = nb.slice(); q[ua] += i; q[va] += j; return g.solid(...q); }, A = a ? 1 : -1, D = b ? 1 : -1, s1 = t(A, 0), s2 = t(0, D); ao = [.46, .64, .82, 1][s1 && s2 ? 0 : 3 - s1 - s2 - t(A, D)]; }
        const n = v.slice(); n[ax] += sg * .5;
        pts.push(v); uv.push(turn ? [16 * b, 16 * a] : [16 * a, 16 - 16 * b]);
        sh.push(k.lamp ? 1 : base * ao * sky(n[0], n[1], n[2])); gl_.push(k.lamp ? 1 : light ? warm(...n) * (.55 + base * .45) * (.5 + ao / 2) : 0);
      }
      quad(pts, uv, layer, sh, gl_);
    });
  }
  return { P: new Int16Array(P), C: new Uint8Array(C), I: new Uint32Array(I) };
}

// ---- shaders ----
const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "c"); gl.bindAttribLocation(p, 2, "s"); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
const blocks = program(`in vec4 p;in vec4 c;in vec4 s;uniform mat4 m;uniform vec3 o,eye;out vec3 t;out vec2 l;out float d;
void main(){vec3 w=p.xyz/16.+o;t=vec3(c.xy/16.,c.z);l=s.xy;d=distance(w,eye);gl_Position=m*vec4(w,1.);}`,
`precision highp sampler2DArray;in vec3 t;in vec2 l;in float d;uniform sampler2DArray a;uniform vec3 sun,haze,lamp;uniform vec2 fog;uniform float lift;out vec4 r;
void main(){vec4 c=texture(a,vec3(t.xy,floor(t.z+.5)));if(c.a<.5)discard;vec3 q=max(sun*l.x,lamp*l.y*l.y);q=max(q,vec3(l.y>.99?1.:0.));r=vec4(mix(c.rgb*(q+lift),haze,smoothstep(fog.x,fog.y,d)*(l.y>.99?.6:1.)),1.);}`);
const heaven = program(`in vec4 p;out vec2 n;void main(){n=p.xy;gl_Position=vec4(p.xy,.9999,1.);}`,
`in vec2 n;uniform vec3 X,Y,Z,top,haze,sd,su,sr,glow;uniform vec4 k;out vec4 r;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
void main(){vec3 d=normalize(X*(n.x-k.z)*k.x+Y*(n.y-k.w)*k.y-Z);vec3 c=mix(haze,top,smoothstep(-.04,.44,d.y));float f=max(dot(d,sd),0.);c+=glow*pow(f,5.)*.75;
vec2 g=floor(vec2(atan(d.x,d.z)*64.,d.y*90.));float st=step(.988,h(g))*smoothstep(.02,.3,d.y);c+=st*(1.-clamp(top.b*1.6,0.,1.))*vec3(.9,.95,1.);
vec2 e=vec2(dot(d,sr),dot(d,su))/max(f,.001);float b=max(abs(e.x),abs(e.y));if(f>0.&&b<.075)c=mix(vec3(1.,.97,.8),vec3(.9,.93,1.),step(top.b,.4));else if(f>0.&&b<.1)c+=.10;r=vec4(c,1.);}`);

function upload(m) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const b = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER, b[0]); gl.bufferData(gl.ARRAY_BUFFER, m.P, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b[1]); gl.bufferData(gl.ARRAY_BUFFER, m.C, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, 4);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  return { vao, n: m.I.length, free() { gl.deleteVertexArray(vao); b.forEach(x => gl.deleteBuffer(x)); } };
}

// ---- the places ----
const isle = new Grid([-46, 34, -46], [118, 56, 94]);
{ const raw = Uint8Array.from(atob(ISLAND.data), c => c.charCodeAt(0)), s = new Int8Array(raw.buffer); for (let i = 0; i < raw.length; i += 4) { const [n, a, h] = ISLAND.blocks[raw[i + 3]]; isle.put(s[i], raw[i + 1], s[i + 2], n, a, h); } }
const GY = -150, wild = new Grid([-96, GY, -10], [192, 46, 190]);
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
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
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) { const wall = Math.abs(x) === 4 || Math.abs(z) === 3, post = Math.abs(x) === 4 && Math.abs(z) === 3; wild.put(cx + x, g, cz + z, wall ? "cobble" : "spruce_planks"); for (let y = 1; y <= 3; y++) if (wall) wild.put(cx + x, g + y, cz + z, post ? "spruce_log" : y === 1 ? "cobble" : y === 2 && (x === -2 || x === 2) && z ? "glass" : "oak_planks"); }
  for (let y = 1; y <= 2; y++) wild.d[cx - wild.o[0] + 192 * (cz - 3 - wild.o[2] + 190 * (g + y - GY))] = 0;
  for (let i = 0; i <= 4; i++) for (let x = -5; x <= 5; x++) for (const s of [-1, 1]) wild.put(cx + x, g + 4 + i, cz + s * (4 - i), "spruce_planks");
  for (let i = 0; i < 3; i++) for (let z = -3 + i + 1; z <= 3 - i - 1; z++) for (const x of [-4, 4]) wild.put(cx + x, g + 4 + i, cz + z, "oak_planks");
  for (const [x, z] of [[-2, -5], [2, -5], [-7, -7], [7, -7]]) { wild.put(cx + x, g + 1, cz + z, "spruce_fence", "y", 2); wild.put(cx + x, g + 2, cz + z, "lantern", "y", 3); }
  wild.put(cx, g + 2, cz, "glowstone"); wild.put(cx + 3, g + 1, cz - 4, "chest");
  for (let z = 4; z < 11; z++) wild.put(cx + (z > 7 ? 1 : 0), GY + land(cx, cz - z), cz - z, "dirt_path");
}
const puffs = (y, hole) => { const g = new Grid([-30, y, -26], [60, 1, 60]); for (let x = -30; x < 30; x++) for (let z = -26; z < 34; z++) { const n = Math.sin(x * .55 + y) + Math.sin(z * .47 + x * .22) + Math.sin((x - z) * .31 + y * 2) + rnd() * .5; if (n > 1.5 && !(hole && Math.hypot(x, z - 5) < 2)) g.put(x, y, z, "cloud"); } return mesh(g, { scale: [8, 4, 8], light: false }); };

const things = { isle: upload(mesh(isle)), wild: null, clouds: [] };
function atlas() {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const all = new Uint8Array(1024 * TILES.length); TILES.forEach((d, i) => all.set(d, i * 1024));
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 16, 16, TILES.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, all); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LOD, 3);
}
const LOGO = { gold: "gold_block", diamond: "diamond_block", amethyst: "amethyst_block", copper: "waxed_copper_block", stone: "cobble", emerald: "emerald_block" };
for (const n of Object.values(LOGO)) faces(n, "y");
things.clouds = [[puffs(4, true), 0], [puffs(-9), 1], [puffs(-22), 2]].map(([m, i]) => ({ ...upload(m), i }));
// the ground is a long way down, so it is built after the first picture is up
setTimeout(() => { things.wild = upload(mesh(wild)); atlas(); kick(); }, 60);
atlas();
const tri = gl.createVertexArray(); gl.bindVertexArray(tri); { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array([-1, -1, 0, 0, 3, -1, 0, 0, -1, 3, 0, 0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0); } gl.bindVertexArray(null);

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
  logo?.free(); logo = { ...upload(mesh(g, { light: false })), w, h }; atlas(); kick();
}

// ---- where the camera goes ----
// eye, looking at, and which side of the screen the words are on
const KEYS = {
  title: { e: [46, 92, 76], t: [6, 72, 0], side: 0 }, sell: { e: [17, 77, 6], t: [0, 78, -21], side: -1 }, crates: { e: [-1.5, 69.4, 14], t: [-11, 66.4, 4.5], side: 1 }, market: { e: [10, 75, 17], t: [0, 69.4, 0], side: -1 },
  afk: { e: [44, 76.5, 11], t: [56, 71.5, 0], side: 1 }, jump: { e: [0, 67.7, 41], t: [0, 54, 60], side: -1 }, join: { e: [-3, GY + flatY + 7.5, 62], t: [8, GY + flatY + 4.2, 98], side: -1 }
};
let order = Object.keys(KEYS), u = 0, su = 0, mode = "day", gameTime = 6000, look = [0, 0], want = [0, 0], shift = [0, 0], dirty = true, running = false, shown = true;
const lerp = (a, b, f) => a + (b - a) * f, L3 = (a, b, f) => a.map((v, i) => lerp(v, b[i], f)), ease = f => f * f * (3 - 2 * f);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function camera(s, ms, asp) {
  const i = Math.min(order.length - 1, Math.floor(s)), j = Math.min(order.length - 1, i + 1), A = KEYS[order[i]], B = KEYS[order[j]]; let f = s - i, e, t;
  const tall = Math.max(1, 1.25 / asp), reach = (k, n) => { const d = sub(k.e, k.t), q = n === "title" ? Math.min(1.75, Math.max(1, 1.5 / asp)) : n === "join" || n === "jump" ? 1 : lerp(1, Math.min(tall, 1.7), .8); return k.t.map((v, c) => v + d[c] * q); };
  if (order[j] === "join" && order[i] !== "join") { // off the edge and down
    const from = reach(A, order[i]), out = ease(Math.min(1, f / .13)), down = ease(Math.max(0, Math.min(1, (f - .07) / .9))), level = ease(Math.max(0, (f - .74) / .26)), end = KEYS.join;
    const dive = norm([0, -1.1, .62]), d0 = norm(sub(A.t, A.e)), d1 = norm(sub(end.t, end.e)), d = norm(L3(L3(d0, dive, out), d1, level));
    e = [lerp(from[0], end.e[0], down), lerp(from[1] + Math.sin(out * Math.PI) * 1.5, end.e[1], down), lerp(from[2], 58, out)]; e[2] = lerp(e[2], end.e[2], level); t = e.map((v, c) => v + d[c] * 30);
    return { e, t, side: lerp(A.side * (1 - out), end.side, level), n: f > .5 ? "join" : order[i], fall: Math.sin(Math.min(1, Math.max(0, (f - .07) / .75)) * Math.PI) };
  }
  f = ease(Math.max(0, Math.min(1, (f - .2) / .6)));
  e = L3(reach(A, order[i]), reach(B, order[j]), f); t = L3(A.t, B.t, f);
  if (order[i] === "title") { const a = calm.matches ? 0 : Math.sin(ms / 16000) * .55 * (1 - f), d = sub(e, t), c = Math.cos(a), n = Math.sin(a); e = [t[0] + d[0] * c + d[2] * n, e[1], t[2] - d[0] * n + d[2] * c]; }
  return { e, t, side: lerp(A.side, B.side, f), n: f > .5 ? order[j] : order[i], fall: 0 };
}

// ---- light through the day ----
const DAY = [ // time, zenith, horizon, sunlight, glow round the sun
  [0, [.36, .52, .86], [1, .8, .62], [1, .88, .76], [.9, .45, .15]], [1500, [.35, .58, .98], [.76, .87, 1], [1.02, 1, .96], [.2, .16, .08]], [10500, [.35, .58, .98], [.76, .87, 1], [1.02, 1, .96], [.2, .16, .08]], [12300, [.15, .26, .6], [.9, .66, .6], [1.04, .82, .66], [1, .5, .1]], [13500, [.04, .06, .17], [.2, .19, .36], [.34, .38, .6], [.1, .06, .1]], [22300, [.03, .05, .14], [.13, .16, .32], [.3, .35, .58], [.05, .06, .1]], [24000, [.36, .52, .86], [1, .8, .62], [1, .88, .76], [.9, .45, .15]]];
function day(t) { const i = Math.max(1, DAY.findIndex(k => k[0] >= t)), a = DAY[i - 1], b = DAY[i], f = (t - a[0]) / (b[0] - a[0] || 1); return [1, 2, 3, 4].map(n => L3(a[n], b[n], f)); }
const clock = () => mode === "day" ? 5200 : mode === "sunset" ? 12050 : mode === "night" ? 17000 : gameTime;

const persp = (f, asp, n, r, X, Y, Z, e, sx, sy) => { const A = (r + n) / (n - r), B = 2 * r * n / (n - r), x = [...X, -dot(X, e)], y = [...Y, -dot(Y, e)], z = [...Z, -dot(Z, e)], m = new Float32Array(16); for (let i = 0; i < 4; i++) { m[i * 4] = x[i] * f / asp - z[i] * sx; m[i * 4 + 1] = y[i] * f - z[i] * sy; m[i * 4 + 2] = z[i] * A + (i === 3 ? B : 0); m[i * 4 + 3] = -z[i]; } return m; };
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
  gl.useProgram(blocks.p); q = blocks.u; gl.uniformMatrix4fv(q.m, false, m); gl.uniform3fv(q.eye, e); gl.uniform3fv(q.sun, sun); gl.uniform3fv(q.haze, haze); const night = sun[2] < .8 ? 1 : .35; gl.uniform3f(q.lamp, 1.25 * night, .82 * night, .42 * night); gl.uniform1f(q.lift, .03);
  const low = Math.max(0, Math.min(1, (20 - e[1]) / 130)); gl.uniform2f(q.fog, lerp(wide ? 170 : 230, 62, low), lerp(wide ? 420 : 480, 128, low));
  gl.uniform3f(q.o, 0, 0, 0);
  if (e[1] > -90) { gl.bindVertexArray(things.isle.vao); gl.drawElements(gl.TRIANGLES, things.isle.n, gl.UNSIGNED_INT, 0); }
  if (things.wild) { gl.bindVertexArray(things.wild.vao); gl.drawElements(gl.TRIANGLES, things.wild.n, gl.UNSIGNED_INT, 0); }
  gl.uniform1f(q.lift, .1); for (const k of things.clouds) { gl.uniform3f(q.o, Math.sin(ms / 60000 + k.i) * 40, 0, 0); gl.bindVertexArray(k.vao); gl.drawElements(gl.TRIANGLES, k.n, gl.UNSIGNED_INT, 0); }
  if (logo && su < 1) { // the name, hung in front of everything
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const share = wide ? Math.min(.62, 760 / w) : .86, ff = 1 / Math.tan(.35), dist = Math.max(logo.w * ff / (2 * asp * share), logo.h * ff / (2 * (wide ? .36 : .22))), up = (wide ? .5 : .56) + su * 2.6, sw = calm.matches ? 0 : Math.sin(ms / 2600) * .05, a = sw + look[0] * .25, b = -.24 + look[1] * .1;
    const cy = Math.cos(a), sy_ = Math.sin(a), cp = Math.cos(b), sp = Math.sin(b), lx = [cy, 0, -sy_], ly = [sy_ * sp, cp, cy * sp], lz = [sy_ * cp, -sp, cy * cp], mid = [logo.w / 2, logo.h / 2, 1.5], eye = mid.map((v, i) => v + lz[i] * dist);
    gl.uniformMatrix4fv(q.m, false, persp(ff, asp, 1, dist * 4, lx, ly, lz, eye, 0, up)); gl.uniform3f(q.o, 0, 0, 0); gl.uniform3f(q.sun, 1.08, 1.05, 1); gl.uniform1f(q.lift, .02); gl.uniform2f(q.fog, 9e3, 9e4);
    gl.bindVertexArray(logo.vao); gl.drawElements(gl.TRIANGLES, logo.n, gl.UNSIGNED_INT, 0);
  }
  gl.bindVertexArray(null);
  if (shown && (!calm.matches || Math.abs(su - u) > .001)) kick();
}
function kick() { if (!running && shown) { running = true; requestAnimationFrame(frame); } }
addEventListener("resize", kick);
addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !calm.matches) want = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
document.addEventListener("visibilitychange", () => { shown = !document.hidden; last = 0; kick(); });
kick();
return { go(v) { u = v; kick(); }, stops(l) { order = l.filter(k => KEYS[k]); su = Math.min(su, order.length - 1); kick(); }, sky(m, t) { mode = m; if (t != null) gameTime = t; kick(); }, logo: setLogo, side: n => KEYS[n]?.side ?? 0 };
})();
