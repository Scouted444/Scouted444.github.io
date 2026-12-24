"use strict";
{
if (location.hash.startsWith("#/")) location.replace("dashboard/" + location.hash); // links from before the site existed

const $ = s => document.querySelector(s), W = window.World, calm = matchMedia("(prefers-reduced-motion: reduce)");
const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
if (!W) document.body.classList.add("flatland");

// ---- pixel icons, drawn for this site ----
const INK = { k: "#1b1b22", g: "#3fcf6a", G: "#1f8a45", w: "#f2f4f5", b: "#a06a35", B: "#6b4320", y: "#f6d03d", s: "#b9bec4", d: "#5b6168", t: "#ecd9ab", r: "#d8433a", c: "#38b6c4", p: "#c39bff", P: "#7a4fd0" };
const ART = {
  sell: "....kkkk....|...kggggk...|..kgwggGGk..|..kgwgggGk..|..kgwgggGk..|..kgwgggGk..|..kgggggGk..|..kgggggGk..|..kggggGGk..|...kgGGGk...|....kkkk....",
  crates: ".kkkkkkkkkk.|kbbbbbbbbbbk|kbbbbbbbbbbk|kBBBBssBBBBk|kkkkkssskkkk|kbbbbssbbbbk|kbbbbbbbbbbk|kbbbbbbbbbbk|kBBBBBBBBBBk|.kkkkkkkkkk.",
  market: ".......kk...|......kbbk..|.....kbbbbk.|....kyybbbbk|...kbbyybbk.|....kbbyyk..|...kBkbbk...|..kBk.kk....|.kBk........|kBk.kkkkkk..|kk..kssssk..|....kkkkkk..",
  afk: "........kkk.|.......kppk.|......kpwpk.|.....kpwpPk.|....kpwppPk.|...kpwppPk..|..kpwppPk...|..kpppPk....|.kppPPk.....|.kPPkk......|.kkk........",
  jump: ".........kk.|.......kkwk.|......kwswk.|.....kwswwk.|....kwswwk..|...kwswwsk..|...kswwwk...|..kswwsk....|..kwskk.....|.kskk.......|kBk.........|kk..........",
  join: "..kkkkkkkk..|.kbbbbbbbbk.|.kbBBkbBBkk.|.kbBBkbBBkk.|.kbbbbbbbbk.|.kbBBkbBBkk.|.kbBBkbBBkk.|.kbbbbbybbk.|.kbBBkbBBkk.|.kbBBkbBBkk.|.kbbbbbbbbk.|..kkkkkkkk..",
  news: "..........kk|........kkrk|kkkkkkkkrrrk|krrwrrrrrrrk|krrwrrrrrrrk|krrwrrrrrrrk|kkkkkkkkrrrk|.kttk...kkrk|.kttk.....kk|..kttk......|..kkkk......"
};
function icon(k) { const c = el("canvas"), x = c.getContext("2d"), r = ART[k].split("|"), o = (12 - r.length) >> 1; c.width = c.height = 12; r.forEach((l, j) => [...l].forEach((p, i) => { if (INK[p]) { x.fillStyle = INK[p]; x.fillRect(i, j + o, 1, 1); } })); return c; }
{ const c = el("canvas"), x = c.getContext("2d"); c.width = c.height = 16; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = 112 + (r() - .5) * 20 + (r() < .12 ? 16 : 0) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1); } document.documentElement.style.setProperty("--stone", `url(${c.toDataURL()})`); }

// ---- what the page says ----
const usd = c => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0 });
const short = c => { let v = c / 100, i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return "$" + (i ? Math.floor(v * 100) / 100 : Math.floor(v)) + ["", "K", "M", "B", "T"][i]; };
const safe = u => /^https?:\/\/[^\s]+$/i.test(u || "") ? u : null;
const PAY = [["netherite_scrap", "Netherite scrap", 150000], ["diamond", "Diamond", 20000], ["iron_ingot", "Iron ingot", 1600], ["gunpowder", "Gunpowder", 900], ["wheat", "Wheat", 400]];
const CFG = window.LEDGE || {}, API = CFG.api ? CFG.api.replace(/\/+$/, "") + "/api/" : "api/";
let site = structuredClone(CFG), live = null, prices = null, sales = [], splash = "", closed = false;

