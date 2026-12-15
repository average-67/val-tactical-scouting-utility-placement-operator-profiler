"""One-off snapshot of player countries from the Liquipedia MediaWiki API.

Run: python -I backend/scripts/fetch_player_countries.py --wiki leagueoflegends \
  --api http://localhost:8100 --out frontend/src/lib/game/player-countries.json

Liquipedia API terms (https://liquipedia.net/api-terms-of-use), followed here:
- Only https://liquipedia.net/<wiki>/api.php; never normal HTML pages.
- At most 1 request per 2 s overall (we sleep 2.1 s); action=parse is never used.
- Batched action=query&prop=revisions (up to 50 titles per request), wikitext only.
- Accept gzip, one reused connection (urllib handles keep-alive per call; one User-Agent).
- Identifying User-Agent, no personal data.
- Snapshot only: raw responses are cached in --cache so a rerun makes no new requests.
Only handle -> ISO2 country is written. Countries in --hide are dropped.
Match rule: page id equals the handle (case-insensitive) AND a word of a team name of the player appears
in the page text, or the page is active with no current team; other pages are listed as unverified and left out.
Data: Liquipedia, CC BY-SA 3.0.
"""

import argparse, datetime, gzip, hashlib, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

UA = "Draftbook-Roundbook-hackathon/0.1 (https://github.com/average-67)"
BATCH, SLEEP = 50, 2.1
REQUESTS = 0
_COUNTRY_NAMES = """
afghanistan=af;albania=al;algeria=dz;american
samoa=as;andorra=ad;angola=ao;anguilla=ai;antarctica=aq;antigua &
barbuda=ag;argentina=ar;armenia=am;aruba=aw;australia=au;austria=at;azerbaijan=az;bahamas=bs;bahrain=bh;bangladesh=bd;barbados=bb;belarus=by;belgium=be;belize=bz;benin=bj;bermuda=bm;bhutan=bt;bolivia=bo;bosnia=ba;bosnia
& herzegovina=ba;bosnia and herzegovina=ba;botswana=bw;bouvet island=bv;brazil=br;british indian
ocean territory=io;british virgin islands=vg;brunei=bn;bulgaria=bg;burkina
faso=bf;burma=mm;burundi=bi;cambodia=kh;cameroon=cm;canada=ca;canary islands=ic;cape
verde=cv;caribbean netherlands=bq;cayman islands=ky;central african
republic=cf;chad=td;chile=cl;china=cn;christmas island=cx;clipperton island=cp;cocos (keeling)
islands=cc;colombia=co;comoros=km;congo - brazzaville=cg;congo - kinshasa=cd;cook islands=ck;costa
rica=cr;croatia=hr;cuba=cu;curaçao=cw;cyprus=cy;czech republic=cz;czechia=cz;côte
d’ivoire=ci;democratic republic of the congo=cd;denmark=dk;diego
garcia=dg;djibouti=dj;dominica=dm;dominican republic=do;east timor=tl;ecuador=ec;egypt=eg;el
salvador=sv;england=gb;equatorial guinea=gq;eritrea=er;estonia=ee;eswatini=sz;ethiopia=et;falkland
islands=fk;faroe islands=fo;fiji=fj;finland=fi;france=fr;french guiana=gf;french polynesia=pf;french
southern
territories=tf;gabon=ga;gambia=gm;georgia=ge;germany=de;ghana=gh;gibraltar=gi;greece=gr;greenland=gl;grenada=gd;guadeloupe=gp;guam=gu;guatemala=gt;guernsey=gg;guinea=gn;guinea-bissau=gw;guyana=gy;haiti=ht;heard
& mcdonald islands=hm;honduras=hn;hong kong=hk;hong kong sar
china=hk;hungary=hu;iceland=is;india=in;indonesia=id;iran=ir;iraq=iq;ireland=ie;isle of
man=im;israel=il;italy=it;ivory
coast=ci;jamaica=jm;japan=jp;jersey=je;jordan=jo;kazakhstan=kz;kenya=ke;kiribati=ki;korea=kr;kosovo=xk;kuwait=kw;kyrgyzstan=kg;laos=la;latvia=lv;lebanon=lb;lesotho=ls;liberia=lr;libya=ly;liechtenstein=li;lithuania=lt;luxembourg=lu;macao
sar
china=mo;macau=mo;macedonia=mk;madagascar=mg;malawi=mw;malaysia=my;maldives=mv;mali=ml;malta=mt;marshall
islands=mh;martinique=mq;mauritania=mr;mauritius=mu;mayotte=yt;mexico=mx;micronesia=fm;moldova=md;monaco=mc;mongolia=mn;montenegro=me;montserrat=ms;morocco=ma;mozambique=mz;myanmar=mm;myanmar
(burma)=mm;namibia=na;nauru=nr;nepal=np;netherlands=nl;new caledonia=nc;new
zealand=nz;nicaragua=ni;niger=ne;nigeria=ng;niue=nu;norfolk island=nf;north korea=kp;north
macedonia=mk;northern ireland=gb;northern mariana
islands=mp;norway=no;oman=om;pakistan=pk;palau=pw;palestine=ps;palestinian
territories=ps;panama=pa;papua new guinea=pg;paraguay=py;peru=pe;philippines=ph;pitcairn
islands=pn;poland=pl;portugal=pt;puerto rico=pr;qatar=qa;republic of the
congo=cg;romania=ro;russia=ru;rwanda=rw;réunion=re;samoa=ws;san marino=sm;saudi
arabia=sa;scotland=gb;senegal=sn;serbia=rs;seychelles=sc;sierra leone=sl;singapore=sg;sint
maarten=sx;slovakia=sk;slovenia=si;solomon islands=sb;somalia=so;south africa=za;south georgia &
south sandwich islands=gs;south korea=kr;south sudan=ss;spain=es;sri lanka=lk;st. barthélemy=bl;st.
helena=sh;st. kitts & nevis=kn;st. lucia=lc;st. martin=mf;st. pierre & miquelon=pm;st. vincent &
grenadines=vc;sudan=sd;suriname=sr;svalbard & jan
mayen=sj;swaziland=sz;sweden=se;switzerland=ch;syria=sy;são tomé &
príncipe=st;taiwan=tw;tajikistan=tj;tanzania=tz;thailand=th;the
netherlands=nl;timor-leste=tl;togo=tg;tokelau=tk;tonga=to;trinidad & tobago=tt;trinidad and
tobago=tt;tunisia=tn;turkey=tr;turkmenistan=tm;turks & caicos islands=tc;tuvalu=tv;türkiye=tr;u.s.
outlying islands=um;u.s. virgin islands=vi;uganda=ug;ukraine=ua;united arab emirates=ae;united
kingdom=gb;united states=us;uruguay=uy;usa=us;uzbekistan=uz;vanuatu=vu;vatican
city=va;venezuela=ve;vietnam=vn;wales=gb;wallis & futuna=wf;western
sahara=eh;yemen=ye;zambia=zm;zimbabwe=zw;åland islands=ax
"""
COUNTRIES = {
    p.rsplit("=", 1)[0]: p.rsplit("=", 1)[1]
    for p in " ".join(_COUNTRY_NAMES.split("\n")).split(";")
    if p.strip()
}


