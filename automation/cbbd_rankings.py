"""Import CBBD ratings separately from NCAA NET and legacy Massey snapshots."""
import json, math, os
from pathlib import Path
import requests
from freshness import record, match_ranks, utcnow
from team_match import key as school_key

ENDPOINTS = {'cbbd_adj': '/ratings/adjusted', 'cbbd_srs': '/ratings/srs'}

def parse(rows, season, kind):
    if not isinstance(rows, list) or not rows:
        raise ValueError('Empty or invalid CBBD response')
    names = set(); ratings = []
    for row in rows:
        if row.get('season') != season:
            raise ValueError('Wrong CBBD season')
        name = row.get('team')
        if name == 'Miami' and row.get('conference') == 'ACC': name = 'Miami FL'
        if name == 'New Orleans': name = 'LSU New Orleans'
        if name in ('St. Thomas (Minnesota)', 'St. Thomas Minnesota'): name = 'St. Thomas'
        if not isinstance(name, str) or not name or name in names:
            raise ValueError('Missing or duplicate CBBD team')
        names.add(name)
        value = row.get('netRating' if kind == 'cbbd_adj' else 'rating')
        if type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError('Invalid CBBD rating')
        published = row.get('rankings', {}).get('net') if kind == 'cbbd_adj' else None
        if kind == 'cbbd_adj' and (type(published) not in (int, float) or not float(published).is_integer() or not 1 <= published <= len(rows)):
            raise ValueError('Invalid CBBD published rank')
        ratings.append((name, value, published))
    ratings.sort(key=lambda r: -r[1])
    incoming = {}; previous = None; rank = 0
    for index, (name, value, published) in enumerate(ratings):
        if value != previous: rank = index + 1
        previous = value
        incoming[name] = (int(published) if published is not None else rank, value)
    return incoming

def collect(ranks, schedule):
    token = os.environ.get('CBBD_API_KEY')
    for kind, endpoint in ENDPOINTS.items():
        try:
            if not token: raise ValueError('CBBD API key is not configured')
            response = requests.get('https://api.collegebasketballdata.com'+endpoint,
                params={'season':schedule['meta']['season']}, headers={'Authorization':'Bearer '+token}, timeout=45)
            if not response.ok: raise ValueError('CBBD returned HTTP '+str(response.status_code))
            incoming = parse(response.json(), schedule['meta']['season'], kind)
            values, missing = match_ranks(incoming, schedule['teams'], school_key)
            old = {ident:row[kind] for ident,row in ranks.get('teams',{}).items() if kind in row}
            checked = utcnow()
            for row in ranks.setdefault('teams',{}).values(): row.pop(kind,None)
            for ident,value in values.items(): ranks['teams'].setdefault(ident,{})[kind] = value
            # The endpoint supplies no publication timestamp. Never invent one.
            if values != old or kind not in ranks.setdefault('dates',{}): ranks['dates'][kind] = checked
            item = record(ranks,kind,now=checked)
            item.update(coverage=len(values),missingTeams=missing,endpoint=endpoint,
                rankingMethod='published' if kind=='cbbd_adj' else 'rating descending; competition ties')
            print(kind+': validated '+str(len(values))+' teams',flush=True)
        except Exception as error:
            record(ranks,kind,error=error)
            print(kind+': prior data retained: '+str(error),flush=True)

if __name__ == '__main__':
    from ranking_history import read
    root = Path(__file__).resolve().parents[1]
    ranks = read(root/'ranking-data.js')
    collect(ranks,read(root/'schedule-data.js'))
    if any(ranks.get('sources',{}).get(k,{}).get('status')!='ok' for k in ENDPOINTS):
        raise SystemExit(1)

