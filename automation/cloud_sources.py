#!/usr/bin/env python3
"""Pull KenPom, Torvik, EvanMiya; build composite; write data.js.
Setup:  pip install requests pandas lxml
Run:    python update_rankings.py   (then open index.html)
If a source fails, drop manual/<source>.csv (columns: team,rank[,conf]) and it is used instead."""
import json, re, datetime as dt, sys, unicodedata
from io import StringIO
from pathlib import Path
import requests, pandas as pd
from functools import lru_cache
from html import unescape
from lxml import html as lhtml
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit, urljoin

ROOT = Path(__file__).parent
sys.path.insert(0, str(ROOT / 'vendor'))
HIST, MANUAL = ROOT / "history", ROOT / "manual"
HIST.mkdir(exist_ok=True); MANUAL.mkdir(exist_ok=True)
WEIGHTS = {"KenPom": 10, "Torvik": 9, "EvanMiya": 8,
           "ESPN BPI": 8, "CJH Analytics": 0, "NCAA NET": 0}
# NET is a resume metric; CJH currently publishes preseason projections.
# Both are comparison columns, excluded from the predictive composite.
SOURCE_URLS = {"KenPom": "https://kenpom.com/", "Torvik": f"https://barttorvik.com/?year={dt.date.today().year + (dt.date.today().month >= 7)}",
               "EvanMiya": "https://evanmiya.com/team-ratings",
               "ESPN BPI": "https://www.espn.com/mens-college-basketball/bpi",
               "CJH Analytics": "https://cjhanalytics.com/preseason",
               "NCAA NET": "https://www.ncaa.com/rankings/basketball-men/d1/ncaa-mens-basketball-net-rankings"}
MANUAL_NAMES = {"ESPN BPI": "espn_bpi", "CJH Analytics": "cjh", "NCAA NET": "net"}
SOURCE_METRICS = {}
SOURCE_DATES = {}
HEAD = {"User-Agent": "Mozilla/5.0 (CBB Intel; scheduled basketball snapshots)"}
TODAY = dt.date.today()
YEAR = TODAY.year + (1 if TODAY.month >= 7 else 0)  # 2026-27 season = 2027
ALIAS = {"uconn": "connecticut", "ole miss": "mississippi", "pitt": "pittsburgh",
         "miami fl": "miami", "miami florida": "miami", "usc": "southern california",
         "unc": "north carolina", "lsu": "louisiana state", "smu": "southern methodist",
         "ucf": "central florida", "vcu": "virginia commonwealth", "byu": "brigham young",
         "nc state": "north carolina state", "miami oh": "miami ohio",
         "miami oh redhawks": "miami ohio", "omaha": "nebraska omaha",
         "penn": "pennsylvania", "umkc": "kansas city", "iupui": "iu indy"}


def norm(name):
    name = unicodedata.normalize('NFKD', name).encode('ascii','ignore').decode('ascii')
    # Preserve state qualifiers: Miami (Ohio) must not merge into Miami (Fla.).
    name = re.sub(r'\((?:Fla\.?|Florida)\)', 'fl', name, flags=re.I)
    name = re.sub(r'\((?:Ohio|OH)\)', 'oh', name, flags=re.I)
    n = re.sub(r"\(.*?\)|[^a-z0-9 ]", " ", name.lower().replace("&", "and").replace("'", ""))
    w = n.split()
    if w and w[0] == "st": w[0] = "saint"
    if w and w[-1] == "st": w[-1] = "state"
    n = " ".join(w)
    seen = set()
    while n in ALIAS and n not in seen:
        seen.add(n); n = ALIAS[n]
    return n


