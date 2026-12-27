"use strict";
{
if (location.hash.startsWith("#/")) location.replace("dashboard/" + location.hash); // links from before the site existed

const $ = s => document.querySelector(s), W = window.World, calm = matchMedia("(prefers-reduced-motion: reduce)");
const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
if (!W) document.body.classList.add("flatland");

// ---- items ----
const ICON = { title: "grass_block", sell: "emerald", crates: "chest", wheel: "target", knight: "diamond_sword", king: "golden_helmet", market: "writable_book", afk: "amethyst_shard", jump: "elytra", join: "oak_door" };
const nice = id => id.split("_").map((w, i) => /^(of|the|and)$/.test(w) && i ? w : w[0].toUpperCase() + w.slice(1)).join(" ");
const pic = id => window.ItemPic?.(id) || el("span", null, "pic");
/** An inventory slot: item, how many, what's written under it, and what the tooltip says. */
function slot(id, n, under, name, more, shine) {
  const b = el("button", null, "slot" + (shine ? " shine" : "")); b.type = "button"; b.append(pic(id)); if (n > 1) b.append(el("i", n)); const t = name || nice(id); b.setAttribute("aria-label", [t, more, under].filter(Boolean).join(", ")); b.tip = [t, more, shine]; const c = el("div", null, "cell"); c.append(b); if (under) c.append(el("span", under)); return c;
}
function gui(title, list, cols) { const g = el("div", null, "gui"); g.append(el("h3", title)); const l = el("div", null, "slots"); l.style.setProperty("--n", cols); if (cols < 5) g.classList.add("small"); l.append(...list); g.append(l); return g; }

// ---- the next boss ----
const BOSSES = ["The Boss Knight", "Cinder, Queen of Ash", "The Echo", "Old Tusk", "The Hexer", "Webmother", "Rustjaw", "The Hollow", "Captain Brine"]; let bossNow = null; // same order as Foe.java
/** What the server says, or the usual 7 PM Eastern worked out here while it's asleep. */
function nextBoss() {
  const now = Date.now(); if (bossNow?.live || bossNow?.at > now) return bossNow;
  for (let d = 0; d < 2; d++) { const day = new Date(now + d * 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" }); for (const h of [23, 24]) { const at = Date.parse(day + "T00:00:00Z") + h * 36e5; if (+new Date(at).toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }) === 19 && at > now) return { at, name: BOSSES[(Date.parse(day) / 864e5 + 7) % BOSSES.length] }; } }
}
function tick() { const c = document.getElementById("clock"), n = c && nextBoss(); if (!n) return; const s = Math.max(0, (n.at - Date.now()) / 1000 | 0), p = v => String(v).padStart(2, "0"); c.firstChild.textContent = n.live ? "Fighting now" : `${p(s / 3600 | 0)}:${p((s / 60 | 0) % 60)}:${p(s % 60)}`; c.lastChild.textContent = n.live ? n.name : "until " + n.name; }
setInterval(tick, 1000);

// ---- what the page says ----
const usd = c => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0 });
const short = c => { let v = c / 100, i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return "$" + (i ? Math.floor(v * 100) / 100 : Math.floor(v)) + ["", "K", "M", "B", "T"][i]; };
const safe = u => /^https?:\/\/[^\s]+$/i.test(u || "") ? u : null;
const PAY = [["netherite_scrap", 150000], ["diamond", 20000], ["blaze_rod", 2500], ["emerald", 2500], ["ender_pearl", 1800], ["iron_ingot", 1600], ["gunpowder", 900], ["wheat", 400], ["string", 350], ["oak_log", 300]];
const LOOT = {
  sell: () => gui("Sell", PAY.map(([i, c]) => slot(i, 0, usd(prices?.get(i) ?? c), null, "for each one")), 5),
  crates: () => gui("Pick one", [slot("diamond", 12, null, null, "Common crate"), slot("diamond_sword", 0, null, null, "Common crate", 1), slot("golden_apple", 8, null, null, "Common crate"), slot("totem_of_undying", 3, null, null, "Rare crate"), slot("shulker_box", 2, null, null, "Rare crate"), slot("enchanted_book", 0, null, "Mending book", "Rare crate", 1), slot("elytra", 0, null, null, "Amethyst crate", 1), slot("netherite_chestplate", 0, null, null, "Amethyst crate", 1), slot("blaze_spawn_egg", 0, null, "Blaze spawner", "Amethyst crate"), slot("diamond_pickaxe", 0, null, "Amethyst pickaxe", "Mines 3x3", 1)], 5),
  wheel: () => gui("Prizes", [slot("netherite_sword", 0, "1 in 2,500", "Ledgebreaker", "Sharpness 8. Every 5th hit calls lightning", 1), slot("netherite_pickaxe", 0, "1 in 1,667", "Cliffcracker", "Mines 3x3 and smelts the ore", 1), slot("elytra", 0, "1 in 667"), slot("totem_of_undying", 0, "1 in 83"), slot("diamond", 3, "1 in 8")], 5),
  knight: () => gui("For winning", [slot("gold_ingot", 0, "$5,000+", "Money", "More if you hit harder"), slot("amethyst_shard", 10, "or more", "Shards"), slot("trial_key", 0, "for all", "Common key"), slot("ominous_trial_key", 0, "top hit", "Rare key", "For the most damage"), slot("netherite_helmet", 0, "forever", "Knight's judgment", "A kill effect you can't buy", 1)], 5),
  king: () => gui("For the winner", [slot("gold_ingot", 0, "$10,000", "Money"), slot("amethyst_shard", 20, "shards", "Shards"), slot("trial_key", 0, "1 key", "Common key")], 3),
  market: () => { const l = sales.length ? sales : [["netherite_sword", 1], ["elytra", 1], ["ancient_debris", 12], ["golden_carrot", 64]].map(([id, n]) => ({ id, n, name: nice(id) })), g = el("div", null, "gui"); g.append(el("h3", sales.length ? "Just sold" : "Auction house")); const u = el("ul", null, "lots"); for (const x of l.slice(0, 4)) { const i = el("li"), b = el("span", null, "slot"); b.append(pic(x.id)); if (x.n > 1) b.append(el("i", x.n)); i.append(b, el("span", x.name)); if (x.price) i.append(el("b", short(x.price))); u.append(i); } g.append(u); return g; },
  afk: () => gui("Shard shop", [slot("trial_key", 0, "40", "Common key", "40 shards"), slot("shulker_box", 0, "120", null, "120 shards"), slot("enchanted_golden_apple", 0, "250", null, "250 shards", 1), slot("diamond_pickaxe", 0, "900", "Amethyst pickaxe", "900 shards. Mines 3x3", 1), slot("elytra", 0, "1,500", null, "1,500 shards")], 5)
};
const FELL = { "Stacking spawners": "spawner", "Daily quests": "writable_book", "Quests from players": "paper", "Bounties": "wither_skeleton_skull", "Teams of ten": "white_banner", "Amethyst tools": "diamond_pickaxe", "Kill effects": "firework_rocket", "Log out in a fight and you die": "totem_of_undying" };
const CFG = window.LEDGE || {}, API = CFG.api ? CFG.api.replace(/\/+$/, "") + "/api/" : "api/";
let site = structuredClone(CFG), live = null, prices = null, sales = [], splash = "", closed = false;

/** /commands in any text are picked out in yellow, like the game does. */
function words(text) { const p = el("p"), s = el("span"); for (const w of String(text || "").split(/(\/[a-z]+)/i)) s.append(/^\/[a-z]+$/i.test(w) ? el("b", w, "cmd") : w); p.append(s); return p; }
const rows = l => { const u = el("ul", null, "tab"); for (const [a, b, c] of l) { const i = el("li"); if (c) i.append(pic(c)); i.append(el("span", a), el("b", b)); u.append(i); } return u; };
function button(label, href, note) { const b = el(href ? "a" : "button", null, "stone"); if (href) { b.href = href; if (/^http/.test(href)) b.rel = "noopener"; } else b.type = "button"; const s = el("span", label); if (note) s.append(el("small", note)); b.append(s); return b; }
function copy() {
  const a = address(), b = button(a ? "Copy server address" : "Opening soon", null, a || null);
  if (a) b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(a); } catch { const i = el("input"); i.value = a; document.body.append(i); i.select(); document.execCommand("copy"); i.remove(); } b.firstChild.firstChild.textContent = "Copied"; setTimeout(() => { b.firstChild.firstChild.textContent = "Copy server address"; }, 1600); });
  return b;
}
const address = () => site.address || (live && live.address) || CFG.address || (live && !CFG.api && location.host.replace(/:25565$/, "")) || "";
const board = () => site.dashboard && safe(site.dashboard) || (live || CFG.api ? "dashboard/" : site.address ? `http://${site.address.includes(":") ? site.address : site.address + ":25565"}/dashboard` : null);
function menu() { const m = el("div", null, "menu"); m.append(copy()); const l = []; if (board()) l.push(button("Dashboard", board())); for (const k of (site.links || []).slice(0, 4)) if (k.label && safe(k.url)) l.push(button(k.label, safe(k.url))); if (l.length % 2) l.at(-1).classList.add("wide"); m.append(...l); return m; }

