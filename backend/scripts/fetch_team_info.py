import argparse, datetime, difflib, hashlib, importlib, io, importlib.util, json, re, shutil, time, urllib.error, urllib.parse, urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

spec = importlib.util.spec_from_file_location(
    "lp", Path(__file__).with_name("fetch_player_countries.py")
)
assert spec and spec.loader
lp: Any = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lp)

RESTRICTED = {
    "100-thieves",
    "100-thieves-gc",
    "g2-esports",
    "g2-gozen",
    "mibr-1",
    "made-in-brazil",
    "fnatic",
    "paper-rex",
    "giantx-2",
    "karmine-corp-gc",
    "shopify-rebellion-gold",
    "shopify-rebellion-gold-2",
    "flyquest-red",
    "bar-a-esports",
    "sk-nebula",
}
REGIONS = {
    "na": "North America",
    "eu": "Europe",
    "emea": "EMEA",
    "ap": "Asia-Pacific",
    "pacific": "Pacific",
    "sa": "South America",
    "latam": "Latin America",
    "br": "Brazil",
    "kr": "Korea",
    "jp": "Japan",
    "cn": "China",
    "oce": "Oceania",
    "sea": "Southeast Asia",
    "mena": "Middle East and North Africa",
    "cis": "CIS",
    "am": "Americas",
    "americas": "Americas",
    "asia": "Asia",
    "china": "China",
    "latin america south": "Latin America",
    "lan": "Latin America",
    "las": "Latin America",
    "me": "Middle East",
    "asia-pacific": "Asia-Pacific",
    "apac": "Asia-Pacific",
    "latin america north": "Latin America",
    "japan": "Japan",
    "korea": "Korea",
    "europe": "Europe",
    "oceania": "Oceania",
    "southeast asia": "Southeast Asia",
}
LEAGUE_REGIONS = {
    "Game Changers NA": ("na", "north america"),
    "Game Changers BR": ("br", "sa", "brazil", "south america"),
    "Game Changers LATAM": ("latam", "latin america", "la", "lan", "las", "sa", "south america"),
    "Game Changers EMEA": ("eu", "emea", "mena", "me", "cis", "europe"),
    "Game Changers KR": ("kr", "korea"),
    "Game Changers JPN": ("jp", "japan"),
    "Game Changers Pacific": (
        "asia-pacific",
        "apac",
        "jp",
        "kr",
        "ap",
        "sea",
        "oce",
        "pacific",
        "asia",
        "southeast asia",
        "oceania",
    ),
    "Game Changers SEA": ("asia-pacific", "apac", "ap", "sea", "pacific", "asia", "southeast asia"),
    "Game Changers Oceania": ("asia-pacific", "apac", "ap", "oce", "pacific", "oceania"),
    "VCT Americas": (
        "na",
        "br",
        "latam",
        "latin america",
        "sa",
        "am",
        "americas",
        "north america",
        "south america",
    ),
}
LEAGUE_FALLBACK = {
    "Game Changers NA": "North America",
    "Game Changers BR": "Brazil",
    "Game Changers LATAM": "Latin America",
    "Game Changers EMEA": "EMEA",
    "Game Changers KR": "Korea",
    "Game Changers JPN": "Japan",
    "Game Changers Pacific": "Asia-Pacific",
    "Game Changers SEA": "Southeast Asia",
    "Game Changers Oceania": "Oceania",
    "Game Changers Championship": "International",
    "VCT Americas": "Americas",
    "VALORANT Masters": "International",
}
REGION_FLAGS = {
    "North America": "UsCa hd.png",
    "Europe": "eu_hd.png",
    "EMEA": "eu_hd.png",
    "Asia-Pacific": "Asia-pacific flag hd.png",
    "Pacific": "Asia flag hd.png",
    "South America": "Unasur hd.png",
    "Latin America": "MxUnasur hd.png",
    "Brazil": "br",
    "Korea": "kr",
    "Japan": "jp",
    "China": "cn",
    "Oceania": "anz hd.png",
    "Southeast Asia": "asean hd.png",
    "Middle East and North Africa": "Arab league hd.png",
    "CIS": "Cis hd.png",
    "Americas": "Americas flag hd.png",
    "Asia": "Asia flag hd.png",
    "Middle East": "Middle east flag hd.png",
    "International": "World hd.png",
}
HANDLE = re.compile(r"[\w.\-]+")
SISTERS = {
    "made-in-brazil": "mibr-1",
    "visa-kr-blaze": "kr-esports",
    "team-liquid-visa": "team-liquid",
}
NOISE = {"gc", "team", "esports", "gaming"}