# Published school-name variants, resolved explicitly rather than fuzzy matching.
_SCHOOL_NAMES = {
    'Abil. Christian':'Abilene Christian', 'AR-Pine Bluff':'Arkansas-Pine Bluff',
    'Boston U':'Boston University', 'Cal Baptist':'California Baptist',
    'Cent. Arkansas':'Central Arkansas', 'Cent. Conn. St.':'Central Connecticut',
    'Cent. Michigan':'Central Michigan', 'Charleston':'College of Charleston',
    'Charleston So.':'Charleston Southern', 'Coast. Carolina':'Coastal Carolina',
    'CSU Bakersfield':'Cal State Bakersfield', 'CSU Fullerton':'Cal State Fullerton',
    'CSU Northridge':'Cal State Northridge', 'Detroit Mercy':'Detroit',
    'E. Illinois':'Eastern Illinois', 'E. Kentucky':'Eastern Kentucky',
    'E. Michigan':'Eastern Michigan', 'E. Washington':'Eastern Washington',
    'ECU':'East Carolina', 'ETSU':'East Tennessee State',
    'Fair. Dickinson':'Fairleigh Dickinson', 'FAU':'Florida Atlantic',
    'FGCU':'Florida Gulf Coast', 'FIU':'Florida International',
    'G. Washington':'George Washington', 'GA Southern':'Georgia Southern',
    'Grambling State':'Grambling', 'IU Indianapolis':'IU Indy',
    'JMU':'James Madison', 'Kansas City':'Missouri-Kansas City',
    'LA Tech':'Louisiana Tech', 'Little Rock':'Arkansas-Little Rock',
    'Louisiana':'Louisiana-Lafayette', 'Loyola (MD)':'Loyola Maryland',
    'McNeese':'McNeese State', 'Miss. Valley St.':'Mississippi Valley State',
    "Mt. St. Mary's":"Mount St. Mary's", 'MTSU':'Middle Tennessee',
    'N. Arizona':'Northern Arizona', 'N. Colorado':'Northern Colorado',
    'N. Illinois':'Northern Illinois', 'N. Kentucky':'Northern Kentucky',
    'NC A&T':'North Carolina A&T', 'NC Central':'North Carolina Central',
    'Nicholls':'Nicholls State', 'PV A&M':'Prairie View', 'Prairie View A&M':'Prairie View',
    'S. Carolina St.':'South Carolina State', 'S. Illinois':'Southern Illinois',
    'S. Indiana':'Southern Indiana', "Saint Joe's":"Saint Joseph's",
    'Sam Houston':'Sam Houston State', 'SE Louisiana':'Southeastern Louisiana',
    'SE Missouri St.':'Southeast Missouri State', 'SIUE':'SIU Edwardsville',
    'Southern Miss':'Southern Mississippi', 'Tarleton':'Tarleton State',
    'Tenn. Tech':'Tennessee Tech', 'Texas A&M-CC':'Texas A&M Corpus Christi',
    'UCSB':'UC Santa Barbara', 'UIC':'Illinois Chicago',
    'UL Monroe':'Louisiana-Monroe', 'UMass':'Massachusetts',
    'UMES':'Maryland Eastern Shore', 'UNCG':'UNC Greensboro',
    'UNH':'New Hampshire', 'URI':'Rhode Island',
    'USC Upstate':'South Carolina Upstate', 'USF':'South Florida',
    'UT Martin':'Tennessee Martin', 'UTRGV':'Texas-Rio Grande Valley',
    'W. Carolina':'Western Carolina', 'W. Illinois':'Western Illinois',
    'W. Kentucky':'Western Kentucky', 'W. Michigan':'Western Michigan',
    'Cal St. Bakersfield':'Cal State Bakersfield', 'Cal St. Fullerton':'Cal State Fullerton',
    'Cal St. Northridge':'Cal State Northridge', 'UMKC':'Missouri-Kansas City',
    'Miami Ohio':'Miami OH', 'Loyola MD':'Loyola Maryland',
    'N.C. State':'North Carolina State', 'Texas A&M Corpus Chris':'Texas A&M Corpus Christi',
    'LIU':'Long Island', 'UT Rio Grande Valley':'Texas-Rio Grande Valley',
    'Purdue Fort Wayne':'Fort Wayne',
    'CSUN':'Cal State Northridge', 'Southeast Missouri':'Southeast Missouri State',
    'LSU New Orleans':'New Orleans',
    'Seattle U':'Seattle', 'App State':'Appalachian State', 'UAlbany':'Albany',
    # Official NCAA NET school abbreviations (not fuzzy matches).
    'A&M-Corpus Christi':'Texas A&M Corpus Christi', 'Alcorn':'Alcorn State',
    'Ark.-Pine Bluff':'Arkansas-Pine Bluff', 'Army West Point':'Army',
    'Central Ark.':'Central Arkansas', 'Central Conn. St.':'Central Connecticut',
    'Central Mich.':'Central Michigan', 'Col. of Charleston':'College of Charleston',
    'Eastern Ill.':'Eastern Illinois', 'Eastern Ky.':'Eastern Kentucky',
    'Eastern Mich.':'Eastern Michigan', 'Eastern Wash.':'Eastern Washington',
    'FDU':'Fairleigh Dickinson', 'Fla. Atlantic':'Florida Atlantic',
    'Lamar University':'Lamar', 'LMU':'Loyola Marymount',
    'Middle Tenn.':'Middle Tennessee', 'Mississippi Val.':'Mississippi Valley State',
    'N.C. A&T':'North Carolina A&T', 'N.C. Central':'North Carolina Central',
    'NIU':'Northern Illinois', 'North Ala.':'North Alabama',
    'Northern Ariz.':'Northern Arizona', 'Northern Colo.':'Northern Colorado',
    'Northern Ky.':'Northern Kentucky', 'SFA':'Stephen F. Austin',
    'South Fla.':'South Florida', 'Southeast Mo. St.':'Southeast Missouri State',
    'Southeastern La.':'Southeastern Louisiana', 'Southern Ill.':'Southern Illinois',
    'Southern Ind.':'Southern Indiana', 'Southern U.':'Southern',
    'UIW':'Incarnate Word', 'ULM':'Louisiana-Monroe', 'UNCW':'UNC Wilmington',
    'UNI':'Northern Iowa', 'West Ga.':'West Georgia',
    'Western Caro.':'Western Carolina', 'Western Ill.':'Western Illinois',
    'Western Ky.':'Western Kentucky', 'Western Mich.':'Western Michigan',
}
for _alias, _canonical in _SCHOOL_NAMES.items():
    ALIAS[norm(_alias)] = norm(_canonical)