let stops = [];
function build() {
  const y = scrollY, main = $("#trip"), out = [], on = Object.keys(site.stops || {}).filter(k => ICON[k] && k !== "title" && k !== "join" && site.stops[k].on !== false && site.stops[k].title);
  stops = ["title", ...on, "join"];
  document.title = site.name || "Minecraft server";
  const t = el("section"); t.id = "title"; const inner = el("div"); inner.style.width = "min(460px,100%)"; const m = menu();
  t.append(el("h1", site.name, "off")); inner.append(m); if (live) { const n = live.online.length; inner.append(el("p", closed ? "Closed for maintenance" : live.asleep ? "The server is asleep. Start it from the dashboard" : n ? `${n} playing right now` : "Nobody's on. Be first.", "hint")); } else inner.append(el("p", "Scroll to look around", "hint")); t.append(inner, el("span", `Minecraft Java ${live?.version || site.version || ""}${CFG.bedrockPort ? " and Bedrock" : ""}`, "corner l"), el("span", "Not an official Minecraft product", "corner r")); out.push(t);
  for (const k of on) {
    const s = el("section", null, "stop" + (W && W.side(k) > 0 ? " r" : "")), b = el("div", null, "say"); s.id = k;
    b.append(el("h2", site.stops[k].title), words(site.stops[k].text));
    if (k === "knight") { const c = el("p", null, "clock"); c.id = "clock"; c.append(el("b"), el("span")); b.append(c); tick(); }
    if (LOOT[k]) b.append(LOOT[k]());
    s.append(b); out.push(s);
  }
  const f = el("section"); f.id = "fall"; for (const x of site.falling || []) if (x.title) { const b = el("div", null, "say"), h = el("h2"); const i = el("span", null, "slot"); i.append(pic(x.icon || FELL[x.title] || "feather")); h.append(i, x.title); b.append(h, words(x.text)); f.append(b); } out.push(f);
  const j = el("section"), b = el("div", null, "say"); j.id = "join"; b.append(el("h2", site.joinTitle || "Join"), words(site.joinText === "Add the server in Minecraft: Java Edition and type /menu when you're in." ? CFG.joinText : site.joinText), menu()); if (address() && CFG.bedrockPort) b.append(rows([["Java", address(), "grass_block"], ["Bedrock", address(), "bedrock"], ["Bedrock port", CFG.bedrockPort, "compass"]]));
  const r = site.rules || []; if (r.length) { const d = el("details"), o = el("ol"); d.append(el("summary", "Rules")); o.append(...r.map(x => el("li", x))); d.append(o); b.append(d); }
  { const p = el("p", "Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft. Backup textures: ", "fine"), link = (t, h) => { const a = el("a", t); a.href = h; a.rel = "noopener"; return a; }; p.append(link("Trailers Vision", "https://modrinth.com/resourcepack/trailers-vision"), " by DiamondIsntHere and Roxtro, edited, ", link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")); j.append(b, p); } out.push(j);
  main.replaceChildren(...out);
  $("#bar").style.setProperty("--n", stops.length - 1); $("#bar").replaceChildren(...stops.slice(1).map(k => { const a = el("a"); a.href = "#" + k; const n = k === "join" ? "Join" : site.stops[k].title; a.setAttribute("aria-label", n); a.tip = [n]; a.append(pic(ICON[k])); a.addEventListener("click", e => { e.preventDefault(); scrollTo({ top: centre(k), behavior: calm.matches ? "auto" : "smooth" }); }); return a; }));
  let sp = $("#splash"); if (!sp) { sp = el("div"); sp.id = "splash"; document.body.append(sp); }
  const list = (site.splashes || []).filter(Boolean); if (!list.includes(splash)) splash = list[Math.random() * list.length | 0] || ""; sp.textContent = splash;
  const n = $("#toast"); n.hidden = !(site.notice?.on && site.notice.text); if (!n.hidden) { const d = el("div"); d.append(el("h2", site.notice.title || "News"), el("p", site.notice.text)); n.replaceChildren(pic("bell"), d); }
  hud(); W?.stops(stops); scrollTo(0, y); move();
}
function hud() {
  const b = $("#board"); b.hidden = !live || live.players == null;
  if (!b.hidden) { const r = [["Online", `${live.online.length}/${live.max}`], ["For sale", live.listings], ["Orders", live.orders], ["Players", live.players]]; if (live.keyall > Date.now()) r.push(["Key all", Math.ceil((live.keyall - Date.now()) / 60000) + "m"]); b.replaceChildren(el("h2", site.name), ...r.map(([k, v]) => { const d = el("div"); d.append(el("span", k), el("b", v)); return d; })); }
  $("#log").replaceChildren(...sales.slice(0, 5).reverse().map(x => { const l = el("li"); l.append(pic(x.id), (x.n > 1 ? x.n + "x " : "") + x.name + " sold for ", el("b", short(x.price))); return l; }));
}

// ---- the game's own purple tooltip ----
{ const t = el("div"); t.id = "tip"; t.hidden = true; document.body.append(t); let on = null;
  const at = (n, x, y) => { on = n; t.replaceChildren(el("b", n.tip[0], n.tip[2] ? "rare" : ""), ...(n.tip[1] ? [el("span", n.tip[1])] : [])); t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px"; t.style.top = Math.max(8, y - h) + "px"; }, off = () => { on = null; t.hidden = true; }, find = e => { let n = e.target; while (n && !n.tip) n = n.parentNode; return n; };
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const n = find(e); n ? at(n, e.clientX + 16, e.clientY - 6) : on && off(); });
  addEventListener("click", e => { const n = find(e); if (n && n.classList.contains("slot") && n !== on) { const r = n.getBoundingClientRect(); at(n, r.left, r.top - 8); } else if (on) off(); });
  addEventListener("focusin", e => { const n = find(e); if (n && n.matches(":focus-visible")) { const r = n.getBoundingClientRect(); at(n, r.left, r.top - 8); } }); addEventListener("focusout", off); addEventListener("scroll", () => on && off(), { passive: true }); }

// ---- scrolling is flying ----
const centre = k => { const e = document.getElementById(k); if (!e) return 0; if (k === "title") return 0; if (k === "join") return document.documentElement.scrollHeight - innerHeight; return innerWidth <= 860 ? e.offsetTop + e.offsetHeight - innerHeight * 1.47 : e.offsetTop + e.offsetHeight / 2 - innerHeight / 2; };
function move() {
  const y = scrollY, c = stops.map(centre); let i = 0; while (i < c.length - 2 && y >= c[i + 1]) i++;
  const u = Math.max(0, Math.min(stops.length - 1, i + (y - c[i]) / Math.max(1, c[i + 1] - c[i]))), near = Math.round(u);
  W?.go(u); document.body.classList.toggle("top", u < .3); document.body.classList.toggle("down", u > stops.length - 1.6);
  document.querySelectorAll(".stop").forEach((e, k) => e.firstChild.style.setProperty("--o", Math.max(0, Math.min(1, 1.9 - Math.abs(u - k - 1) * 3.4))));
  const b = $("#bar"); [...b.children].forEach((a, k) => k + 1 === near ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); b.style.setProperty("--xp", Math.min(100, y / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100));
  const edge = Math.max(0, 1 - u * 2.4); $("#splash").style.opacity = edge; $("#splash").hidden = edge === 0 || !splash; $("#log").style.opacity = u > stops.length - 1.4 || innerWidth < 1100 || W && W.side(stops[near]) < 0 ? 0 : 1; $("#board").style.opacity = W && W.side(stops[near]) > 0 ? 0 : 1;
}
$("#mark").addEventListener("click", e => { e.preventDefault(); scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); });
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
  const s = await json(API + "status"); if (!Array.isArray(s?.online)) throw 0; bossNow = s.asleep ? null : s.boss || null; tick();
  const was = live && live.online.length + closed + !!live.asleep; live = s; closed = !!s.closed;
  if (first) { const [o, p, q] = await Promise.all([json(API + "site"), json(API + "prices").catch(() => []), json(API + "sales").catch(() => [])]); if (parent === self) site = merge(site, o); if (!site.address && s.address) site.address = s.address; if (!CFG.api && s.name) site.name = s.name; prices = new Map(p.map(x => [x.id, x.price])); sales = q; apply(); }
  else { sales = await json(API + "sales").catch(() => sales); hud(); if (site.sky === "server") W?.sky("server", s.time); if (was !== s.online.length + closed + !!s.asleep) { const h = $(".hint"); if (h) h.textContent = closed ? "Closed for maintenance" : s.asleep ? "The server is asleep. Start it from the dashboard" : s.online.length ? `${s.online.length} playing right now` : "Nobody's on. Be first."; } }
  setTimeout(() => home().catch(() => setTimeout(() => home().catch(() => {}), 30000)), 15000);
}
async function away() { if (!address()) return; const s = await json("https://api.mcsrvstat.us/3/" + encodeURIComponent(address())); $(".hint").textContent = s.online ? (s.players?.online ? `${s.players.online} playing right now` : "Nobody's on. Be first.") : "The server is offline right now"; }
apply();
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
home(true).catch(() => away().catch(() => {}));
}
