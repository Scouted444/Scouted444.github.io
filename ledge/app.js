"use strict";
// ---- small helpers. Every bit of player text goes in as text, never as HTML. ----
const $ = s => document.querySelector(s);
function h(tag, at, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list" && k !== "form" && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  add(e, kids);
  return e;
}
function add(e, kids) { for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k)); return e; }
const unit = (v, d) => { const u = ["", "K", "M", "B", "T"]; let i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return (i ? (Math.floor(v * 100) / 100).toString() : d && v % 1 ? v.toFixed(2) : Math.floor(v).toString()) + u[i]; };
const cash = c => (c < 0 ? "-$" : "$") + unit(Math.abs(c) / 100, true);
const exact = c => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const num = n => unit(n);
const dur = s => { s = Math.max(0, Math.floor(s)); const d = Math.floor(s / 86400), hh = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return d ? `${d}d ${hh}h` : hh ? `${hh}h ${m}m` : m ? `${m}m` : `${s}s`; };
const ago = t => { const s = (Date.now() - t) / 1000; return s < 45 ? "just now" : dur(s) + " ago"; };
const left = t => dur((t - Date.now()) / 1000);
const clock = t => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const pretty = s => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

// The site can be hosted by the game server itself, or away from it with a go-between (config.js says which).
const CFG = window.LEDGE || {}, CLOUD = !!CFG.api, API = CLOUD ? CFG.api.replace(/\/+$/, "") + "/api/" : "/api/", SITE = CLOUD ? "../" : "/";
let token = null; try { token = localStorage.getItem("ledge-token"); } catch { /* private window */ }
function keep(t) { token = t; try { t ? localStorage.setItem("ledge-token", t) : localStorage.removeItem("ledge-token"); } catch { /* signed in until this tab closes */ } }
async function api(path, body) {
  let r; const headers = {}; if (token && CLOUD) headers.Authorization = "Bearer " + token; if (body) { headers["Content-Type"] = "application/json"; headers["X-Ledge"] = "1"; }
  try { r = await fetch(API + path, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers }); }
  catch { throw new Error("Can't reach the server. It may be restarting."); }
  const j = await r.json().catch(() => ({ error: "The server sent something unreadable." }));
  if (!r.ok) { const e = new Error(j.error || "That didn't work."); e.code = r.status; throw e; }
  return j;
}
let toastT;
function toast(msg, bad) { clearTimeout(toastT); $("#toast").replaceChildren(h("div", { class: bad ? "bad" : "" }, msg)); toastT = setTimeout(() => $("#toast").replaceChildren(), 4500); }
/** Runs a button's action once, showing its result. */
const act = (fn, done) => async ev => {
  ev && ev.preventDefault();
  const b = ev && (ev.submitter || ev.currentTarget);
  if (b && b.disabled) return;
  if (b && "disabled" in b) b.disabled = true;
  try { await fn(ev); if (done) toast(done); } catch (e) { toast(e.message, true); } finally { if (b && "disabled" in b) b.disabled = false; }
};
const go = p => { location.hash = "#/" + p; };

// ---- item pictures ----
const TEX = "https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@26.3/assets/minecraft/textures/";
const good = new Map();
function shapes(id) {
  const o = ["item/" + id, "block/" + id, "block/" + id + "_front", "block/" + id + "_side", "block/" + id + "_top"];
  const base = id.replace(/^(waxed|infested)_/, ""), cut = base.replace(/_(slab|stairs|wall|fence_gate|fence|button|pressure_plate|carpet)$/, "");
  if (cut !== base && !/carpet$/.test(id)) o.unshift("block/" + cut + "_planks"); if (cut !== base) o.unshift("block/" + cut, "block/" + cut + "s");
  if (cut !== id) o.push("block/" + cut, "block/" + cut + "s", "block/" + cut + "_planks", "block/" + cut + "_wool");
  const own = { snow_block: "block/snow", magma_block: "block/magma", crossbow: "item/crossbow_standby", compass: "item/compass_00", clock: "item/clock_00", tipped_arrow: "item/tipped_arrow_base", chest: "block/oak_planks", smooth_stone_slab: "block/smooth_stone", enchanted_golden_apple: "item/golden_apple", spawner: "block/spawner", glass_pane: "block/glass", crafting_table: "block/crafting_table_front" }[id];
  if (id.endsWith("_bed") || id.endsWith("_carpet")) o.unshift("block/" + id.replace(/_(bed|carpet)$/, "_wool"));
  if (own) o.unshift(own);
  if (id.endsWith("_wood") || id.endsWith("_hyphae")) o.unshift("block/" + id.replace("_wood", "_log").replace("_hyphae", "_stem"));
  return [...new Set(o)];
}
const word = id => h("span", { class: "word" }, id.split("_").map(w => w[0]).join("").slice(0, 3).toUpperCase());
function pic(id) {
  if (good.get(id) === null) return word(id);
  const list = good.has(id) ? [good.get(id)] : shapes(id);
  let i = 0;
  const im = h("img", { alt: "", width: 40, height: 40, decoding: "async" });
  im.addEventListener("load", () => good.set(id, list[i]));
  im.addEventListener("error", () => { if (++i < list.length) im.src = TEX + list[i] + ".png"; else { good.set(id, null); im.replaceWith(word(id)); } });
  im.src = TEX + list[0] + ".png";
  return im;
}
const slot = (it, small) => h("span", { class: "slot" + (small ? " s" : "") }, it && it.id && [pic(it.id), it.ench && h("span", { class: "shine" }), it.n > 1 && h("b", {}, it.n)]);
const face = n => h("img", { class: "face", alt: "", width: 28, height: 28, loading: "lazy", src: `https://mc-heads.net/avatar/${encodeURIComponent(n)}/28` });
const person = (n, extra) => h("a", { class: "name", href: "#/player/" + encodeURIComponent(n) }, face(n), n, extra);

const about = it => [h("div", {}, h("strong", {}, it.name)), it.ench && h("div", { class: "g" }, it.ench), (it.lore || []).map(l => h("div", { class: "g" }, l)), it.max && h("div", { class: "g" }, `Durability ${it.left} of ${it.max}`), it.inside && h("div", { class: "g" }, "Inside: " + it.inside.slice(0, 6).join(", ") + (it.inside.length > 6 ? ` and ${it.inside.length - 6} more` : ""))];
/** The game's tooltip, following the mouse. Touch users get the same details in the pop-up. */
function tips(el, make) {
  const t = $("#tip");
  const at = e => { const r = t.getBoundingClientRect(); t.style.left = Math.min(innerWidth - r.width - 8, e.clientX + 14) + "px"; t.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, e.clientY - 20)) + "px"; };
  el.addEventListener("pointerenter", e => { if (e.pointerType !== "mouse") return; t.replaceChildren(); add(t, [make()]); t.hidden = false; at(e); });
  el.addEventListener("pointermove", e => { if (!t.hidden) at(e); });
  el.addEventListener("pointerleave", () => { t.hidden = true; });
  return el;
}
function pop(title, ...kids) {
  const d = $("#dlg");
  $("#tip").hidden = true;
  d.replaceChildren(h("div", { class: "stack" }, h("div", { class: "row between" }, h("h2", {}, title), h("button", { onclick: () => d.close(), "aria-label": "Close" }, "Close")), ...kids));
  if (!d.open) d.showModal();
  return d;
}
$("#dlg").addEventListener("click", e => { if (e.target === $("#dlg")) $("#dlg").close(); });
const sure = (title, text, yes, fn, cls) => pop(title, h("p", {}, text), h("div", { class: "row" }, h("button", { class: cls || "stop", onclick: act(async () => { await fn(); $("#dlg").close(); }) }, yes)));

const empty = (t, s) => h("div", { class: "well" }, h("p", {}, h("strong", {}, t)), s && h("p", { class: "soft" }, s));
const choose = (opts, cur, set, label) => h("div", { class: "pick", role: "group", "aria-label": label }, opts.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(v === cur), onclick: () => set(v) }, t)));
const facts = l => h("dl", { class: "facts" }, l.filter(Boolean).map(([k, v, c]) => h("div", {}, h("dt", {}, k), h("dd", { class: c || "" }, v))));
const pager = (d, set) => { const max = Math.ceil(d.total / d.per); return max > 1 && h("div", { class: "row" }, h("button", { disabled: d.page === 0, onclick: () => set(d.page - 1) }, "Previous"), h("span", { class: "num" }, `Page ${d.page + 1} of ${max}`), h("button", { disabled: d.page + 1 >= max, onclick: () => set(d.page + 1) }, "Next")); };
const later = fn => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), 260); }; };