def commons(files, cache):
    joined = "|".join(files)
    key = cache / ("commons-" + hashlib.md5(joined.encode()).hexdigest() + ".json")
    if key.exists():
        return json.loads(key.read_text())
    params = {
        "action": "query",
        "prop": "imageinfo",
        "iiprop": "url",
        "iiurlwidth": 96,
        "format": "json",
        "titles": "|".join("File:" + f for f in files),
    }
    req = urllib.request.Request(
        "https://liquipedia.net/commons/api.php?" + urllib.parse.urlencode(params),
        headers={"User-Agent": lp.UA, "Accept-Encoding": "gzip"},
    )
    time.sleep(lp.SLEEP)
    lp.REQUESTS += 1
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        data = json.loads(
            lp.gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
        )
    key.write_text(json.dumps(data))
    return data


def search(name, cache):
    key = cache / ("search-" + hashlib.md5(name.encode()).hexdigest() + ".json")
    if key.exists():
        return json.loads(key.read_text())
    params = {
        "action": "opensearch",
        "search": name,
        "limit": 5,
        "namespace": 0,
        "format": "json",
        "redirects": "resolve",
    }
    req = urllib.request.Request(
        "https://liquipedia.net/valorant/api.php?" + urllib.parse.urlencode(params),
        headers={"User-Agent": lp.UA, "Accept-Encoding": "gzip"},
    )
    time.sleep(lp.SLEEP)
    lp.REQUESTS += 1
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        titles = json.loads(
            lp.gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
        )[1]
    key.write_text(json.dumps(titles))
    return titles


def wiki_search(query, cache):
    key = cache / ("fulltext-" + hashlib.md5(query.encode()).hexdigest() + ".json")
    if key.exists():
        return json.loads(key.read_text())
    params = {
        "action": "query",
        "list": "search",
        "srsearch": query,
        "srlimit": 8,
        "srnamespace": 0,
        "srprop": "",
        "format": "json",
    }
    req = urllib.request.Request(
        "https://liquipedia.net/valorant/api.php?" + urllib.parse.urlencode(params),
        headers={"User-Agent": lp.UA, "Accept-Encoding": "gzip"},
    )
    time.sleep(lp.SLEEP)
    lp.REQUESTS += 1
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        data = json.loads(
            lp.gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
        )
    titles = [x["title"] for x in data.get("query", {}).get("search", []) if "/" not in x["title"]]
    key.write_text(json.dumps(titles))
    return titles


def logopedia(params, cache):
    key = cache / (
        "fandom-" + hashlib.md5(json.dumps(params, sort_keys=True).encode()).hexdigest() + ".json"
    )
    if key.exists():
        return json.loads(key.read_text())
    req = urllib.request.Request(
        "https://logos.fandom.com/api.php?" + urllib.parse.urlencode({**params, "format": "json"}),
        headers={"User-Agent": lp.UA, "Accept-Encoding": "gzip"},
    )
    time.sleep(lp.SLEEP)
    lp.REQUESTS += 1
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        data = json.loads(
            lp.gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
        )
    key.write_text(json.dumps(data))
    return data


def newest_logopedia_logo(name, cache):
    hits = (
        logopedia(
            {
                "action": "query",
                "list": "search",
                "srsearch": name,
                "srlimit": 5,
                "srnamespace": 0,
                "srprop": "",
            },
            cache,
        )
        .get("query", {})
        .get("search", [])
    )
    for title in [h["title"] for h in hits if "/" not in h["title"]]:
        if not similar(title, name):
            continue
        q = logopedia(
            {
                "action": "query",
                "prop": "revisions",
                "rvprop": "content",
                "rvslots": "main",
                "titles": title,
                "redirects": 1,
            },
            cache,
        ).get("query", {})
        page = next(iter(q.get("pages", {}).values()), {})
        text = (page.get("revisions") or [{}])[0].get("slots", {}).get("main", {}).get("*", "")
        if not re.search(r"\[\[Category:(Esports|Valorant) teams", text):
            continue
        files = re.findall(r"^\[\[File:([^|\]]+)", text, re.M)
        if not files:
            continue
        q = logopedia(
            {
                "action": "query",
                "prop": "imageinfo",
                "iiprop": "url",
                "iiurlwidth": 96,
                "titles": "File:" + files[-1],
            },
            cache,
        ).get("query", {})
        ii = (next(iter(q.get("pages", {}).values()), {}).get("imageinfo") or [{}])[0]
        url = ii.get("thumburl") or ii.get("url")
        if url:
            return title, url
    return None