@lru_cache(maxsize=32)
def get(url):
    allowed = {'kenpom.com','www.kenpom.com','barttorvik.com','www.barttorvik.com',
               'evanmiya.com','www.evanmiya.com','www.espn.com','site.api.espn.com',
               'cjhanalytics.com','www.cjhanalytics.com','www.ncaa.com','ncaa.com','tankathon.com','www.tankathon.com'}
    for _ in range(4):
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.hostname not in allowed:
            raise ValueError('Refused request outside the approved public basketball sources')
        r = requests.get(url, headers=HEAD, timeout=20, allow_redirects=False)
        if r.status_code not in (301,302,303,307,308): break
        url = urljoin(url,r.headers.get('Location',''))
    else: raise ValueError('Too many source redirects')
    r.raise_for_status()
    if r.headers.get('Content-Encoding', '').lower() == 'br' and not r.content.lstrip().startswith((b'<', b'{', b'[')):
        try: import brotli
        except ImportError: raise ValueError('Brotli decoder missing. Run: python -m pip install Brotli')
        r._content = brotli.decompress(r.content)
        r.encoding = 'utf-8'
    return r


def html_table(url):
    """First table with a Team column; rank from Rk/Rank column or row order."""
    for df in pd.read_html(StringIO(get(url).text)):
        df.columns = [str(c[-1] if isinstance(c, tuple) else c).strip().lower() for c in df.columns]
        if "team" not in df.columns: continue
        rk = next((c for c in ("rk", "rank", "#") if c in df.columns), None)
        df = df[pd.to_numeric(df[rk], errors="coerce").notna()] if rk else df
        out = {}
        for i, row in enumerate(df.itertuples(index=False), 1):
            d = dict(zip(df.columns, row))
            team = re.sub(r"\s+\d+$", "", str(d["team"]))  # strip tournament seed
            out[team] = (int(float(d[rk])) if rk else i, d.get("conf"))
        if len(out) > 100: return out
    raise ValueError("no ratings table found")