// ---- line chart: one series, crosshair, and the same numbers as a table ----
function chart(title, pts, fmt, o = {}) {
  const box = h("div", { class: "stack" }), W = innerWidth < 760 ? Math.max(280, innerWidth - 80) : 560, H = o.h || 190, L = 52, R = 10, T = 10, B = 24;
  const body = h("div", { class: "well chart" });
  add(box, [h("div", { class: "row between" }, h("h3", {}, title), pts.length > 1 && h("button", { class: "plain small", onclick: e => { const t = body.dataset.t = body.dataset.t ? "" : "1"; e.target.textContent = t ? "Show chart" : "Show as table"; draw(); } }, "Show as table")), body]);
  const day = pts.length && pts.at(-1)[0] - pts[0][0] > 2 * 864e5, when = t => day ? new Date(t).toLocaleDateString([], { month: "short", day: "numeric" }) : clock(t);
  function draw() {
    if (pts.length < 2) return body.replaceChildren(h("p", { class: "soft" }, "Not enough history yet. A point is added every minute."));
    if (body.dataset.t) return body.replaceChildren(h("div", { class: "wrap", style: "max-height:190px;overflow:auto" }, h("table", {}, h("tr", {}, h("th", {}, "Time"), h("th", { class: "r" }, title)), pts.toReversed().map(p => h("tr", {}, h("td", {}, (day ? when(p[0]) + " " : "") + clock(p[0])), h("td", { class: "r num" }, fmt(p[1])))))));
    let lo = o.min ?? Math.min(...pts.map(p => p[1])), hi = o.max ?? Math.max(...pts.map(p => p[1]), lo);
    if (hi - lo < (o.span || 1)) hi = lo + (o.span || 1);
    const raw = (hi - lo) / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
    lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step;
    const x = t => L + (t - pts[0][0]) / (pts.at(-1)[0] - pts[0][0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const S = (n, a, tx) => { const e = document.createElementNS("http://www.w3.org/2000/svg", n); for (const k in a) e.setAttribute(k, a[k]); if (tx != null) e.textContent = tx; return e; };
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: 0, "aria-label": `${title}: now ${fmt(pts.at(-1)[1])}, lowest ${fmt(Math.min(...pts.map(p => p[1])))}, highest ${fmt(Math.max(...pts.map(p => p[1])))}` });
    for (let v = lo; v <= hi + step / 2; v += step) svg.append(S("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }), S("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, fmt(v)));
    for (const f of [0, .5, 1]) { const t = pts[0][0] + f * (pts.at(-1)[0] - pts[0][0]); svg.append(S("text", { x: x(t), y: H - 5, "text-anchor": f === 0 ? "start" : f === 1 ? "end" : "middle" }, when(t))); }
    // leave a gap in the line where the server was off
    const usual = (pts.at(-1)[0] - pts[0][0]) / pts.length, gap = Math.max(usual * 6, 6e5);
    svg.append(S("path", { class: "ln", d: pts.map((p, i) => (i === 0 || p[0] - pts[i - 1][0] > gap ? "M" : "L") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join("") }));
    const hair = S("line", { class: "hair", y1: T, y2: H - B, visibility: "hidden" }), dot = S("circle", { class: "dot", r: 5, visibility: "hidden" });
    svg.append(hair, dot);
    let at = pts.length - 1;
    const tip = $("#tip"), show = i => {
      at = Math.max(0, Math.min(pts.length - 1, i));
      const p = pts[at], b = svg.getBoundingClientRect(), k = b.width / W;
      hair.setAttribute("x1", x(p[0])); hair.setAttribute("x2", x(p[0])); dot.setAttribute("cx", x(p[0])); dot.setAttribute("cy", y(p[1]));
      hair.setAttribute("visibility", "visible"); dot.setAttribute("visibility", "visible");
      tip.replaceChildren(h("strong", {}, fmt(p[1])), h("div", { class: "g" }, (day ? when(p[0]) + ", " : "") + clock(p[0]))); tip.hidden = false;
      const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + x(p[0]) * k + 12)) + "px"; tip.style.top = Math.max(8, b.top + y(p[1]) * k - 54) + "px";
    }, hide = () => { tip.hidden = true; hair.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); };
    svg.addEventListener("pointermove", e => { const b = svg.getBoundingClientRect(), t = (e.clientX - b.left) / b.width * W; let best = 0; pts.forEach((p, i) => { if (Math.abs(x(p[0]) - t) < Math.abs(x(pts[best][0]) - t)) best = i; }); show(best); });
    svg.addEventListener("pointerleave", hide); svg.addEventListener("blur", hide); svg.addEventListener("focus", () => svg.matches(":focus-visible") && show(at));
    svg.addEventListener("keydown", e => { if (e.key === "ArrowLeft") { show(at - 1); e.preventDefault(); } if (e.key === "ArrowRight") { show(at + 1); e.preventDefault(); } });
    body.replaceChildren(svg);
  }
  draw();
  return box;
}

// ---- the sky follows the server's clock ----
const mix = (a, b, f) => "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * f)).join() + ")";
function sky(time, storm) {
  const K = [[0, [122, 160, 224], [255, 196, 138]], [1500, [120, 167, 255], [184, 210, 255]], [10500, [120, 167, 255], [184, 210, 255]], [12600, [66, 82, 142], [246, 146, 92]], [14000, [14, 18, 42], [30, 38, 78]], [22000, [14, 18, 42], [30, 38, 78]], [24000, [122, 160, 224], [255, 196, 138]]];
  let i = K.findIndex(k => k[0] > time); if (i < 1) i = 1;
  const a = K[i - 1], b = K[i], f = (time - a[0]) / (b[0] - a[0]), st = document.documentElement.style;
  st.setProperty("--sky1", storm ? mix([72, 80, 98], [72, 80, 98], 0) : mix(a[1], b[1], f)); st.setProperty("--sky2", storm ? mix([128, 136, 150], [128, 136, 150], 0) : mix(a[2], b[2], f));
  const night = time > 12800 && time < 23200, p = night ? (time - 12800) / 10400 : ((time + 800) % 24000) / 13600, s = $("#sun");
  s.className = night ? "moon" : ""; s.hidden = !!storm;
  s.style.left = 4 + p * 92 + "%"; s.style.top = `calc(48px + ${((1 - Math.sin(p * Math.PI)) ** 2 * 80).toFixed(1)}vh)`;
  $("#stars").style.opacity = night && !storm ? .75 : 0;
}

// ---- state and routing ----
let me = null, info = null, timers = [], view = 0;
const every = (ms, fn) => { const v = view; timers.push(setInterval(() => { if (v === view && !document.hidden) Promise.resolve(fn()).catch(() => {}); }, ms)); };
const TABS = [["", "Server", "block/grass_block_side"], ["market", "Market", "item/gold_ingot"], ["orders", "Orders", "item/writable_book"], ["prices", "Prices", "item/emerald"], ["top", "Leaderboards", "item/totem_of_undying"], ["you", "You", "item/name_tag"], ["staff", "Staff", "item/iron_sword", 1], ["control", "Control room", "item/redstone", 2]];
function tabs(cur) {
  $("#tabs").replaceChildren(...TABS.filter(t => !t[3] || me && me.role >= t[3]).map(([p, n, ic]) => h("a", { href: "#/" + p, "aria-current": cur === p ? "page" : null }, h("img", { src: TEX + ic + ".png", alt: "", onerror: e => e.target.remove() }), n)));
  const c = $("#tabs [aria-current]"); if (c) $("#tabs").scrollLeft = c.offsetLeft - 60;
  $("#who").replaceChildren(me ? h("a", { class: "btn", href: "#/you" }, face(me.name), h("span", { class: "hide-s" }, me.name)) : h("a", { class: "btn", href: "#/you" }, "Sign in"));
}
async function status() { info = { players: 0, supply: 0, listings: 0, orders: 0, rules: [], max: 0, version: CFG.version, up: Date.now(), ...await api("status") }; const n = info.name || CFG.name; $("#name").textContent = n; document.title = n; sky(info.time ?? 5000, info.storm); return info; }
/** Shown wherever the server being asleep gets in the way. */
async function sleeping(say = "The server is asleep") {
  const p = CLOUD ? await api("power").catch(() => null) : null, busy = p && ["starting", "loading", "preparing", "pending", "restarting"].includes(p.state);
  return h("div", { class: "well stack" }, h("h2", {}, busy ? "The server is starting" : say), h("p", {}, busy ? "This takes a minute or two. The page updates by itself." : p?.canStart ? "It switches off when nobody's playing. Start it and it's ready in a minute or two." : "It switches off when nobody's playing." + (me ? "" : " Sign in to see if you can start it.")), p?.canStart && !busy && h("div", {}, h("button", { class: "go", onclick: act(async () => { await api("power", { action: "start" }); setTimeout(route, 1500); }, "Starting the server") }, "Start the server")));
}
let wasAsleep = null;
const watchSleep = () => every(8000, async () => { await status(); if (wasAsleep !== null && wasAsleep !== !!info.asleep) { wasAsleep = !!info.asleep; route(); } wasAsleep = !!info.asleep; });
async function whoami() { try { me = await api("whoami"); } catch (e) { if (e.code === 401) me = null; } }

