#!/usr/bin/env python3
"""Builds altstore/source.json (an AltStore / SideStore source) from altstore/apps.json.

Apps come from three places:
  * {"repo": "owner/name"}  -> the .ipa files attached to that repo's GitHub releases
  * {"url": "https://.../App.ipa"} -> a direct link to an .ipa
  * any .ipa dropped into altstore/ipas/

Everything AltStore needs (bundle ID, version, build number, size, entitlements,
privacy strings, minimum iOS, icon) is read straight out of each .ipa, so it always
matches what AltStore checks at install time. Only Python's standard library is used.
"""
import json, os, re, struct, sys, tempfile, urllib.request, zipfile, plistlib, zlib, datetime, hashlib

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://scouted444.github.io/altstore"
CACHE_PATH = os.path.join(ROOT, "cache.json")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
CATEGORIES = {"developer", "entertainment", "games", "lifestyle", "other", "photo-video", "social", "utilities"}


def http(url, accept=None):
    req = urllib.request.Request(url, headers={"User-Agent": "scouted444-altstore"})
    if accept:
        req.add_header("Accept", accept)
    if TOKEN and "api.github.com" in url:
        req.add_header("Authorization", "Bearer " + TOKEN)
    return urllib.request.urlopen(req, timeout=120)


def github_releases(repo):
    with http(f"https://api.github.com/repos/{repo}/releases?per_page=20", "application/vnd.github+json") as r:
        return [x for x in json.load(r) if not x.get("draft")]


# ---------------------------------------------------------------- reading an .ipa

def entitlements_from_binary(data):
    """Pulls the entitlements plist out of a signed Mach-O (each slice of a fat binary has one)."""
    found = {}
    i = 0
    while True:
        i = data.find(b"\xfa\xde\x71\x71", i)  # CSMAGIC_EMBEDDED_ENTITLEMENTS
        if i < 0:
            break
        n = struct.unpack(">I", data[i + 4:i + 8])[0]
        blob = data[i + 8:i + n]
        if blob.lstrip().startswith(b"<?xml"):
            try:
                found.update(plistlib.loads(blob))
            except Exception:
                pass
        i += 8
    return found