/** /commands in any text are picked out in yellow, like the game does. */
function words(text) { const p = el("p"), s = el("span"); for (const w of String(text || "").split(/(\/[a-z]+)/i)) s.append(/^\/[a-z]+$/i.test(w) ? el("b", w, "cmd") : w); p.append(s); return p; }
const rows = l => { const u = el("ul", null, "tab"); for (const [a, b] of l) { const i = el("li"); i.append(el("span", a), el("b", b)); u.append(i); } return u; };
function button(label, href, note) { const b = el(href ? "a" : "button", null, "stone"); if (href) { b.href = href; if (/^http/.test(href)) b.rel = "noopener"; } else b.type = "button"; const s = el("span", label); if (note) s.append(el("small", note)); b.append(s); return b; }
function copy() {
  const a = address(), b = button(a ? "Copy server address" : "Opening soon", null, a || null);
  if (a) b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(a); } catch { const i = el("input"); i.value = a; document.body.append(i); i.select(); document.execCommand("copy"); i.remove(); } b.firstChild.firstChild.textContent = "Copied"; setTimeout(() => { b.firstChild.firstChild.textContent = "Copy server address"; }, 1600); });
  return b;
}
const address = () => site.address || (live && live.address) || (live && !CFG.api && location.host.replace(/:25565$/, "")) || "";
const board = () => site.dashboard && safe(site.dashboard) || (live || CFG.api ? "dashboard/" : site.address ? `http://${site.address.includes(":") ? site.address : site.address + ":25565"}/dashboard` : null);
function menu() { const m = el("div", null, "menu"); m.append(copy()); const l = []; if (board()) l.push(button("Dashboard", board())); for (const k of (site.links || []).slice(0, 4)) if (k.label && safe(k.url)) l.push(button(k.label, safe(k.url))); if (l.length % 2) l.at(-1).classList.add("wide"); m.append(...l); return m; }

let stops = [];
function build() {
  const y = scrollY, main = $("#trip"), out = [], on = Object.keys(site.stops || {}).filter(k => ART[k] && site.stops[k].on !== false && site.stops[k].title);
  stops = ["title", ...on, "join"];
  document.title = site.name || "Minecraft server";
  const t = el("section"); t.id = "title"; const inner = el("div"); inner.style.width = "min(460px,100%)"; const m = menu();
  t.append(el("h1", site.name, "off")); inner.append(m); if (live) { const n = live.online.length; inner.append(el("p", closed ? "Closed for maintenance" : live.asleep ? "The server is asleep. Start it from the dashboard" : n ? `${n} playing right now` : "Nobody's on. Be first.", "hint")); } else inner.append(el("p", "Scroll to look around", "hint")); t.append(inner, el("span", `Minecraft Java ${live?.version || site.version || ""}`, "corner l"), el("span", "Not an official Minecraft product", "corner r")); out.push(t);
  for (const k of on) {
    const s = el("section", null, "stop" + (W && W.side(k) > 0 ? " r" : "")), b = el("div", null, "say"); s.id = k;
    b.append(el("h2", site.stops[k].title), words(site.stops[k].text));
    if (k === "sell") b.append(rows(PAY.map(([i, n, c]) => [n, usd(prices?.get(i) ?? c)])));
    if (k === "market" && sales.length) b.append(rows(sales.slice(0, 4).map(x => [(x.n > 1 ? x.n + "x " : "") + x.name, short(x.price)])));
    s.append(b); out.push(s);
  }
  const f = el("section"); f.id = "fall"; for (const x of site.falling || []) if (x.title) { const b = el("div", null, "say"); b.append(el("h2", x.title), words(x.text)); f.append(b); } out.push(f);
  const j = el("section"), b = el("div", null, "say"); j.id = "join"; b.append(el("h2", site.joinTitle || "Join"), words(site.joinText), menu());
  const r = site.rules || []; if (r.length) { const d = el("details"), o = el("ol"); d.append(el("summary", "Rules")); o.append(...r.map(x => el("li", x))); d.append(o); b.append(d); }
  b.append(el("p", "Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.", "fine")); j.append(b); out.push(j);
  main.replaceChildren(...out);
  $("#bar").replaceChildren(...stops.map(k => { const a = el("a"); a.href = "#" + k; a.title = k === "title" ? "Start" : k === "join" ? "Join" : site.stops[k].title; a.setAttribute("aria-label", a.title); if (k === "title") { const i = el("img"); i.src = "ledge.png"; i.alt = ""; a.append(i); } else a.append(icon(k)); a.addEventListener("click", e => { e.preventDefault(); scrollTo({ top: centre(k), behavior: calm.matches ? "auto" : "smooth" }); }); return a; }));
  let sp = $("#splash"); if (!sp) { sp = el("div"); sp.id = "splash"; document.body.append(sp); }
  const list = (site.splashes || []).filter(Boolean); if (!list.includes(splash)) splash = list[Math.random() * list.length | 0] || ""; sp.textContent = splash;
  const n = $("#toast"); n.hidden = !(site.notice?.on && site.notice.text); if (!n.hidden) { const d = el("div"); d.append(el("h2", site.notice.title || "News"), el("p", site.notice.text)); n.replaceChildren(icon("news"), d); }
  hud(); W?.stops(stops); scrollTo(0, y); move();
}
function hud() {
  const b = $("#board"); b.hidden = !live || live.players == null;
  if (!b.hidden) { const r = [["Online", `${live.online.length}/${live.max}`], ["For sale", live.listings], ["Orders", live.orders], ["Players", live.players]]; if (live.keyall > Date.now()) r.push(["Key all", Math.ceil((live.keyall - Date.now()) / 60000) + "m"]); b.replaceChildren(el("h2", site.name), ...r.map(([k, v]) => { const d = el("div"); d.append(el("span", k), el("b", v)); return d; })); }
  $("#log").replaceChildren(...sales.slice(0, 5).reverse().map(x => { const l = el("li", (x.n > 1 ? x.n + "x " : "") + x.name + " sold for "); l.append(el("b", short(x.price))); return l; }));
}