const PAGES = {};
async function route() {
  const v = ++view;
  timers.forEach(clearInterval); timers = [];
  $("#tip").hidden = true; if ($("#dlg").open) $("#dlg").close();
  const [p = "", ...rest] = location.hash.replace(/^#\/?/, "").split("/").map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  tabs(p === "player" ? "" : p);
  const w = $("#win");
  w.classList.add("busy");
  const root = h("div", { class: "stack", style: "gap:26px" });
  try { await (PAGES[p] || PAGES.missing)(root, ...rest); }
  catch (e) { root.replaceChildren(e.code === 401 ? signin() : e.code === 503 && CLOUD ? await sleeping().catch(() => empty(e.message)) : empty(e.message, "Try again, or pick another page above.")); if (e.code === 503 && CLOUD) watchSleep(); }
  if (v !== view) return;
  w.classList.remove("busy");
  w.replaceChildren(root);
}
addEventListener("hashchange", () => { route(); scrollTo(0, 0); });

// ---- public pages ----
PAGES.missing = async r => { r.append(empty("There's no page here.", "Pick one of the tabs above.")); };

PAGES[""] = async r => {
  let range = "24h";
  const [s, sales, rich] = await Promise.all([status(), api("sales"), api("leaderboard?by=money")]);
  const on = h("div", { class: "stack" }), ch = h("div");
  const players = () => on.replaceChildren(h("h1", {}, info.online.length === 0 ? "Nobody's on right now" : info.online.length === 1 ? "1 player is on" : `${info.online.length} players are on`),
    info.online.length ? h("div", { class: "row", style: "gap:8px 16px" }, info.online.slice(0, 60).map(p => person(p.name))) : h("p", {}, "Join and have the nest to yourself."),
    info.address ? h("div", { class: "row" }, h("input", { class: "grow", readonly: true, value: info.address, "aria-label": "Server address", onfocus: e => e.target.select() }), h("button", { class: "go", onclick: act(async () => { try { await navigator.clipboard.writeText(info.address); } catch { const i = on.querySelector("input"); i.select(); document.execCommand("copy"); } }, "Address copied") }, "Copy address")) : null,
    h("p", { class: "soft" }, `Java Edition ${info.version}, up to ${info.max} players.`));
  const hist = async () => { const d = await api("history?range=" + range); ch.replaceChildren(h("div", { class: "stack" }, chart("Players online", d.map(p => [p[0], p[1]]), v => String(Math.round(v)), { min: 0, span: 3 }), choose([["24h", "Last day"], ["7d", "Last week"], ["30d", "Last month"]], range, v => { range = v; hist(); }, "Time range"))); };
  players(); await hist().catch(() => {});
  if (info.asleep) { on.replaceChildren(await sleeping()); add(on, [info.address && h("p", { class: "soft" }, "Address: " + info.address)]); }
  add(r, [h("div", { class: "cols" }, on, ch),
    facts([["Players so far", num(s.players)], ["Money in circulation", cash(s.supply), "money"], ["For sale", num(s.listings)], ["Open orders", num(s.orders)], s.keyall > Date.now() && ["Next key for everyone", left(s.keyall)], ["Running for", dur((Date.now() - s.up) / 1000)]]),
    h("div", { class: "cols" },
      h("section", { class: "stack" }, h("h2", {}, "Richest players"), rich.length ? h("ul", { class: "list" }, rich.slice(0, 6).map(p => h("li", {}, h("span", { class: "mid" }, person(p.name)), h("span", { class: "money num" }, cash(p.value))))) : h("p", { class: "soft" }, "Nobody has earned anything yet.")),
      h("section", { class: "stack" }, h("h2", {}, "Just sold at auction"), sales.length ? h("ul", { class: "list" }, sales.slice(0, 6).map(x => h("li", {}, slot(x, true), h("span", { class: "mid" }, x.name, h("div", { class: "soft small" }, ago(x.at))), h("span", { class: "money num" }, cash(x.price))))) : h("p", { class: "soft" }, "No sales yet. Hold an item in the game and type /ah sell."))),
    s.rules.length ? h("section", { class: "stack" }, h("h2", {}, "Rules"), h("ol", { style: "margin:0;padding-left:22px" }, s.rules.map(x => h("li", {}, x)))) : null]);
  every(10000, async () => { await status(); if (info.asleep !== r.asleep && r.asleep !== undefined) return route(); r.asleep = info.asleep; if (info.asleep || document.activeElement?.closest?.("#win input")) return; players(); });
  r.asleep = info.asleep;
};

const CATS = [["", "Everything"], ["crops", "Crops"], ["ores", "Ores"], ["mobs", "Mobs"], ["blocks", "Blocks"], ["fish", "Fish"], ["gear", "Gear"], ["arcane", "Arcane"]];
function buy(l) {
  const it = l.item, each = it.n > 1 ? ` (${exact(l.price / it.n)} each)` : "";
  const own = me && me.name === l.seller;
  pop(it.n > 1 ? `${it.n}x ${it.name}` : it.name, h("div", { class: "row", style: "flex-wrap:nowrap;align-items:start" }, slot(it), h("div", {}, about(it).slice(1))),
    h("p", {}, h("span", { class: "money" }, exact(l.price)), each), h("p", { class: "soft" }, "Sold by ", h("a", { href: "#/player/" + l.seller }, l.seller), `. Ends in ${left(l.ends)}.`),
    own ? h("button", { onclick: act(async () => { await api("unlist", { id: l.id }); $("#dlg").close(); route(); }, "Taken down. It's in /claims.") }, "Take it down")
      : me ? h("div", { class: "stack" }, h("button", { class: "go", onclick: act(async () => { await api("buy", { id: l.id, price: l.price }); $("#dlg").close(); route(); }, "Bought. Pick it up in the game with /claims.") }, "Buy for " + exact(l.price)), h("p", { class: "soft small" }, "It will wait for you in /claims."))
      : h("p", {}, h("a", { href: "#/you" }, "Sign in"), " to buy this from here."));
}
const lots = l => h("div", { class: "slots" }, l.map(x => tips(h("button", { class: "cell", onclick: () => buy(x) }, slot(x.item), h("span", { class: "t" }, x.item.name), h("span", { class: "money num" }, cash(x.price))), () => [about(x.item), h("div", { class: "m" }, exact(x.price)), h("div", { class: "g" }, x.seller + ", ends in " + left(x.ends))])));

PAGES.market = async r => {
  let q = "", cat = "", sort = "newest", page = 0;
  const out = h("div", { class: "stack" }), bar = h("div", { class: "stack" });
  const load = async () => {
    const d = await api(`auctions?q=${encodeURIComponent(q)}&cat=${cat}&sort=${sort}&page=${page}`);
    out.replaceChildren(); add(out, [d.rows.length ? lots(d.rows) : q || cat ? empty("Nothing matches that.", "Try fewer words or another category.") : empty("The auction house is empty.", "Hold an item in the game and type /ah sell to be the first."), pager(d, p => { page = p; load(); })]);
  };
  const pick = () => bar.replaceChildren(choose(CATS, cat, v => { cat = v; page = 0; pick(); load(); }, "Category"));
  pick(); await load();
  add(r, [h("div", { class: "row between" }, h("h1", {}, "Auction house"), h("div", { class: "row grow", style: "justify-content:end" },
    h("input", { type: "search", class: "grow", style: "max-width:320px", placeholder: "Search items or enchantments", "aria-label": "Search the auction house", oninput: later(e => { q = e.target.value; page = 0; load().catch(x => toast(x.message, true)); }) }),
    h("select", { "aria-label": "Sort by", onchange: e => { sort = e.target.value; page = 0; load(); } }, [["newest", "Newest first"], ["cheapest", "Cheapest first"], ["priciest", "Priciest first"], ["ending", "Ending soon"]].map(([v, t]) => h("option", { value: v }, t))))), bar, out]);
  every(15000, load);
};

PAGES.orders = async r => {
  let q = "", page = 0;
  const out = h("div", { class: "stack" });
  const load = async () => {
    const d = await api(`orders?q=${encodeURIComponent(q)}&page=${page}`);
    out.replaceChildren(); add(out, [d.rows.length ? h("ul", { class: "list" }, d.rows.map(o => h("li", {}, slot(o.item, true), h("div", { class: "mid" }, h("strong", {}, o.item.name), o.item.ench && h("div", { class: "small" }, o.item.ench), h("div", { class: "soft small" }, "For ", h("a", { href: "#/player/" + o.owner }, o.owner), `, ${num(o.want - o.got)} still needed, ends in ${left(o.ends)}`)), h("div", { style: "text-align:right" }, h("div", { class: "money num" }, exact(o.price) + " each"), h("div", { class: "soft small num" }, cash(o.price * (o.want - o.got)) + " left")))))
      : empty(q ? "Nobody is asking for that." : "No open orders.", "Place one and other players will bring you the items."), pager(d, p => { page = p; load(); })]);
  };
  await load();
  add(r, [h("div", { class: "row between" }, h("h1", {}, "Orders"), h("div", { class: "row grow", style: "justify-content:end" }, h("input", { type: "search", class: "grow", style: "max-width:320px", placeholder: "Search items", "aria-label": "Search orders", oninput: later(e => { q = e.target.value; page = 0; load().catch(() => {}); }) }), h("button", { class: "go", onclick: () => me ? newOrder() : go("you") }, "New order"))),
    h("p", {}, "Players pay up front for items they want. Deliver them in the game with /orders and you're paid on the spot."), out]);
  every(15000, load);
};
async function newOrder() {
  const names = await api("prices");
  const total = h("p", { class: "soft" }, "You pay the total now. Whatever isn't delivered in time is refunded.");
  pop("New order", h("form", { class: "stack", onsubmit: act(async e => { await api("order", Object.fromEntries(new FormData(e.target))); $("#dlg").close(); route(); }, "Order placed") },
    h("label", {}, "Item", h("input", { name: "item", list: "all-items", required: true, autocomplete: "off" })), h("datalist", { id: "all-items" }, names.map(n => h("option", { value: n.name }))),
    h("label", {}, "How many", h("input", { name: "amount", required: true, value: "64" })), h("label", {}, "Price for each one, like 25 or 1.5k", h("input", { name: "price", required: true })), total, h("button", { class: "go" }, "Place order")));
}

PAGES.prices = async r => {
  const all = await api("prices"); let q = "", cat = "ores", n = 120;
  const bar = h("div"), out = h("div", { class: "stack" });
  const draw = () => {
    bar.replaceChildren(choose(CATS.slice(1), q ? "" : cat, v => { cat = v; q = ""; box.value = ""; n = 120; draw(); }, "Category"));
    const l = all.filter(x => q ? x.name.toLowerCase().includes(q) : x.cat === cat).sort((a, b) => b.price - a.price);
    out.replaceChildren(); add(out, [l.length ? h("div", { class: "slots" }, l.slice(0, n).map(x => tips(h("div", { class: "cell" }, slot(x), h("span", { class: "t" }, x.name), h("span", { class: "money num" }, exact(x.price))), () => [h("strong", {}, x.name), h("div", { class: "m" }, exact(x.price) + " each"), h("div", { class: "g" }, exact(x.price * 64) + " for 64")]))) : empty("The server doesn't buy anything called that.", "Try selling it to players with /ah sell."), l.length > n && h("button", { onclick: () => { n += 240; draw(); } }, `Show more (${l.length - n} left)`)]);
  };
  const box = h("input", { type: "search", class: "grow", style: "max-width:320px", placeholder: "Search every item", "aria-label": "Search prices", oninput: later(e => { q = e.target.value.trim().toLowerCase(); n = 120; draw(); }) });
  draw();
  add(r, [h("div", { class: "row between" }, h("h1", {}, "What /sell pays"), box), h("p", {}, "These are the starting prices. Sell more of one kind and your multiplier for it climbs, up to double."), bar, out]);
};

const BOARDS = [["money", "Money"], ["shards", "Shards"], ["kills", "Kills"], ["deaths", "Deaths"], ["playtime", "Playtime"], ["mined", "Blocks mined"], ["placed", "Blocks placed"], ["mobs", "Mobs killed"], ["sold", "Total sold"], ["bounty", "Bounties"]];
const boardVal = (by, v) => ["money", "sold", "bounty"].includes(by) ? cash(v) : by === "playtime" ? dur(v) : num(v);
PAGES.top = async (r, by = "money") => {
  if (!BOARDS.some(b => b[0] === by)) by = "money";
  const l = await api("leaderboard?by=" + by);
  const find = h("input", { type: "search", placeholder: "Find a player", "aria-label": "Find a player", list: "found", autocomplete: "off", oninput: later(async e => { const f = await api("find?q=" + encodeURIComponent(e.target.value)); if (f.includes(e.target.value)) return go("player/" + e.target.value); dl.replaceChildren(...f.map(n => h("option", { value: n }))); }) }), dl = h("datalist", { id: "found" });
  add(r, [h("div", { class: "row between" }, h("h1", {}, "Leaderboards"), h("form", { onsubmit: e => { e.preventDefault(); if (find.value) go("player/" + encodeURIComponent(find.value.trim())); } }, find, dl)), choose(BOARDS, by, v => go("top/" + v), "Leaderboard"),
    l.length ? h("ol", { class: "list" }, l.map((p, i) => h("li", {}, h("span", { class: "num", style: `width:34px;font:400 ${i < 3 ? "34px" : "26px"}/1 Pixel` }, i + 1), h("span", { class: "mid" }, person(p.name, p.online && h("span", { class: "on soft small" }, "online"))), h("strong", { class: "num" }, boardVal(by, p.value))))) : empty("Nobody is on this board yet.")]);
};

const stats = p => facts([["Money", exact(p.money), "money"], ["Shards", num(p.shards), "shard"], ["Kills", num(p.kills)], ["Deaths", num(p.deaths)], ["Best streak", num(p.bestStreak)], ["Playtime", dur(p.playtime)], ["Blocks mined", num(p.mined)], ["Blocks placed", num(p.placed)], ["Mobs killed", num(p.mobs)], ["Total sold", cash(p.sold)], p.bounty ? ["Bounty", exact(p.bounty), "bad"] : null]);
const top = (p, ...x) => h("div", { class: "row", style: "gap:16px;flex-wrap:nowrap" }, h("img", { src: `https://mc-heads.net/avatar/${encodeURIComponent(p.name)}/72`, width: 72, height: 72, alt: "", style: "background:#8b8b8b" }), h("div", { class: "mid" }, h("h1", {}, p.name), h("p", { class: "soft" }, p.online ? h("span", { class: "on" }, "Online now") : "Last seen " + ago(p.last), p.team && `, team ${p.team}`, `. Joined ${new Date(p.first).toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" })}.`), ...x));
PAGES.player = async (r, name) => {
  const d = await api("player?name=" + encodeURIComponent(name || ""));
  add(r, [top(d.profile, me && me.role > 0 && h("p", {}, h("a", { href: "#/staff/player/" + d.profile.name }, "Open in staff view"))), stats(d.profile), h("section", { class: "stack" }, h("h2", {}, "Selling now"), d.listings.length ? lots(d.listings) : h("p", { class: "soft" }, "Nothing at the moment."))]);
};

// ---- your own page ----
function signin() {
  return h("div", { class: "stack", style: "max-width:520px" }, h("h1", {}, "Sign in from the game"), h("p", {}, "Join the server, type ", h("strong", {}, "/dashboard"), " and click the link it gives you. There's no password to make or remember."),
    h("form", { class: "form", onsubmit: act(async e => { await enter(new FormData(e.target).get("code")); }) }, h("label", { class: "grow" }, "Or type the last part of the link here", h("input", { name: "code", autocomplete: "off", spellcheck: false, required: true })), h("button", { class: "go" }, "Sign in")));
}
async function enter(code) { const a = await api("signin", { code: String(code).trim().split("/").pop() }); if (a.token) keep(a.token); await whoami(); toast("Signed in as " + me.name); if (location.hash === "#/you") route(); else location.replace("#/you"); }
PAGES.signin = async (r, code) => { try { await enter(code); } catch (e) { add(r, [empty(e.message), signin()]); } };

function ledger(load) {
  const body = h("tbody"), more = h("button", { onclick: act(() => next()) }, "Show older"); let page = 0;
  const next = async () => { const l = await load(page++); add(body, l.map(x => { const sh = x.kind.startsWith("shards:"); const f = sh ? n => num(n) + " shards" : cash; return h("tr", {}, h("td", { class: "soft small num" }, ago(x.at)), h("td", {}, x.note), h("td", { class: "r num " + (x.delta < 0 ? "bad" : sh ? "shard" : "money") }, (x.delta > 0 ? "+" : "-") + f(Math.abs(x.delta))), h("td", { class: "r num hide-s" }, f(x.balance))); })); if (l.length < 60) more.remove(); if (!body.children.length) add(body, [h("tr", {}, h("td", { colspan: 4 }, "Nothing yet."))]); };
  return { el: h("div", { class: "stack" }, h("div", { class: "wrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "When"), h("th", {}, "What"), h("th", { class: "r" }, "Change"), h("th", { class: "r hide-s" }, "Balance after"))), body)), more), next };
}
PAGES.you = async r => {
  if (!me) { r.append(signin()); return; }
  const d = await api("me"), lg = ledger(p => api("ledger?page=" + p)); await lg.next();
  add(r, [h("div", { class: "row between" }, top(d.profile), h("button", { onclick: act(async () => { await api("signout", {}).catch(() => {}); keep(null); me = null; go(""); }, "Signed out") }, "Sign out")), stats(d.profile),
    d.claims.length ? h("section", { class: "stack" }, h("h2", {}, "Waiting in /claims"), h("div", { class: "slots" }, d.claims.map(c => tips(h("div", { class: "cell" }, slot(c.item), h("span", { class: "t" }, c.item.name)), () => [about(c.item), h("div", { class: "g" }, c.note)])))) : null,
    h("div", { class: "cols" },
      h("section", { class: "stack" }, h("h2", {}, "Sell multipliers"), Object.entries(d.profile.levels).map(([c, l]) => { const lo = l ? d.steps[l - 1] : 0, hi = d.steps[l], sold = (d.soldBy[c] || 0) / 100; return h("div", { class: "stack", style: "gap:3px" }, h("div", { class: "row between" }, h("span", {}, pretty(c)), h("strong", { class: "num" }, (1 + l / 10).toFixed(1) + "x")), h("div", { class: "bar" }, h("i", { style: `width:${hi ? Math.min(100, (sold - lo) / (hi - lo) * 100) : 100}%` })), h("span", { class: "soft small" }, hi ? `Sell $${unit(Math.max(0, hi - sold))} more for ${(1.1 + l / 10).toFixed(1)}x` : "Maxed out")); })),
      h("div", { class: "stack", style: "gap:26px" }, h("section", { class: "stack" }, h("h2", {}, "Crate keys"), h("ul", { class: "list" }, Object.entries(d.keys).map(([k, n]) => h("li", {}, slot({ id: "trial_key" }, true), h("span", { class: "mid" }, pretty(k)), h("strong", { class: "num" }, n))))),
        h("section", { class: "stack" }, h("h2", {}, "Your orders"), d.orders.length ? h("ul", { class: "list" }, d.orders.map(o => h("li", {}, slot(o.item, true), h("div", { class: "mid" }, o.item.name, h("div", { class: "soft small" }, `${num(o.got)} of ${num(o.want)} delivered at ${exact(o.price)} each`)), o.live ? h("button", { onclick: () => sure("Cancel this order?", `You get ${exact(o.price * (o.want - o.got))} back. Anything already delivered stays yours.`, "Cancel order", async () => { await api("order/cancel", { id: o.id }); toast("Order cancelled"); route(); }) }, "Cancel") : h("span", { class: "soft small" }, "Collect in game")))) : h("p", { class: "soft" }, "None open."), h("div", {}, h("button", { onclick: newOrder }, "New order"))))),
    h("section", { class: "stack" }, h("h2", {}, "Your listings"), d.listings.length ? lots(d.listings) : h("p", { class: "soft" }, "Nothing listed. Hold an item in the game and type /ah sell.")),
    h("section", { class: "stack" }, h("h2", {}, "Statement"), lg.el)]);
};

// ---- staff ----
const punRow = (p, done) => h("li", {}, h("div", { class: "mid" }, h("span", { class: "tag " + (p.live ? "r" : "") }, p.type), " ", h("a", { href: "#/staff/player/" + p.name }, p.name), h("div", {}, p.reason), h("div", { class: "soft small" }, `By ${p.staff}, ${ago(p.at)}. `, p.lifted ? "Lifted by " + p.lifted + "." : !p.live ? "" : p.expires ? "Ends in " + left(p.expires) + "." : "Never ends.")), p.live && h("button", { onclick: () => sure(`Lift this ${p.type}?`, `${p.name} will be able to ${p.type === "ban" ? "join" : "talk"} again.`, "Lift " + p.type, async () => { await api("staff/lift", { id: p.id }); toast("Lifted"); done(); }, "go") }, "Lift"));
function punish(name, type, done) {
  const long = type === "ban" || type === "mute";
  pop(`${pretty(type)} ${name}`, h("form", { class: "stack", onsubmit: act(async e => { await api("staff/punish", { player: name, type, ...Object.fromEntries(new FormData(e.target)) }); $("#dlg").close(); done && done(); }, "Done") },
    long && h("label", {}, "For how long", h("select", { name: "for" }, [["30m", "30 minutes"], ["12h", "12 hours"], ["1d", "1 day"], ["7d", "7 days"], ["30d", "30 days"], ["perm", "Forever"]].map(([v, t]) => h("option", { value: v, selected: v === "1d" }, t)))),
    h("label", {}, "Reason, which the player will see", h("input", { name: "reason", required: true, maxlength: 200 })), h("button", { class: type === "warn" ? "" : "stop" }, `${pretty(type)} ${name}`)));
}
PAGES.staff = async (r, sub = "players", name) => {
  if (!me || me.role < 1) throw Object.assign(new Error("Staff only."), { code: me ? 403 : 401 });
  if (sub === "player") return staffPlayer(r, name);
  add(r, [h("h1", {}, "Staff"), choose([["players", "Players"], ["reports", "Reports"], ["punishments", "Punishments"], ["chat", "Chat"]], sub, v => go("staff/" + v), "Staff pages")]);
  const out = h("div", { class: "stack" }); r.append(out);
  if (sub === "players") {
    let q = "", page = 0;
    const list = h("div", { class: "stack" }), load = async () => { const d = await api(`staff/players?q=${encodeURIComponent(q)}&page=${page}`); list.replaceChildren(); add(list, [h("div", { class: "wrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Player"), h("th", {}, "Seen"), h("th", { class: "r" }, "Money"), h("th", { class: "r hide-s" }, "Playtime"))), h("tbody", {}, d.rows.map(p => h("tr", {}, h("td", {}, h("a", { class: "name", href: "#/staff/player/" + p.name }, face(p.name), p.name), " ", p.banned && h("span", { class: "tag r" }, "banned"), p.muted && h("span", { class: "tag" }, "muted")), h("td", {}, p.online ? h("span", { class: "on" }, "Online") : ago(p.last)), h("td", { class: "r num" }, cash(p.money)), h("td", { class: "r num hide-s" }, dur(p.playtime))))))), pager(d, p => { page = p; load(); })]); };
    await load(); add(out, [h("input", { type: "search", placeholder: "Search players", "aria-label": "Search players", oninput: later(e => { q = e.target.value; page = 0; load(); }) }), list]); every(10000, load);
  } else if (sub === "reports") {
    const load = async () => { const l = await api("staff/reports"); out.replaceChildren(l.length ? h("ul", { class: "list" }, l.map(x => h("li", { style: "flex-wrap:wrap" }, h("div", { class: "mid", style: "min-width:220px" }, x.status === "open" ? null : h("span", { class: "tag" }, x.status), " ", h("a", { href: "#/staff/player/" + x.target }, x.target), x.online && h("span", { class: "on small soft", style: "margin-left:8px" }, "online"), h("div", {}, x.reason), h("div", { class: "soft small" }, `From ${x.reporter}, ${ago(x.at)}.`, x.staff && ` ${pretty(x.status)} by ${x.staff}.`)), x.status === "open" && h("div", { class: "row" }, h("button", { class: "go", onclick: act(async () => { await api("staff/report", { id: x.id, status: "handled" }); load(); }, "Marked as handled") }, "Handled"), h("button", { onclick: act(async () => { await api("staff/report", { id: x.id, status: "dismissed" }); load(); }, "Dismissed") }, "Dismiss"))))) : empty("No reports.", "Players send them with /report.")); };
    await load(); every(15000, load);
  } else if (sub === "punishments") {
    let live = "1", page = 0;
    const load = async () => { const d = await api(`staff/punishments?live=${live}&page=${page}`); out.replaceChildren(); add(out, [choose([["1", "Active"], ["0", "Everything"]], live, v => { live = v; page = 0; load(); }, "Show"), d.rows.length ? h("ul", { class: "list" }, d.rows.map(p => punRow(p, load))) : empty(live === "1" ? "Nobody is banned or muted." : "Nothing on record."), pager(d, p => { page = p; load(); })]); };
    await load();
  } else {
    const box = h("div", { class: "console talk", role: "log", tabindex: 0, "aria-label": "Chat" }); let since = 0;
    const load = async () => { const l = await api("staff/chat?since=" + since); if (!l.length) return; const end = box.scrollHeight - box.scrollTop - box.clientHeight < 40; since = l.at(-1).id; add(box, l.map(x => h("div", {}, h("time", {}, clock(x.at)), x.who && x.kind !== "death" ? h("strong", {}, x.who + (x.kind === "team" ? " (team)" : x.kind === "web" ? " (web)" : "") + (["chat", "team", "web"].includes(x.kind) ? ": " : " ")) : null, x.text))); if (end || since === l.at(-1).id) box.scrollTop = box.scrollHeight; };
    const as = h("select", { "aria-label": "Send as", name: "as" }, h("option", { value: "chat" }, "Say in chat"), h("option", { value: "announce" }, "Announce"));
    await load(); add(out, [box, h("form", { class: "row", onsubmit: act(async e => { const t = e.target.elements.text; await api("staff/say", { text: t.value, as: as.value }); t.value = ""; load(); }) }, as, h("input", { name: "text", class: "grow", maxlength: 256, placeholder: "Write to everyone on the server", "aria-label": "Message", autocomplete: "off", required: true }), h("button", { class: "go" }, "Send"))]);
    requestAnimationFrame(() => setTimeout(() => { box.scrollTop = box.scrollHeight; })); every(2500, load);
  }
};
async function staffPlayer(r, name) {
  const d = await api("staff/player?name=" + encodeURIComponent(name || "")), p = d.profile, live = d.live, again = () => route();
  const lg = ledger(async () => d.ledger); await lg.next();
  add(r, [h("div", {}, h("a", { href: "#/staff/players" }, "All players")), top(p, live && h("p", { class: "small" }, `${live.world} at ${live.x} ${live.y} ${live.z}, ${live.mode}, ${live.health} health, ${live.ping}ms`)),
    h("div", { class: "row" }, ["warn", "kick", "mute", "ban"].map(t => h("button", { class: t === "ban" ? "stop" : "", disabled: t === "kick" && !live, onclick: () => punish(p.name, t, again) }, pretty(t))), live && h("button", { onclick: act(async () => { await api("staff/freeze", { player: p.name }); again(); }) }, live.frozen ? "Unfreeze" : "Freeze")),
    stats(p),
    me.role > 1 && h("section", { class: "stack" }, h("h2", {}, "Change balance"), h("form", { class: "form", onsubmit: act(async e => { await api("admin/adjust", { player: p.name, ...Object.fromEntries(new FormData(e.target)) }); again(); }, "Balance changed") }, h("select", { name: "op", "aria-label": "Action" }, ["give", "take", "set"].map(o => h("option", { value: o }, pretty(o)))), h("input", { name: "amount", required: true, placeholder: "Amount, like 10k", "aria-label": "Amount" }), h("select", { name: "what", "aria-label": "Of what" }, h("option", { value: "money" }, "money"), h("option", { value: "shards" }, "shards"), Object.keys(d.keys).concat(["common", "rare", "amethyst"]).filter((k, i, a) => a.indexOf(k) === i).map(k => h("option", { value: "key:" + k }, k + " keys"))), h("button", {}, "Apply"))),
    d.inventory && h("section", { class: "stack" }, h("h2", {}, "Inventory"), h("div", { class: "row", style: "gap:0;max-width:362px" }, [...d.inventory.slice(9, 36), ...d.inventory.slice(0, 9), ...d.inventory.slice(36)].map(i => i.id ? tips(slot(i, true), () => about(i)) : slot(null, true)))),
    h("section", { class: "stack" }, h("h2", {}, "Record"), d.history.length ? h("ul", { class: "list" }, d.history.map(x => punRow(x, again))) : h("p", { class: "soft" }, `Clean. ${d.reports ? d.reports + " reports against them so far." : "No reports either."}`)),
    h("section", { class: "stack" }, h("h2", {}, "Latest transactions"), lg.el)]);
}

// ---- control room ----
const FLOW = { sell: "Sold to server", shop: "Bought in shop", auction: "Auction tax", order: "Orders", daily: "Daily rewards", crate: "Crates", bounty: "Bounties", admin: "Changed by staff" };
PAGES.control = async (r, sub = "overview") => {
  if (!me || me.role < 2) throw Object.assign(new Error("Admins only."), { code: me ? 403 : 401 });
  add(r, [h("h1", {}, "Control room"), choose([["overview", "Overview"], ["server", "Server"], ["site", "Website"], ["console", "Console"], ["economy", "Economy"], ["settings", "Settings"], ["log", "Staff log"]], sub, v => go("control/" + v), "Control room pages")]);
  const out = h("div", { class: "stack", style: "gap:26px" }); r.append(out);
  if (sub === "server") await serverPage(out);
  else if (sub === "site") await sitePage(out);
  else if (sub === "overview") {
    let range = "24h";
    const load = async () => {
      const d = await api("admin/overview?range=" + range), H = d.history, tps = Math.min(20, d.tps[0]), max = Math.max(1, ...d.flow.map(f => Math.abs(f[1])));
      out.replaceChildren(); add(out, [facts([["TPS, out of 20", tps.toFixed(1), tps < 17 ? "bad" : ""], ["Tick time, 50ms is the limit", d.mspt.toFixed(1) + "ms", d.mspt > 45 ? "bad" : ""], ["Memory", `${(d.used / 2 ** 30).toFixed(1)} of ${(d.maxMem / 2 ** 30).toFixed(1)}GB`], ["Online", d.online], ["Open reports", d.openReports, d.openReports ? "bad" : ""], ["Money in circulation", cash(d.supply), "money"], ["Mobs and items", num(d.entities)], ["Chunks loaded", num(d.chunks)], ["Spawners placed", num(d.spawners)], ["Running for", dur((Date.now() - d.up) / 1000)]]),
        choose([["1h", "Last hour"], ["24h", "Last day"], ["7d", "Last week"], ["30d", "Last month"]], range, v => { range = v; load(); }, "Time range"),
        h("div", { class: "cols", style: "grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))" }, chart("Players online", H.map(p => [p[0], p[1]]), v => String(Math.round(v)), { min: 0, span: 3 }), chart("TPS", H.map(p => [p[0], p[2]]), v => String(Math.round(v * 10) / 10), { min: 0, max: 20 }), chart("Milliseconds per tick", H.map(p => [p[0], p[3]]), v => String(Math.round(v * 10) / 10), { min: 0, span: 9 }), chart("Money in circulation", H.map(p => [p[0], p[5]]), cash, { min: 0, span: 1e4 })),
        h("section", { class: "stack" }, h("h2", {}, "Where money came from and went, last 24 hours"), d.flow.length ? h("div", { class: "flow", style: "max-width:640px" }, d.flow.sort((a, b) => b[1] - a[1]).map(([k, v]) => [h("span", {}, FLOW[k] || pretty(k)), h("i", { style: `width:${Math.abs(v) / max * 100}%;background:${v < 0 ? "#a14a1d" : "#0b5f7a"}` }), h("strong", { class: "num" }, (v > 0 ? "+" : "") + cash(v))])) : h("p", { class: "soft" }, "No money has moved yet.")),
        h("section", { class: "stack" }, h("h2", {}, "Worlds"), h("div", { class: "wrap" }, h("table", {}, h("tr", {}, h("th", {}, "World"), h("th", { class: "r" }, "Players"), h("th", { class: "r" }, "Chunks"), h("th", { class: "r" }, "Mobs and items")), d.worlds.map(w => h("tr", {}, h("td", {}, w.name), h("td", { class: "r num" }, w.players), h("td", { class: "r num" }, w.chunks), h("td", { class: "r num" }, w.entities))))))]);
    };
    await load(); every(20000, load);
  } else if (sub === "console") {
    const box = h("div", { class: "console", role: "log", tabindex: 0, "aria-label": "Server console" }), past = []; let since = 0, at = 0;
    const load = async () => { const l = await api("admin/console?since=" + since); if (!l.length) return; const first = !since, end = first || box.scrollHeight - box.scrollTop - box.clientHeight < 40; since = l.at(-1).id; add(box, l.map(x => h("div", { class: x.level }, h("time", {}, new Date(x.at).toLocaleTimeString()), x.text))); while (box.children.length > 1500) box.firstChild.remove(); if (end) box.scrollTop = box.scrollHeight; };
    const run = async c => { await api("admin/console", { cmd: c }); setTimeout(() => load().catch(() => {}), 250); };
    const cmd = h("input", { class: "grow", placeholder: "Type a command, without the slash", "aria-label": "Command", autocomplete: "off", spellcheck: false, onkeydown: e => { if (e.key === "ArrowUp" && at > 0) { e.target.value = past[--at]; e.preventDefault(); } if (e.key === "ArrowDown") { at = Math.min(past.length, at + 1); e.target.value = past[at] || ""; } } });
    await load(); add(out, [h("div", { class: "stack" }, box, h("form", { class: "row", onsubmit: act(async () => { const c = cmd.value.trim(); if (!c) return; past.push(c); at = past.length; cmd.value = ""; if (/^\/?(stop|restart)\b/.test(c)) return sure("Stop the server?", "Everyone gets disconnected, and this page goes offline with it.", "Stop the server", () => run(c)); await run(c); }) }, cmd, h("button", { class: "go" }, "Run")))]);
    requestAnimationFrame(() => setTimeout(() => { box.scrollTop = box.scrollHeight; })); every(1500, load);
  } else if (sub === "economy") {
    const all = await api("prices"), res = h("div", { class: "stack" }); let q = "";
    const draw = () => { const l = all.filter(x => q ? x.name.toLowerCase().includes(q) : x.set).slice(0, 40); res.replaceChildren(l.length ? h("ul", { class: "list" }, l.map(x => { const inp = h("input", { value: x.price / 100, style: "width:120px", "aria-label": "Price of " + x.name, inputmode: "decimal" }); const save = v => act(async () => { const a = await api("admin/price", { item: x.id, price: v() }); x.price = a.price; x.set = v() !== ""; draw(); toast(a.capped ? `Saved at ${exact(a.price)}. Any higher and people could buy it in /shop and sell it back.` : "Price saved"); }); return h("li", { style: "flex-wrap:wrap" }, slot(x, true), h("span", { class: "mid" }, x.name, x.set && h("div", { class: "soft small" }, "Set by you")), h("form", { class: "row", onsubmit: save(() => inp.value) }, inp, h("button", {}, "Save"), x.set && h("button", { type: "button", class: "plain", onclick: save(() => "") }, "Reset"))); })) : h("p", { class: "soft" }, q ? "No item called that." : "You haven't changed any prices. Search for an item to start.")); };
    draw();
    add(out, [h("section", { class: "stack" }, h("h2", {}, "Sell prices"), h("p", {}, "What /sell pays for one of each item, in dollars."), h("input", { type: "search", placeholder: "Search every item", "aria-label": "Search items", oninput: later(e => { q = e.target.value.trim().toLowerCase(); draw(); }) }), res),
      h("section", { class: "stack" }, h("h2", {}, "Give everyone online a key"), h("div", { class: "row" }, ["common", "rare", "amethyst"].map(k => h("button", { onclick: () => sure(`Give everyone a ${k} key?`, "Everyone online right now gets one.", "Give keys", async () => { await api("admin/keyall", { key: k }); toast("Keys sent"); }, "go") }, pretty(k)))))]);
  } else if (sub === "settings") {
    const l = await api("admin/settings"), groups = [...new Set(l.map(s => s.group))];
    add(out, [h("p", {}, "Changes save and apply straight away."), groups.map(g => h("fieldset", {}, h("legend", {}, g), l.filter(s => s.group === g).map(s => { const id = "s-" + s.key.replace(/\W/g, "-"); const save = act(async e => { const v = s.type === "bool" ? e.currentTarget?.checked ?? e.target.checked : e.target.value; try { await api("admin/setting", { key: s.key, value: String(v) }); s.value = v; if (s.key === "name") status(); } catch (x) { if (s.type === "bool") e.target.checked = s.value; else e.target.value = s.value; throw x; } }, "Saved"); return h("div", { class: "set" }, h("label", { for: id, style: "font-size:16px" }, s.label), s.type === "bool" ? h("input", { id, type: "checkbox", checked: s.value === true, onchange: save }) : h("input", { id, value: String(s.value), onchange: save, inputmode: s.type === "text" ? "text" : "decimal" })); }))), h("p", { class: "soft" }, "The shop, crates, ranks and starter kit live in the files in plugins/Ledge. Run /smp reload after editing them.")]);
  } else {
    let page = 0; const body = h("tbody"), more = h("button", { onclick: act(() => next()) }, "Show older");
    const next = async () => { const l = await api("admin/audit?page=" + page++); add(body, l.map(x => h("tr", {}, h("td", { class: "soft small num" }, ago(x.at)), h("td", {}, x.actor), h("td", {}, h("strong", {}, pretty(x.action)), " ", x.detail)))); if (l.length < 80) more.remove(); };
    await next(); add(out, [h("div", { class: "wrap" }, h("table", {}, h("tr", {}, h("th", {}, "When"), h("th", {}, "Who"), h("th", {}, "What")), body)), more]);
  }
};

// ---- the Server page ----
const when = h => ({ 0: "right now", 30: "in 30 seconds", 60: "in 1 minute", 300: "in 5 minutes" })[h];
async function serverPage(out) {
  const draw = async () => {
    const [p, s] = await Promise.all([CLOUD ? api("power").catch(() => null) : null, api("admin/server").catch(e => { if (e.code === 503) return null; throw e; })]);
    const send = (o, say) => act(async ev => { const v = typeof o === "function" ? o(ev) : o; await api("admin/server", v); await draw(); }, say), flip = (label, on, o) => h("label", { class: "flip" }, h("input", { type: "checkbox", checked: on, onchange: act(async e => { try { await api("admin/server", { ...o, on: String(e.target.checked) }); } catch (x) { e.target.checked = !e.target.checked; throw x; } }, "Saved") }), h("span", {}, label));
    const plan = (a, secs) => sure(`${pretty(a)} the server ${when(secs)}?`, a === "restart" ? "Players get a countdown, everything is saved, then it comes back by itself." : "Players get a countdown and everything is saved. Someone has to start it again afterwards.", pretty(a), async () => { await api("admin/server", { do: a, value: String(secs) }); toast(secs ? "Countdown started" : "On its way"); await draw(); });
    const wait = h("select", { "aria-label": "When" }, [30, 60, 300, 0].map(v => h("option", { value: v }, when(v))));
    const state = s ? "The server is running" : p?.state && p.state !== "offline" ? "The server is " + p.state : "The server is asleep";
    out.replaceChildren(); add(out, [
      h("section", { class: "stack" }, h("h2", { class: s ? "on" : "" }, state), s?.pending && h("div", { class: "well row between" }, h("strong", {}, `${s.pending === "stop" ? "Stopping" : "Restarting"} in ${left(s.pendingAt)}`), h("button", { onclick: send({ do: "cancel" }, "Called off") }, "Call it off")),
        s ? h("div", { class: "row" }, h("button", { onclick: () => plan("restart", +wait.value) }, "Restart"), h("button", { class: "stop", onclick: () => plan("stop", +wait.value) }, "Stop"), wait, h("button", { onclick: send({ do: "save" }, "World saved") }, "Save now")) : p?.canStart && (!p.state || ["offline", "crashed", "unknown"].includes(p.state)) ? h("div", {}, h("button", { class: "go", onclick: act(async () => { await api("power", { action: "start" }); await draw(); }, "Starting the server") }, "Start the server")) : null,
        !s && h("p", { class: "soft" }, "The rest of this page needs the server running. The Website page works any time.")),
      CLOUD && host(p, draw),
      s && [
        h("section", { class: "stack" }, h("h2", {}, "Who can join"), flip("Closed for maintenance. Only staff can join", s.closed, { do: "maintenance" }), h("form", { class: "form", onsubmit: send(e => ({ do: "maintenance", on: String(s.closed), value: new FormData(e.target).get("t") }), "Message saved") }, h("label", { class: "grow" }, "What everyone else is told", h("input", { name: "t", value: s.closedText, maxlength: 200 })), h("button", {}, "Save message")),
          flip("Only players on the list below", s.whitelist, { do: "whitelist" }), h("form", { class: "form", onsubmit: send(e => ({ do: "allow", value: new FormData(e.target).get("n") }), "Added") }, h("label", { class: "grow" }, "Add a player", h("input", { name: "n", required: true, maxlength: 16, autocomplete: "off" })), h("button", {}, "Add")),
          s.listed.length ? h("div", { class: "row" }, s.listed.map(n => h("span", { class: "chip" }, face(n), n, h("button", { class: "plain small", "aria-label": "Remove " + n, onclick: send({ do: "disallow", value: n }, "Removed") }, "Remove")))) : h("p", { class: "soft" }, "Nobody's on the list.")),
        h("section", { class: "stack" }, h("h2", {}, "Features"), h("p", {}, "Switch off anything you don't want for now. Admins can still use it."), h("div", { class: "flips" }, Object.entries(s.features).map(([k, v]) => flip(pretty(k), v, { do: "feature", value: k })))),
        h("section", { class: "stack" }, h("h2", {}, "World"), h("div", { class: "flips" }, Object.entries(s.rules).map(([k, v]) => flip(k, v, { do: "rule", value: k }))),
          h("div", { class: "row" }, h("span", {}, "Difficulty"), choose(["peaceful", "easy", "normal", "hard"].map(d => [d, pretty(d)]), s.difficulty, v => send({ do: "difficulty", value: v }, "Difficulty changed")(), "Difficulty")),
          h("div", { class: "row" }, h("span", {}, "Time"), [["Sunrise", 0], ["Noon", 6000], ["Sunset", 12000], ["Midnight", 18000]].map(([t, v]) => h("button", { onclick: send({ do: "time", value: String(v) }, t) }, t))), h("div", { class: "row" }, h("span", {}, "Weather"), [["Clear", "clear"], ["Rain", "rain"], ["Thunder", "thunder"]].map(([t, v]) => h("button", { onclick: send({ do: "weather", value: v }, t) }, t)))),
        h("section", { class: "stack" }, h("h2", {}, "Server list"), h("form", { class: "stack", onsubmit: send(e => { const f = new FormData(e.target); return { do: "motd", value: f.get("a") + "\n" + f.get("b") }; }, "Saved") }, h("label", {}, "First line. <name> becomes the server's name", h("input", { name: "a", value: s.motd[0] || "", maxlength: 200 })), h("label", {}, "Second line", h("input", { name: "b", value: s.motd[1] || "", maxlength: 200 })), h("div", {}, h("button", {}, "Save lines"))),
          h("div", { class: "row" }, h("form", { class: "form", onsubmit: send(e => ({ do: "max", value: new FormData(e.target).get("v") }), "Saved") }, h("label", {}, "Player limit", h("input", { name: "v", value: s.max, inputmode: "numeric", style: "width:110px" })), h("button", {}, "Save")), h("form", { class: "form", onsubmit: send(e => ({ do: "view", value: new FormData(e.target).get("v") }), "Saved") }, h("label", {}, "View distance, in chunks", h("input", { name: "v", value: s.view, inputmode: "numeric", style: "width:110px" })), h("button", {}, "Save")))),
        h("section", { class: "stack" }, h("div", { class: "row between" }, h("h2", {}, "Backups of player data"), h("button", { onclick: act(async () => { await api("admin/server", { do: "backup" }); setTimeout(draw, 1500); }, "Backing up") }, "Back up now")), h("p", {}, "One is made every day and the last seven are kept, in plugins/Ledge/backups. They don't include the world."), s.backups.length ? h("ul", { class: "list" }, s.backups.map(b => h("li", {}, h("span", { class: "mid" }, b.name), h("span", { class: "soft num" }, `${ago(b.at)}, ${(b.size / 1048576).toFixed(1)}MB`)))) : h("p", { class: "soft" }, "None yet."))
      ]]);
  };
  await draw(); every(10000, async () => { if (!document.activeElement?.matches?.("#win input, #win select")) await draw(); });
}
/** Linking exaroton, so the server can be started from here. */
function host(p, draw) {
  if (p?.linked) return h("section", { class: "stack" }, h("h2", {}, "exaroton"), h("p", {}, `Connected${p.address ? " to " + p.address : ""}.`), h("div", { class: "row" }, h("span", {}, "Who can start it from the website"), choose([["admins", "Only admins"], ["players", "Any signed-in player"]], p.wake, v => act(async () => { await api("power", { action: "wake", value: v }); await draw(); }, "Saved")(), "Who can start it")), h("p", { class: "soft small" }, "Every start uses your exaroton credits."), h("div", {}, h("button", { class: "plain", onclick: () => sure("Disconnect exaroton?", "The website won't be able to start or restart the server.", "Disconnect", async () => { await api("power", { action: "unlink" }); await draw(); }) }, "Disconnect")));
  const box = h("div", { class: "stack" }), done = async a => { if (a.choose) box.replaceChildren(h("p", {}, "Which server is this?"), h("div", { class: "row" }, a.choose.map(x => h("button", { onclick: act(async () => done(await api("power", { action: "link", server: x.id }))) }, x.name)))); else { toast("Connected to " + a.name); await draw(); } };
  box.append(h("form", { class: "form", onsubmit: act(async e => { const i = e.target.elements.key, v = i.value; i.value = ""; await done(await api("power", { action: "link", key: v })); }) }, h("label", { class: "grow" }, "exaroton API key", h("input", { name: "key", type: "password", required: true, autocomplete: "off" })), h("button", { class: "go" }, "Connect")));
  return h("section", { class: "stack" }, h("h2", {}, "Connect exaroton"), h("p", {}, "This lets the website start the server when it's asleep, and restart it properly. Make a key at ", h("a", { href: "https://exaroton.com/account/", target: "_blank", rel: "noopener" }, "exaroton.com/account"), " and paste it here. It's kept with the website and never shown again."), box);
}

// ---- the Website page: every word on the public site, with the real thing beside it ----
const PLACES = { sell: "Giant pickaxe", crates: "Crates", market: "Treasure chest", afk: "Camp", jump: "Plank" };
const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]); else a[k] = b[k]; return a; };
async function sitePage(out) {
  const base = structuredClone(CFG); for (const k of ["api", "dashboard", "version"]) delete base[k];
  const saved = await api("site"), s = merge(base, saved); if (info?.name && !saved.name) s.name = info.name; if (info?.rules?.length && !saved.rules) s.rules = info.rules;
  let dirty = false, big = innerWidth > 1000, ready = false;
  const fr = h("iframe", { src: SITE, title: "Preview of the website" }), hold = h("div", { class: "screen" }, fr), save = h("button", { class: "go", disabled: true }, "Save and publish"), note = h("span", { class: "soft" });
  const show = stop => { if (ready) fr.contentWindow.postMessage({ ledge: "preview", site: s, stop }, location.origin); };
  const soon = later(show), touch = stop => { dirty = true; save.disabled = false; note.textContent = "Not saved yet"; soon(stop); };
  const got = e => { if (e.source === fr.contentWindow && e.data?.ledge === "ready") { ready = true; show(); } }; addEventListener("message", got);
  const fit = () => { const w = hold.clientWidth || 400, W = big ? 1280 : 390, H = big ? 760 : 780, k = Math.min(w / W, 1); fr.style.cssText = `width:${W}px;height:${H}px;transform:scale(${k});margin-left:${(w - W * k) / 2}px`; hold.style.height = H * k + "px"; };
  const text = (label, o, k, stop, max, area) => h("label", {}, label, h(area ? "textarea" : "input", { rows: 3, maxlength: max, oninput: e => { o[k] = e.target.value; touch(stop); }, onfocus: () => stop && show(stop) }));
  const field = (label, o, k, stop, max, area) => { const l = text(label, o, k, stop, max, area); l.lastChild.value = o[k] ?? ""; return l; };
  const lines = (label, k, stop, help) => { const l = h("label", {}, label, h("textarea", { rows: 6, oninput: e => { s[k] = e.target.value.split("\n").map(x => x.trim()).filter(Boolean); touch(stop); } }), help && h("span", { class: "soft" }, help)); l.querySelector("textarea").value = (s[k] || []).join("\n"); return l; };
  const form = h("div", { class: "stack", style: "gap:26px" });
  const draw = () => { form.replaceChildren(); add(form, [
    h("section", { class: "stack" }, h("h2", {}, "Title screen"), field("Server name. It's also used in the game", s, "name", "title", 24), field("Address players type into Minecraft", s, "address", "title", 120),
      h("div", { class: "stack", style: "gap:4px" }, h("span", { class: "small" }, "Letters made of"), choose([["gold", "Gold"], ["diamond", "Diamond"], ["emerald", "Emerald"], ["amethyst", "Amethyst"], ["copper", "Copper"], ["stone", "Cobblestone"]], s.logo, v => { s.logo = v; touch("title"); draw(); }, "Letters")),
      h("div", { class: "stack", style: "gap:4px" }, h("span", { class: "small" }, "Sky"), choose([["server", "Same as the game"], ["day", "Day"], ["sunset", "Sunset"], ["night", "Night"]], s.sky, v => { s.sky = v; touch(); draw(); }, "Sky")), lines("Yellow splash texts, one per line", "splashes", "title", "One is picked at random each visit.")),
    h("section", { class: "stack" }, h("h2", {}, "News pop-up"), h("label", { class: "flip" }, h("input", { type: "checkbox", checked: s.notice.on, onchange: e => { s.notice.on = e.target.checked; touch(); } }), h("span", {}, "Show it in the corner")), field("Title", s.notice, "title", null, 30), field("Text", s.notice, "text", null, 160)),
    h("section", { class: "stack" }, h("h2", {}, "Buttons"), h("p", {}, "Up to four links, such as your Discord."), s.links.map((l, i) => h("div", { class: "form" }, field("Label", l, "label", "title", 24), field("Link, starting with https://", l, "url", "title", 300), h("button", { class: "plain", onclick: () => { s.links.splice(i, 1); touch("title"); draw(); } }, "Remove"))), s.links.length < 4 && h("div", {}, h("button", { onclick: () => { s.links.push({ label: "", url: "" }); draw(); } }, "Add a button"))),
    h("section", { class: "stack" }, h("h2", {}, "Stops on the way"), Object.keys(PLACES).filter(k => s.stops[k]).map(k => h("details", { class: "well", ontoggle: e => e.target.open && show(k) }, h("summary", {}, h("strong", {}, PLACES[k]), h("span", { class: "soft" }, "  " + s.stops[k].title + (s.stops[k].on === false ? " (hidden)" : ""))), h("div", { class: "stack", style: "padding-top:12px" }, h("label", { class: "flip" }, h("input", { type: "checkbox", checked: s.stops[k].on !== false, onchange: e => { s.stops[k].on = e.target.checked; touch(e.target.checked ? k : "title"); } }), h("span", {}, "Stop here")), field("Heading", s.stops[k], "title", k, 40), field("Text. Commands like /sell turn yellow", s.stops[k], "text", k, 400, true))))),
    h("section", { class: "stack" }, h("h2", {}, "On the way down"), s.falling.map((l, i) => h("div", { class: "form" }, field("Heading", l, "title", "fall", 40), field("Text", l, "text", "fall", 200), h("button", { class: "plain", onclick: () => { s.falling.splice(i, 1); touch("fall"); draw(); } }, "Remove"))), s.falling.length < 10 && h("div", {}, h("button", { onclick: () => { s.falling.push({ title: "", text: "" }); draw(); } }, "Add one"))),
    h("section", { class: "stack" }, h("h2", {}, "The end"), field("Heading", s, "joinTitle", "join", 40), field("Text", s, "joinText", "join", 300, true), lines("Rules, one per line", "rules", "join", "These are the rules in the game too.")),
    h("div", {}, h("button", { class: "plain", onclick: () => sure("Put all the original text back?", "Nothing changes for visitors until you press Save.", "Put it back", async () => { const n = structuredClone(CFG); for (const k of Object.keys(s)) if (!["name", "address"].includes(k)) delete s[k]; merge(s, { ...n, name: s.name, address: s.address }); delete s.api; touch("title"); draw(); }) }, "Put the original text back"))]); };
  save.addEventListener("click", act(async () => { merge(s, await api("admin/site", s)); dirty = false; save.disabled = true; note.textContent = "Live now"; status().catch(() => {}); setTimeout(() => { save.disabled = !dirty; }, 0); }, "Saved. The website is updated"));
  draw();
  const size = h("div"), sizes = () => size.replaceChildren(choose([[true, "Computer"], [false, "Phone"]], big, v => { big = v; sizes(); fit(); setTimeout(show, 60); }, "Preview size")); sizes();
  add(out, [h("div", { class: "edit" }, form, h("div", { class: "side" }, h("div", { class: "row between" }, size, h("a", { href: SITE, target: "_blank", rel: "noopener" }, "Open the website")), hold, h("div", { class: "row" }, save, note)))]);
  const v = view, tick = setInterval(() => { if (v !== view) { clearInterval(tick); removeEventListener("message", got); removeEventListener("resize", fit); } }, 1000);
  addEventListener("resize", fit); requestAnimationFrame(() => setTimeout(fit)); setTimeout(fit, 400);
}

(async () => { await Promise.allSettled([status(), whoami()]); await route(); setInterval(() => { if (!document.hidden && location.hash.replace(/^#\/?/, "")) status().catch(() => {}); }, 15000); })();