def torvik():  # JSON feed behind barttorvik.com: [rank, team, conf, ...]
    import os
    if os.environ.get('CBD_API_KEY'):
        from cbbdata_torvik import fetch
        values,asof=fetch(YEAR)
        SOURCE_DATES['bt']=asof
        return values
    return {r[1]: (int(r[0]), r[2]) for r in get(f"https://barttorvik.com/{YEAR}_team_results.json").json()}


def parse_evanmiya(page):
    """Read the public Next.js server-rendered rows; never execute site scripts."""
    parts = []
    for script in lhtml.fromstring(page).xpath('//script[not(@src)]/text()'):
        match = re.search(r'self\.__next_f\.push\((\[[\s\S]*\])\)', script)
        if not match: continue
        try: payload = json.loads(match[1])
        except json.JSONDecodeError: continue
        if len(payload) > 1 and payload[0] == 1 and isinstance(payload[1], str): parts.append(payload[1])
    stream = ''.join(parts)
    season = re.search(r'"season"\s*:\s*(\d{4})', stream)
    if not season or int(season[1]) != YEAR - 1:
        raise ValueError('EvanMiya season missing or mismatched')
    decoder = json.JSONDecoder()
    for marker in re.finditer(r'"rows"\s*:\s*', stream):
        try: rows, _ = decoder.raw_decode(stream, marker.end())
        except json.JSONDecodeError: continue
        if not isinstance(rows, list) or len(rows) < 300: continue
        if not all(isinstance(row, dict) and {'rank', 'team', 'conf', 'bpr'} <= row.keys() for row in rows): continue
        out = {}
        metrics = {}
        seen = set()
        for row in rows:
            rank = row['rank']
            if isinstance(rank, bool) or not isinstance(rank, (int, float)) or int(rank) != rank or not 1 <= rank <= 400:
                raise ValueError('EvanMiya invalid rank')
            team = row['team']
            if not isinstance(team, str) or not team.strip() or norm(team) in seen:
                raise ValueError('EvanMiya missing or duplicate team')
            seen.add(norm(team)); out[team] = (int(rank), row['conf'])
            metrics[norm(team)] = {k: row[k] for k in ('bpr','obpr','dbpr','tempo','offRank','defRank','tempoRank')
                                   if isinstance(row.get(k),(int,float)) and not isinstance(row[k],bool)}
        if len({r[0] for r in out.values()}) != len(out): raise ValueError('EvanMiya duplicate ranks')
        SOURCE_METRICS['EvanMiya'] = metrics
        return out
    raise ValueError('EvanMiya public ratings format changed; embedded rows unavailable')


def evanmiya():
    page = get(SOURCE_URLS['EvanMiya']).text
    text = ' '.join(lhtml.fromstring(page).text_content().split())
    stamp = re.search(r'Updated\s+([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}:\d{2})\s*(AM|PM)\s*ET', text)
    if stamp:
        from zoneinfo import ZoneInfo
        value = dt.datetime.strptime(' '.join(stamp.groups()), '%b %d %Y %I:%M %p')
        SOURCE_DATES['em'] = value.replace(tzinfo=ZoneInfo('America/New_York')).isoformat()
    return parse_evanmiya(page)


def bpi():
    page = get(f"{SOURCE_URLS['ESPN BPI']}/_/season/{YEAR}").text
    marker = re.search(r"window\['__espnfitt__'\]\s*=\s*", page)
    if not marker: raise ValueError('ESPN public page data unavailable')
    payload, _ = json.JSONDecoder().raw_decode(page, marker.end())
    page_data = payload.get('page', {})
    title = page_data.get('meta', {}).get('title', '')
    if f'{YEAR-1}-{str(YEAR)[2:]}' not in title: raise ValueError('ESPN BPI season mismatch')
    rows = page_data.get('content', {}).get('table', {}).get('stats', [])
    out = {}
    for row in rows:
        stats = {v['name']: v.get('value') for v in row.get('stats', [])}
        team = row.get('team', {}).get('nickname')
        rank = stats.get('bpirank')
        if team and rank is not None and str(rank).isdigit():
            out[team] = (int(rank), row.get('conference'))
    if len(out) < 25: raise ValueError('ESPN BPI published rows incomplete')
    # The public page currently supplies only its first 50 teams. Do not give
    # those teams an extra composite input unavailable for the rest of the field.
    if len(out) < 300: WEIGHTS['ESPN BPI'] = 0
    return out