def download_png(url, cache):
    path = cache / "img" / ("fandom-" + hashlib.md5(url.encode()).hexdigest() + ".png")
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        time.sleep(lp.SLEEP)
        lp.REQUESTS += 1
        req = urllib.request.Request(
            url, headers={"User-Agent": lp.UA, "Referer": "https://logos.fandom.com/"}
        )
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
        image = importlib.import_module("PIL.Image")
        image.open(io.BytesIO(raw)).convert("RGBA").save(path)
    return path


def name_words(name):
    return [
        w for w in re.findall(r"\w+", re.sub(r"\(\d+\)", "", name).casefold()) if w not in NOISE
    ]


def similar(a, b):
    wa, wb = name_words(a), name_words(b)
    if not wa or not wb:
        return False
    short, long = sorted((wa, wb), key=len)
    inside = len(short) >= 2 and any(
        long[i : i + len(short)] == short for i in range(len(long) - len(short) + 1)
    )
    return inside or difflib.SequenceMatcher(None, " ".join(wa), " ".join(wb)).ratio() >= 0.85


def same_team(league, region, handles_seen):
    allowed = next((v for k, v in LEAGUE_REGIONS.items() if league.startswith(k)), None)
    if region and allowed:
        return any(region == a or region.startswith(a + " ") for a in allowed)
    return handles_seen >= (1 if region else 2)