def get(wiki, titles, cache):
    global REQUESTS
    key = cache / (
        re.sub(r"\W", "_", wiki + "-" + "|".join(titles))[:150]
        + hashlib.md5("|".join(titles).encode()).hexdigest()[:8]
        + ".json"
    )
    if key.exists():
        return json.loads(key.read_text())
    params = {
        "action": "query",
        "prop": "revisions",
        "rvprop": "content",
        "rvslots": "main",
        "format": "json",
        "redirects": 1,
        "titles": "|".join(titles),
    }
    req = urllib.request.Request(
        f"https://liquipedia.net/{wiki}/api.php?" + urllib.parse.urlencode(params),
        headers={"User-Agent": UA, "Accept-Encoding": "gzip"},
    )
    for attempt in range(3):
        time.sleep(SLEEP)
        REQUESTS += 1
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
                data = json.loads(
                    gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
                )
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 2:
                raise
            time.sleep(max(60, int(e.headers.get("Retry-After") or 0)))
    key.write_text(json.dumps(data))
    return data


def field(text, name):
    m = re.search(r"\|\s*%s\s*=\s*([^\n|}]+)" % name, text)
    return m.group(1).strip() if m else ""


def words(team):
    return [
        w
        for w in re.findall(r"\w+", team.lower())
        if len(w) > 2 and w not in {"esports", "esport", "gaming", "team", "club", "academy", "the"}
    ] or [team.lower()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wiki", required=True)
    ap.add_argument("--api", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", default=".cache/liquipedia")
    ap.add_argument("--hide", default="ru,by")
    a = ap.parse_args()
    cache = Path(a.cache)
    cache.mkdir(parents=True, exist_ok=True)

    def j(path):
        for _ in range(20):
            try:
                return json.load(urllib.request.urlopen(a.api + path, timeout=60))
            except urllib.error.HTTPError as e:
                if e.code != 429:
                    raise
                time.sleep(15)  # the local API rate-limits too
        raise RuntimeError(path)

    teams_of = {}
    for t in j("/api/teams"):
        for p in j(f"/api/teams/{t['slug']}/players")["players"]:
            teams_of.setdefault(p["name"], set()).add(t["name"])
    handles = sorted(teams_of)
    found, unverified, missing, nocountry = {}, [], [], []
    for i in range(0, len(handles), BATCH):
        chunk = handles[i : i + BATCH]
        q = get(a.wiki, [h[:1].upper() + h[1:] for h in chunk], cache)["query"]
        alias = {}
        for n in q.get("normalized", []) + q.get("redirects", []):
            alias[n["from"]] = n["to"]
        pages = {p["title"]: p for p in q["pages"].values()}
        for h in chunk:
            t = h[:1].upper() + h[1:]
            while t in alias:
                t = alias[t]
            page = pages.get(t)
            if not page or "revisions" not in page:
                missing.append(h)
                continue
            text = page["revisions"][0]["slots"]["main"]["*"]
            if "nfobox player" not in text or field(text, "id").lower() != h.lower():
                missing.append(h)
                continue
            cc = COUNTRIES.get(field(text, "country").lower())
            if not cc:
                nocountry.append(h)
                continue
            low = text.lower()
            if not any(w in low for x in teams_of[h] for w in words(x)) and not (
                field(text, "status").lower() == "active" and not field(text, "team")
            ):
                unverified.append(h)
                continue
            found[h.lower()] = cc
    hide = set(a.hide.split(","))
    out = {k: v for k, v in sorted(found.items()) if v not in hide}
    Path(a.out).write_text(
        json.dumps(
            {
                "source": "Liquipedia (CC BY-SA 3.0)",
                "fetched": datetime.date.today().isoformat(),
                "countries": out,
            },
            indent=1,
        )
        + "\n"
    )
    print(
        f"requests={REQUESTS} handles={len(handles)} matched={len(found)} written={len(out)} "
        f"unverified={len(unverified)} missing={len(missing)} nocountry={len(nocountry)}"
    )
    print("unverified:", unverified)
    print("nocountry:", nocountry)


if __name__ == "__main__":
    main()