// ---- scrolling is flying ----
const centre = k => { const e = document.getElementById(k); if (!e) return 0; if (k === "title") return 0; if (k === "join") return document.documentElement.scrollHeight - innerHeight; return innerWidth <= 860 ? e.offsetTop + e.offsetHeight - innerHeight * 1.47 : e.offsetTop + e.offsetHeight / 2 - innerHeight / 2; };
function move() {
  const y = scrollY, c = stops.map(centre); let i = 0; while (i < c.length - 2 && y >= c[i + 1]) i++;
  const u = Math.max(0, Math.min(stops.length - 1, i + (y - c[i]) / Math.max(1, c[i + 1] - c[i]))), near = Math.round(u);
  W?.go(u);
  document.querySelectorAll(".stop").forEach((e, k) => e.firstChild.style.setProperty("--o", Math.max(0, Math.min(1, 1.9 - Math.abs(u - k - 1) * 3.4))));
  const b = $("#bar"); [...b.children].forEach((a, k) => k === near ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); b.style.setProperty("--xp", Math.min(100, y / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100));
  const edge = Math.max(0, 1 - u * 2.4); $("#splash").style.opacity = edge; $("#splash").hidden = edge === 0 || !splash; $("#log").style.opacity = u > stops.length - 1.4 || innerWidth < 1100 ? 0 : 1; $("#board").style.opacity = W && W.side(stops[near]) > 0 ? 0 : 1;
}
addEventListener("scroll", move, { passive: true }); addEventListener("resize", move);

const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]); else a[k] = b[k]; return a; };
let drawn = "";
function apply() {
  build(); W?.sky(site.sky === "server" && live?.time == null ? "sunset" : site.sky || "server", live?.time);
  const key = site.name + "|" + site.logo; if (key !== drawn) { drawn = key; document.fonts.load("200px Pixel").then(() => W?.logo(site.name || "SMP", site.logo)); }
}
// the dashboard's Site page shows edits here before they're saved
addEventListener("message", e => { if (e.origin !== location.origin || !e.data || e.data.ledge !== "preview") return; site = merge(structuredClone(window.LEDGE), e.data.site); apply(); if (e.data.stop) scrollTo({ top: e.data.stop === "fall" ? document.getElementById("fall").offsetTop + innerHeight * .4 : centre(e.data.stop), behavior: "auto" }); });
if (parent !== self) try { parent.postMessage({ ledge: "ready" }, location.origin); } catch { /* embedded somewhere else */ }

const json = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
async function home(first) { // the game server itself is serving this page
  const s = await json(API + "status"); if (!Array.isArray(s?.online)) throw 0;
  const was = live && live.online.length + closed + !!live.asleep; live = s; closed = !!s.closed;
  if (first) { const [o, p, q] = await Promise.all([json(API + "site"), json(API + "prices").catch(() => []), json(API + "sales").catch(() => [])]); if (parent === self) site = merge(site, o); if (!site.address && s.address) site.address = s.address; if (!CFG.api && s.name) site.name = s.name; prices = new Map(p.map(x => [x.id, x.price])); sales = q; apply(); }
  else { sales = await json(API + "sales").catch(() => sales); hud(); if (site.sky === "server") W?.sky("server", s.time); if (was !== s.online.length + closed + !!s.asleep) { const h = $(".hint"); if (h) h.textContent = closed ? "Closed for maintenance" : s.asleep ? "The server is asleep. Start it from the dashboard" : s.online.length ? `${s.online.length} playing right now` : "Nobody's on. Be first."; } }
  setTimeout(() => home().catch(() => setTimeout(() => home().catch(() => {}), 30000)), 15000);
}
async function away() { if (!site.address) return; const s = await json("https://api.mcsrvstat.us/3/" + encodeURIComponent(site.address)); $(".hint").textContent = s.online ? (s.players?.online ? `${s.players.online} playing right now` : "Nobody's on. Be first.") : "The server is offline right now"; }
apply();
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
home(true).catch(() => away().catch(() => {}));
}