def download(url, cache):
    path = (
        cache
        / "img"
        / re.sub(
            r"[^\w.\-]",
            "_",
            urllib.parse.unquote(url.rsplit("/", 2)[-2] + "-" + url.rsplit("/", 1)[-1]),
        )
    )
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        time.sleep(lp.SLEEP)
        lp.REQUESTS += 1
        req = urllib.request.Request(url, headers={"User-Agent": lp.UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            path.write_bytes(r.read())
    return path


def opaque_pixels(path):
    image = importlib.import_module("PIL.Image")
    im = image.open(path).convert("RGBA")
    im.thumbnail((64, 64))
    raw = im.tobytes()
    return [tuple(raw[i : i + 3]) for i in range(0, len(raw), 4) if raw[i + 3] > 200]


def brightness(path):
    px = opaque_pixels(path)
    return (
        luminance("#%02x%02x%02x" % tuple(sum(p[i] for p in px) // len(px) for i in range(3)))
        if px
        else 0
    )


def colour(path):
    px = opaque_pixels(path)
    if not px:
        return None
    vivid = [p for p in px if max(p) - min(p) > 48]
    pool = vivid if len(vivid) > len(px) / 20 else px
    bucket = Counter((r >> 5, g >> 5, b >> 5) for r, g, b in pool).most_common(1)[0][0]
    pick = [p for p in pool if (p[0] >> 5, p[1] >> 5, p[2] >> 5) == bucket]
    return "#%02x%02x%02x" % tuple(sum(p[i] for p in pick) // len(pick) for i in range(3))


def luminance(hex_colour):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (int(hex_colour[i : i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def ink(hex_colour):
    y = luminance(hex_colour)
    return "#111111" if (y + 0.05) / (0.0069 + 0.05) > (1.05) / (y + 0.05) else "#ffffff"


def icon(file):
    return re.sub(r"\s+full(?=[\s.])", "", file, flags=re.I) if file else file


def title(name):
    t = re.sub(r"\s*\(\d+\)$", "", name).strip()
    return t[:1].upper() + t[1:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", required=True)
    ap.add_argument("--frontend", default="frontend")
    ap.add_argument("--cache", default=".cache/liquipedia")
    ap.add_argument("--hide", default="ru,by")
    a = ap.parse_args()
    cache = Path(a.cache)
    cache.mkdir(parents=True, exist_ok=True)
    front = Path(a.frontend)
    hide = set(a.hide.split(","))

    def j(p):
        for _ in range(20):
            try:
                return json.load(urllib.request.urlopen(a.api + p, timeout=60))
            except urllib.error.HTTPError as e:
                if e.code != 429:
                    raise
                time.sleep(15)
        raise RuntimeError(p)

    teams = j("/api/teams")
    handles = {
        t["slug"]: {
            p["name"].lower() for p in j(f"/api/teams/{t['slug']}/players?window=all")["players"]
        }
        for t in teams
    }
    pages = {}

    def fetch(titles):
        titles = sorted(set(titles) - pages.keys())
        for i in range(0, len(titles), lp.BATCH):
            chunk = titles[i : i + lp.BATCH]
            q = lp.get("valorant", chunk, cache)["query"]
            alias = {n["from"]: n["to"] for n in q.get("normalized", []) + q.get("redirects", [])}
            by_title = {p["title"]: p for p in q["pages"].values()}
            for t in chunk:
                u = t
                while u in alias:
                    u = alias[u]
                page = by_title.get(u)
                if page and "revisions" in page:
                    pages[t] = page["revisions"][0]["slots"]["main"]["*"]

    has_box = lambda t: re.search(r"\{\{\s*infobox\s+team", pages.get(t, ""), re.I) is not None
    page_of = {t["slug"]: title(t["name"]) for t in teams}
    fetch(page_of.values())
    found = {}
    for t in teams:
        name = page_of[t["slug"]]
        if has_box(name) or len(re.sub(r"\W", "", name)) < 3:
            continue
        exact = [
            x
            for x in search(name, cache)
            if x.casefold() in (name.casefold(), name.casefold() + " gc")
        ]
        if not exact and name_words(name):
            fuzzy = " ".join(f"intitle:{w}~" for w in name_words(name))
            exact = [
                x for x in wiki_search(name, cache) + wiki_search(fuzzy, cache) if similar(x, name)
            ]
        if exact:
            found[t["slug"]] = exact[0]
    fetch(found.values())
    page_of.update(found)

    info, logos, missing, unverified, codes, fallback = {}, {}, [], [], set(), []
    for t in teams:
        name = page_of[t["slug"]]
        text = pages.get(name, "")
        start = re.search(r"\{\{\s*infobox\s+team", text, re.I)
        if not start:
            missing.append(t["slug"])
            continue
        box = text[start.start() :]
        box = box[: box.find("\n}}")]
        region = lp.field(box, "region").lower()
        location = lp.field(box, "location").lower()
        if not region:
            region = next((k for k, v in REGIONS.items() if v.lower() == location), "")
        seen = len(handles[t["slug"]] & set(HANDLE.findall(text.lower())))
        if not same_team(t["league"], region, seen):
            unverified.append(t["slug"])
            continue
        places = [
            lp.COUNTRIES.get(lp.field(box, f).lower())
            for f in ("location", "location2", "location3")
        ]
        places = [p for p in places if p]
        if region:
            codes.add(region)
        row = {}
        if len(places) == 1 and places[0] not in hide:
            row["country"] = places[0]
        elif region in REGIONS:
            row["region"] = REGIONS[region]
        else:
            row["region"] = LEAGUE_FALLBACK[t["league"]]
            fallback.append(t["slug"])
        info[t["slug"]] = row
        logos[t["slug"]] = {"light": lp.field(box, "image"), "dark": lp.field(box, "imagedark")}

    for t in teams:
        if t["slug"] not in info:
            info[t["slug"]] = {"region": LEAGUE_FALLBACK[t["league"]]}
            fallback.append(t["slug"])
    region_files = {}
    for row in info.values():
        flag = REGION_FLAGS[row["region"]] if "region" in row else None
        if flag and flag.endswith(".png"):
            row["flag"] = "regions/" + re.sub(r"\W+", "-", row["region"].lower()) + ".png"
            region_files[row["flag"]] = flag
        elif flag:
            row["flag"] = flag + ".svg"

    files = sorted(
        {g for v in logos.values() for f in v.values() if f for g in (f, icon(f))}
        | set(region_files.values())
    )
    urls = {}
    for i in range(0, len(files), lp.BATCH):
        q = commons(files[i : i + lp.BATCH], cache)["query"]
        alias = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for p in q["pages"].values():
            ii = (p.get("imageinfo") or [{}])[0]
            name = alias.get(p["title"], p["title"]).removeprefix("File:")
            if ii.get("thumburl") or ii.get("url"):
                urls[name] = ii.get("thumburl") or ii["url"]

    out_dirs = {False: front / "src/assets/logos", True: front / "src/assets/logos-dev"}
    for d in out_dirs.values():
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True)
    no_logo = []
    for slug, v in sorted(logos.items()):
        pick = lambda f: urls.get(icon(f)) or urls.get(f)
        light = pick(v["light"]) or pick(v["dark"])
        if not light:
            no_logo.append(slug)
            continue
        src = download(light, cache)
        ext = src.suffix.lower()
        dest = out_dirs[slug in RESTRICTED]
        shutil.copyfile(src, dest / f"{slug}{ext}")
        c = colour(src)
        if c:
            info[slug]["colour"] = c
            info[slug]["ink"] = ink(c)
        dark = pick(v["dark"])
        wordmark_only_in_dark = bool(urls.get(icon(v["light"]))) and not urls.get(icon(v["dark"]))
        if wordmark_only_in_dark and brightness(src) >= 0.25:
            dark = None
        if dark and dark != light:
            shutil.copyfile(download(dark, cache), dest / f"{slug}.dark{ext}")

    base_name = {t["slug"]: re.sub(r"\s*\(\d+\)$", "", t["name"]).casefold() for t in teams}
    drawn = {f.name.split(".")[0] for d in out_dirs.values() for f in d.iterdir()}
    sisters = []
    for t in teams:
        slug = t["slug"]
        if slug in drawn:
            continue
        parent = SISTERS.get(slug)
        if parent not in drawn:
            continue
        dest = out_dirs[slug in RESTRICTED or parent in RESTRICTED]
        for d in out_dirs.values():
            for f in d.glob(f"{parent}.*"):
                shutil.copyfile(f, dest / (slug + f.name[len(parent) :]))
        row = info.setdefault(slug, {})
        row.update({k: info[parent][k] for k in ("colour", "ink") if k in info[parent]})
        sisters.append(f"{slug} < {parent}")

    from_logopedia = []
    for t in teams:
        slug = t["slug"]
        if slug in drawn or slug in unverified or any(x.startswith(slug + " <") for x in sisters):
            continue
        hit = newest_logopedia_logo(page_of[slug], cache)
        if not hit:
            continue
        try:
            src = download_png(hit[1], cache)
        except urllib.error.HTTPError as e:
            print(f"logopedia image refused for {slug}: {e}")
            continue
        restricted = slug in RESTRICTED or any(
            similar(hit[0], base_name[s]) for s in RESTRICTED if s in base_name
        )
        shutil.copyfile(src, out_dirs[restricted] / f"{slug}.png")
        row = info.setdefault(slug, {})
        c = colour(src)
        if c:
            row["colour"] = c
            row["ink"] = ink(c)
        from_logopedia.append(f"{slug} = {hit[0]}")

    flags = front / "public/flags"
    shutil.rmtree(flags / "regions", ignore_errors=True)
    (flags / "regions").mkdir(parents=True)
    for dest, file in sorted(region_files.items()):
        shutil.copyfile(download(urls[file], cache), flags / dest)
    shown = {r.get("flag") or r["country"] + ".svg" for r in info.values()}
    absent = sorted(f for f in shown if not (flags / f).exists())
    assert not absent, f"flag files missing in {flags}: {absent}"

    (front / "src/lib/teams/team-info.json").write_text(
        json.dumps(
            {
                "source": "Liquipedia and Logopedia (CC BY-SA 3.0)",
                "fetched": datetime.date.today().isoformat(),
                "teams": dict(sorted(info.items())),
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        newline="\n",
    )
    print(
        f"requests={lp.REQUESTS} teams={len(teams)} matched={len(logos)} "
        f"logos={len(drawn) + len(sisters) + len(from_logopedia)} "
        f"missing={len(missing)} unverified={len(unverified)} no_logo={len(no_logo)} "
        f"league_fallback={len(fallback)}"
    )
    print("missing:", missing)
    print("unverified:", unverified)
    print("no_logo:", no_logo)
    print("sisters:", sisters)
    print("logopedia:", from_logopedia)
    print("region codes:", sorted(codes), "unmapped:", sorted(codes - REGIONS.keys()))


if __name__ == "__main__":
    main()