def net():
    page = get(SOURCE_URLS['NCAA NET']).text
    return parse_net(page)


def parse_net(page):
    # Never import last season's NET during the early-season release gap.
    stamp = re.search(r'(?:Through Games|Last Updated)[^0-9]{0,30}(\d{2})/(\d{2})/(\d{4})', page, re.I)
    if stamp:
        published = dt.date(int(stamp[3]), int(stamp[1]), int(stamp[2]))
    else:
        text = ' '.join(lhtml.fromstring(page).text_content().split())
        stamp = re.search(r'Through Games\s+([A-Za-z]+)\.?\s+(\d{1,2})[, ]+\s*(\d{4})', text, re.I)
        if not stamp: raise ValueError('NET publication date unverified')
        month = dt.datetime.strptime(stamp[1][:3], '%b').month
        published = dt.date(int(stamp[3]), month, int(stamp[2]))
    if not dt.date(YEAR - 1, 11, 1) <= published <= dt.date(YEAR, 5, 1):
        raise ValueError('NET not released for this season')
    if published > dt.datetime.now(dt.timezone.utc).date():
        raise ValueError('NET publication date is in the future')
    for frame in pd.read_html(StringIO(page)):
        frame.columns = [str(c[-1] if isinstance(c, tuple) else c).strip().lower() for c in frame.columns]
        if not {'rank','school'} <= set(frame.columns): continue
        out = {}
        for row in frame.to_dict('records'):
            rank = pd.to_numeric(row['rank'], errors='coerce')
            if pd.isna(rank): continue
            name = str(row['school']).strip()
            if name in out or rank != int(rank) or rank < 1:
                raise ValueError('NET duplicate school or invalid rank')
            out[name] = (int(rank), row.get('conf'))
        if len(out) > 100:
            ordered = sorted(v[0] for v in out.values())
            if any(v != i+1 and (i == 0 or v != ordered[i-1]) for i,v in enumerate(ordered)):
                raise ValueError('NET ranks are truncated or invalid')
            SOURCE_DATES['net'] = published.isoformat()
            return out
    raise ValueError('NET rank/school table unavailable')


def cjh():
    page = get(SOURCE_URLS['CJH Analytics']).text
    if not re.search(rf'{YEAR-1}(?:\s|&ndash;|&\#8211;|[-\u2013\u2014])*{str(YEAR)[2:]}', unescape(page)):
        raise ValueError('CJH preseason projection season unverified')
    # This is the public projection feed explicitly loaded by the preseason page.
    payload = get('https://cjhanalytics.com/preseason_projections.json').json()
    teams = payload.get('teams', {})
    if not isinstance(teams, dict) or len(teams) < 300: raise ValueError('CJH projection feed incomplete')
    out = {}
    for name, row in teams.items():
        rank = row.get('proj_rank')
        if isinstance(rank, bool) or not isinstance(rank, (int,float)) or int(rank) != rank or not 1 <= rank <= 400:
            raise ValueError('CJH published projection rank invalid')
        out[name] = (int(rank), row.get('conf'))
    return out


FETCH = {"KenPom": lambda: html_table("https://kenpom.com/"),
         "Torvik": torvik,
         "EvanMiya": evanmiya,
         "ESPN BPI": bpi, "CJH Analytics": cjh, "NCAA NET": net}


def manual(src):
    f = MANUAL / f"{MANUAL_NAMES.get(src, src.lower())}.csv"
    if not f.exists(): raise FileNotFoundError(f"no {f.name}")
    df = pd.read_csv(f)
    if 'season' not in df or set(df['season'].astype(str)) != {str(YEAR)}:
        raise ValueError(f'{f.name}: season column must equal {YEAR}')
    if not {'team', 'rank'}.issubset(df.columns): raise ValueError('team,rank columns required')
    if df['team'].isna().any() or df['team'].map(norm).duplicated().any(): raise ValueError('missing/duplicate teams')
    ranks = pd.to_numeric(df['rank'], errors='raise')
    if ((ranks < 1) | (ranks > 400) | (ranks % 1 != 0)).any(): raise ValueError('invalid ranks')
    return {r.team: (int(r.rank), getattr(r, "conf", None)) for r in df.itertuples()}