def fix_cgbi_png(raw):
    """Xcode squeezes app icons into Apple's 'CgBI' PNG variant that browsers can't show. Undo it."""
    if raw[12:16] != b"CgBI":
        return raw
    pos, chunks, idat = 8, [], b""
    w = h = 0
    while pos < len(raw):
        length = struct.unpack(">I", raw[pos:pos + 4])[0]
        kind = raw[pos + 4:pos + 8]
        body = raw[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            w, h = struct.unpack(">II", body[:8])
            chunks.append((kind, body))
        elif kind == b"IDAT":
            idat += body
        elif kind == b"IEND":
            break
        elif kind != b"CgBI":
            chunks.append((kind, body))
    pixels = zlib.decompress(idat, -15)
    stride = w * 4
    out = bytearray()
    prev = bytearray(stride)
    for y in range(h):
        f = pixels[y * (stride + 1)]
        line = bytearray(pixels[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for x in range(stride):
            a = line[x - 4] if x >= 4 else 0
            b = prev[x]
            c = prev[x - 4] if x >= 4 else 0
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = line
        for x in range(0, stride, 4):  # BGRA -> RGBA
            line[x], line[x + 2] = line[x + 2], line[x]
        out += b"\x00" + line

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    for kind, body in chunks:
        if kind == b"IHDR":
            png += chunk(kind, body)
    png += chunk(b"IDAT", zlib.compress(bytes(out), 9)) + chunk(b"IEND", b"")
    return png


def inspect_ipa(path):
    z = zipfile.ZipFile(path)
    names = z.namelist()
    app = next(n.split("/")[1] for n in names if re.match(r"Payload/[^/]+\.app/Info\.plist$", n))
    base = f"Payload/{app}/"
    info = plistlib.loads(z.read(base + "Info.plist"))

    privacy, ents = {}, {}
    bundles = [base] + sorted({m.group(0) for n in names for m in [re.match(re.escape(base) + r"(PlugIns|Extensions)/[^/]+\.appex/", n)] if m})
    for b in bundles:
        try:
            bi = info if b == base else plistlib.loads(z.read(b + "Info.plist"))
        except KeyError:
            continue
        for k, v in bi.items():
            if k.startswith("NS") and k.endswith("UsageDescription") and isinstance(v, str):
                privacy.setdefault(k, v)
        exe = bi.get("CFBundleExecutable")
        if exe and (b + exe) in names:
            ents.update(entitlements_from_binary(z.read(b + exe)))
    for k in ("application-identifier", "com.apple.developer.team-identifier"):
        ents.pop(k, None)

    icon = None
    icon_names = []
    for key in ("CFBundleIcons", "CFBundleIcons~ipad"):
        icon_names += info.get(key, {}).get("CFBundlePrimaryIcon", {}).get("CFBundleIconFiles", [])
    candidates = [n for n in names if n.startswith(base) and n.count("/") == 2 and n.lower().endswith(".png")
                  and any(n[len(base):].startswith(i) for i in icon_names or ["AppIcon"])]
    if candidates:
        best = max(candidates, key=lambda n: z.getinfo(n).file_size)
        try:
            icon = fix_cgbi_png(z.read(best))
        except Exception:
            icon = None

    return {
        "bundleIdentifier": info["CFBundleIdentifier"],
        "name": info.get("CFBundleDisplayName") or info.get("CFBundleName") or app[:-4],
        "version": str(info.get("CFBundleShortVersionString", "1.0")),
        "buildVersion": str(info.get("CFBundleVersion", "1")),
        "minOSVersion": info.get("MinimumOSVersion"),
        "entitlements": sorted(ents.keys()),
        "privacy": privacy,
        "size": os.path.getsize(path),
        "icon": icon,
    }


# ---------------------------------------------------------------- building the source

def load_cache():
    try:
        return json.load(open(CACHE_PATH))
    except Exception:
        return {}


def describe(url, cache, key=None):
    """Metadata for one .ipa, from the cache when this exact file was seen before."""
    key = key or url
    if key in cache:
        return cache[key]
    with tempfile.NamedTemporaryFile(suffix=".ipa", delete=False) as f:
        tmp = f.name
        with http(url) as r:
            while chunk := r.read(1 << 20):
                f.write(chunk)
    try:
        meta = inspect_ipa(tmp)
    finally:
        os.unlink(tmp)
    save_icon(meta)
    cache[key] = meta
    return meta


def save_icon(meta):
    icon = meta.pop("icon", None)
    if icon:
        name = re.sub(r"[^A-Za-z0-9._-]", "_", meta["bundleIdentifier"]) + ".png"
        open(os.path.join(ROOT, "icons", name), "wb").write(icon)
        meta["iconFile"] = name


def plain(md):
    """GitHub release notes (Markdown/HTML) -> plain text for AltStore's 'What's New'."""
    if not md:
        return ""
    md = re.sub(r"<sub>.*?</sub>", "", md, flags=re.S)
    md = re.sub(r"<[^>]+>", "", md)
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"[*_`]{1,3}", "", md)
    md = re.sub(r"^#+\s*", "", md, flags=re.M)
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip()


def version_entry(meta, url, date, notes):
    v = {
        "version": meta["version"],
        "buildVersion": meta["buildVersion"],
        "date": date,
        "downloadURL": url,
        "size": meta["size"],
    }
    notes = plain(notes)
    if notes:
        v["localizedDescription"] = notes[:2000]
    if meta.get("minOSVersion"):
        v["minOSVersion"] = meta["minOSVersion"]
    return v


def main():
    cfg = json.load(open(os.path.join(ROOT, "apps.json")))
    keep = int(cfg.get("keepVersions", 5))
    cache = load_cache()
    apps = {}
    problems = []

    def add(entry, meta, version):
        bid = meta["bundleIdentifier"]
        app = apps.get(bid)
        if not app:
            icon = entry.get("iconURL") or (f"{SITE}/icons/{meta['iconFile']}" if meta.get("iconFile") else f"{SITE}/icons/source.png")
            category = entry.get("category", "other")
            app = apps[bid] = {
                "name": entry.get("name") or meta["name"],
                "bundleIdentifier": bid,
                "developerName": entry.get("developerName", "Scouted444"),
                "subtitle": entry.get("subtitle", ""),
                "localizedDescription": entry.get("description") or entry.get("subtitle") or meta["name"],
                "iconURL": icon,
                "tintColor": entry.get("tintColor", cfg["source"].get("tintColor", "#1F3CFF")),
                "category": category if category in CATEGORIES else "other",
                "screenshots": entry.get("screenshots", []),
                "versions": [],
                "appPermissions": {"entitlements": meta["entitlements"], "privacy": meta["privacy"]},
            }
            if not app["subtitle"]:
                del app["subtitle"]
        if len(app["versions"]) < keep and not any(v["buildVersion"] == version["buildVersion"] and v["version"] == version["version"] for v in app["versions"]):
            app["versions"].append(version)

    for entry in cfg.get("apps", []):
        try:
            if "repo" in entry:
                pattern = re.compile(entry.get("asset", r".*\.ipa$").replace(".", r"\.").replace("*", ".*") + "$", re.I) \
                    if "asset" in entry else re.compile(r".*\.ipa$", re.I)
                for rel in github_releases(entry["repo"]):
                    for asset in rel.get("assets", []):
                        if pattern.match(asset["name"]):
                            url = asset["browser_download_url"]
                            meta = describe(url, cache, key=f"{url}#{asset['id']}#{asset['size']}")
                            add(entry, meta, version_entry(meta, url, rel["published_at"], rel.get("body") or rel.get("name")))
                            break
            elif "url" in entry:
                meta = describe(entry["url"], cache)
                add(entry, meta, version_entry(meta, entry["url"], entry.get("date", datetime.date.today().isoformat()), entry.get("notes")))
        except Exception as e:
            problems.append(f"{entry.get('repo') or entry.get('url')}: {e}")

    # IPAs uploaded straight into altstore/ipas/
    ipa_dir = os.path.join(ROOT, "ipas")
    for fn in sorted(os.listdir(ipa_dir)) if os.path.isdir(ipa_dir) else []:
        if not fn.lower().endswith(".ipa"):
            continue
        path = os.path.join(ipa_dir, fn)
        digest = hashlib.sha1(open(path, "rb").read()).hexdigest()
        key = f"local:{fn}:{digest}"
        try:
            if key not in cache:
                meta = inspect_ipa(path)
                save_icon(meta)
                meta["date"] = datetime.datetime.fromtimestamp(os.path.getmtime(path), datetime.timezone.utc).date().isoformat()
                cache[key] = meta
            meta = cache[key]
            extra = next((a for a in cfg.get("apps", []) if a.get("file") == fn), None) \
                or next((a for a in cfg.get("apps", []) if a.get("bundleIdentifier") == meta["bundleIdentifier"]), {})
            url = f"{SITE}/ipas/{urllib.request.quote(fn)}"
            add(extra, meta, version_entry(meta, url, meta.get("date", datetime.date.today().isoformat()), None))
        except Exception as e:
            problems.append(f"ipas/{fn}: {e}")

    for app in apps.values():
        app["versions"].sort(key=lambda v: v["date"], reverse=True)
        # Back-compat fields for older AltStore / SideStore versions.
        latest = app["versions"][0]
        app.update({"version": latest["version"], "versionDate": latest["date"],
                    "downloadURL": latest["downloadURL"], "size": latest["size"]})

    src = dict(cfg["source"])
    src["apps"] = sorted(apps.values(), key=lambda a: a["name"].lower())
    src["featuredApps"] = [a["bundleIdentifier"] for a in src["apps"]][:5]
    src["news"] = cfg.get("news", [])
    src["generated"] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")

    json.dump(src, open(os.path.join(ROOT, "source.json"), "w"), indent=2, ensure_ascii=False)
    json.dump(cache, open(CACHE_PATH, "w"), indent=1, sort_keys=True)
    print(f"source.json: {len(src['apps'])} app(s): " + ", ".join(f"{a['name']} {a['version']} ({a['versions'][0]['buildVersion']})" for a in src["apps"]))
    for p in problems:
        print("::warning::" + p)


if __name__ == "__main__":
    sys.exit(main())