def kenpom_records():
    page = get('https://kenpom.com/').text
    text = unescape(re.sub(r'<[^>]+>', ' ', page))
    text = re.sub(r'\s+', ' ', text)
    if not re.search(rf'\b{YEAR}\s+Pomeroy College Basketball Ratings', text):
        raise ValueError('KenPom season could not be verified')
    through = re.search(r'Data through games of\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+)?([A-Za-z]+)\s+(\d{1,2})', text, re.I)
    if not through: raise ValueError('KenPom data-through date unavailable')
    month = dt.datetime.strptime(through[1], '%B').month
    published = dt.date(YEAR - 1 if month >= 7 else YEAR, month, int(through[2]))
    if not 0 <= (TODAY - published).days <= 3:
        raise ValueError(f'KenPom records are not current (through {published})')
    for frame in pd.read_html(StringIO(page)):
        frame.columns = [str(c[-1] if isinstance(c, tuple) else c).strip().lower() for c in frame.columns]
        rc = next((c for c in frame.columns if re.sub(r'[^a-z]', '', c) == 'wl'), None)
        if 'team' not in frame.columns or rc is None: continue
        out = {}
        for row in frame[['team', rc]].to_dict('records'):
            match = re.fullmatch(r'\s*(\d+)\s*[-\u2013\u2014]\s*(\d+)\s*', str(row[rc]))
            if not match: continue
            team = re.sub(r'\s+\d+$', '', str(row['team'])).strip()
            wins, losses = map(int, match.groups())
            out[norm(team)] = {'wins': wins, 'losses': losses, 'record': f'{wins}-{losses}',
                               'conference_record': None, 'record_source': 'KenPom',
                               'record_through': published.isoformat(),
                               'records_updated': dt.datetime.now().astimezone().isoformat(timespec='seconds')}
        if len(out) > 100: return out
    raise ValueError('KenPom W-L table unavailable')


def espn_records():
    url = f'https://site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings?season={YEAR}&group=50'
    payload = get(url).json()
    season = payload.get('season', {})
    if isinstance(season, dict) and season.get('year') and int(season['year']) != YEAR:
        raise ValueError('ESPN returned a different season')
    out = {}
    def walk(group):
        for entry in group.get('standings', {}).get('entries', []):
            stats = {s['name']: s for s in entry.get('stats', [])}
            wins, losses = stats.get('wins', {}).get('value'), stats.get('losses', {}).get('value')
            if wins is None or losses is None: continue
            if any(float(v) < 0 or float(v) % 1 for v in (wins, losses)): continue
            record = {'wins': int(wins), 'losses': int(losses),
                      'record': f'{int(wins)}-{int(losses)}',
                      'record_source': 'ESPN fallback',
                      'conference_record': stats.get('conference', {}).get('displayValue'),
                      'records_updated': dt.datetime.now().astimezone().isoformat(timespec='seconds')}
            team = entry.get('team', {})
            for key in ('location', 'shortDisplayName'):
                if team.get(key): out[norm(team[key])] = record
        for child in group.get('children', []): walk(child)
    walk(payload)
    if len(out) < 100: raise ValueError('incomplete ESPN standings response')
    return out


def records():
    errors = []
    primary, fallback = {}, {}
    try: primary = kenpom_records()
    except Exception as e: errors.append(f'KenPom: {str(e)[:100]}')
    try: fallback = espn_records()
    except Exception as e: errors.append(f'ESPN: {str(e)[:100]}')
    merged = {**fallback, **primary}
    for name in primary.keys() & fallback.keys():
        merged[name]['conference_record'] = fallback[name].get('conference_record')
        merged[name]['conference_record_source'] = 'ESPN'
        if primary[name]['record'] != fallback[name]['record']:
            merged[name]['record_note'] = f"ESPN shows {fallback[name]['record']}; KenPom retained"
    if not merged: raise ValueError('; '.join(errors))
    status = f'KenPom primary ({len(primary)} teams); ESPN fallback / conference records ({len(fallback)} team names)'
    if errors: status += '; ' + '; '.join(errors)
    return merged, status


def next_games(now=None):
    """Fetch one bounded schedule window for all D-I teams, not one call per team."""
    now = now or dt.datetime.now(dt.timezone.utc)
    start = now.date() - dt.timedelta(days=1)
    end = now.date() + dt.timedelta(days=14)
    def day_events(day):
        url = ('https://site.api.espn.com/apis/site/v2/sports/basketball/'
               f'mens-college-basketball/scoreboard?dates={day:%Y%m%d}&groups=50&limit=1000')
        payload = get(url).json()
        events = payload.get('events')
        if not isinstance(events, list): raise ValueError(f'ESPN schedule unavailable for {day}')
        if len(events) >= 1000: raise ValueError(f'ESPN schedule truncated for {day}')
        return events
    # The NCAA scoreboard rejects the multi-day dates range with HTTP 400.
    # Require every day to succeed so partial results cannot skip an earlier game.
    days = [start + dt.timedelta(days=i) for i in range((end-start).days+1)]
    with ThreadPoolExecutor(max_workers=4) as pool:
        events = [event for batch in pool.map(day_events, days) for event in batch]
    out = {}
    for event in events:
        if event.get('season', {}).get('year', YEAR) != YEAR: continue
        for game in event.get('competitions', []):
            status = game.get('status', event.get('status', {})).get('type', {})
            if status.get('state') != 'pre' or status.get('completed'): continue
            if any(word in status.get('name', '').lower() for word in ('postpon', 'cancel', 'suspend')): continue
            raw_date = game.get('date') or event.get('date')
            try: tipoff = dt.datetime.fromisoformat(raw_date.replace('Z', '+00:00'))
            except (ValueError, TypeError, AttributeError): continue
            if tipoff.tzinfo is None: continue
            time_tbd = game.get('timeValid') is False or 'tbd' in str(status.get('detail', '')).lower()
            if tipoff < now and not (time_tbd and tipoff.date() >= now.date()): continue
            competitors = game.get('competitors', [])
            if len(competitors) != 2: continue
            for i, competitor in enumerate(competitors):
                team = competitor.get('team', {})
                opponent = competitors[1-i].get('team', {})
                opponent_name = opponent.get('location') or opponent.get('displayName')
                if not opponent_name: continue
                venue = 'Neutral' if game.get('neutralSite') else {'home':'Home','away':'Away'}.get(competitor.get('homeAway'), 'TBD')
                item = {'opponent': opponent_name, 'date': tipoff.isoformat(),
                        'venue': venue, 'time_tbd': time_tbd, 'source': 'ESPN',
                        'checked': now.isoformat(timespec='seconds')}
                for field in ('location', 'shortDisplayName'):
                    if not team.get(field): continue
                    key = norm(team[field])
                    if key not in out or item['date'] < out[key]['date']: out[key] = item.copy()
    return out, f'ESPN schedule, next 14 days; checked {now.isoformat(timespec="minutes")}'


def main():
    got, log = {}, {}
    for src, fn in FETCH.items():
        try:
            got[src] = fn()
            log[src] = ('published preseason projections' if src == 'CJH Analytics' else
                        f'live ({len(got[src])} published teams; comparison only)' if src == 'ESPN BPI' and WEIGHTS[src] == 0 else 'live')
        except Exception as e:
            try: got[src] = manual(src); log[src] = "manual csv"
            except Exception as manual_error:
                response = getattr(e, 'response', None)
                code = getattr(response, 'status_code', None)
                if code in (401, 403, 429, 465):
                    log[src] = f'blocked by source (HTTP {code}); manual import available'
                else: log[src] = f"unavailable ({str(e)[:180]})"
                if not isinstance(manual_error, FileNotFoundError): log[src] += f'; manual import rejected: {manual_error}'
        print(f"{src}: {log[src]}" + (f", {len(got[src])} teams" if src in got else ""))
    if not any(WEIGHTS[s] > 0 for s in got): raise SystemExit("No predictive sources available. Existing data.js preserved.")

    try:
        team_records, records_status = records()
    except Exception as e:
        team_records = {}; records_status = f'unavailable ({str(e)[:120]})'
    print(f'Records: {records_status}')
    try: schedule, schedule_status = next_games()
    except Exception as e:
        schedule = {}; schedule_status = f'unavailable ({str(e)[:120]})'
    print(f'Schedule: {schedule_status}')

    teams = {}
    for src, data in got.items():
        for name, (rank, conf) in data.items():
            t = teams.setdefault(norm(name), {"team": name, "conf": None, "ranks": {}})
            t["ranks"][src] = rank
            if conf and not t["conf"] and isinstance(conf, str): t["conf"] = conf
    need = 2 if sum(WEIGHTS[s] > 0 for s in got) > 1 else 1
    rows = []
    for t in teams.values():
        if sum(WEIGHTS[s] > 0 for s in t['ranks']) < need: continue
        w = sum(WEIGHTS[s] for s in t["ranks"])
        t["score"] = round(sum(WEIGHTS[s] * r for s, r in t["ranks"].items()) / w, 2)
        t.update(team_records.get(norm(t['team']), {'record': None, 'conference_record': None}))
        t['metrics'] = {s: values[norm(t['team'])] for s,values in SOURCE_METRICS.items()
                        if s in got and norm(t['team']) in values}
        game = schedule.get(norm(t['team']))
        t.update({'next_game': game, 'next_opponent': game['opponent'] if game else None,
                  'next_tipoff': game['date'] if game else None})
        rows.append(t)
    rows.sort(key=lambda t: t["score"])
    for i, t in enumerate(rows, 1): t["composite_rank"] = i
    from team_profiles import enrich_teams
    profiles_status = enrich_teams(rows, norm, get, YEAR, ROOT)
    from talent_sources import refresh as refresh_talent
    refresh_talent(ROOT, get, YEAR)

    prior = sorted(f for f in HIST.glob("*.json") if f.stem < TODAY.isoformat())
    prev = json.loads(prior[-1].read_text()) if prior else {}
    for t in rows:
        t["trend"] = (prev[t["team"]] - t["composite_rank"]) if t["team"] in prev else None
        t["conf"] = t["conf"] or "Unknown"
    (HIST / f"{TODAY}.json").write_text(json.dumps({t["team"]: t["composite_rank"] for t in rows}))

    confs = {}
    for t in rows: confs.setdefault(t["conf"], []).append(t)
    conferences = sorted(({"conf": c, "teams": len(v), "avg_rank": round(sum(x["composite_rank"] for x in v) / len(v), 1),
                           "best": v[0]["team"], "best_rank": v[0]["composite_rank"]} for c, v in confs.items()),
                         key=lambda c: c["avg_rank"])

    files = sorted(HIST.glob("*.json"))
    snaps = {f.stem: json.loads(f.read_text()) for f in files}
    dates = list(snaps)
    series = {t["team"]: [snaps[d].get(t["team"]) for d in dates] for t in rows[:40]}
    data = {"updated": dt.datetime.now().strftime("%Y-%m-%d %H:%M"), "season": f"{YEAR-1}-{str(YEAR)[2:]}",
            "weights": WEIGHTS, "source_status": log, "sources_used": list(got), "teams": rows,
            "source_urls": SOURCE_URLS, "sources_available": list(FETCH), "records_status": records_status,
            "schedule_status": schedule_status,
            "profiles_status": profiles_status,
            "model_metrics_updated": dt.datetime.now().astimezone().isoformat(timespec="minutes") if SOURCE_METRICS else None,
            "conferences": conferences, "history": {"dates": dates, "series": series}}
    (ROOT / "data.js").write_text("window.DATA = " + json.dumps(data) + ";", encoding="utf-8")
    print(f"Wrote data.js with {len(rows)} teams.")


if __name__ == "__main__":
    main()


