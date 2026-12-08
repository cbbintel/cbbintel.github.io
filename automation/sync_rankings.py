import datetime, json, pathlib, urllib.request, urllib.parse, time, os, sys, re
P=pathlib.Path(__file__).resolve().parent
from sync_rankings_legacy import read_js, sync as legacy_sync
from freshness import record
BASE="https://site.web.api.espn.com/apis/fitt/v3/sports/basketball/mens-college-basketball/powerindex"
def validate(pages, ids, season):
    if not pages: raise ValueError("No ESPN pages")
    stamps={p['lastUpdated'] for p in pages}
    if len(stamps)!=1: raise ValueError("ESPN snapshot changed during collection")
    stamp=next(iter(stamps))
    date=datetime.datetime.fromisoformat(stamp.replace("Z","+00:00")).date()
    age=(datetime.datetime.now(datetime.timezone.utc).date()-date).days
    if not 0<=age<=3: raise ValueError("ESPN snapshot stale or future dated: "+str(date))
    n=pages[0]['pagination']['pages']
    if len(pages)!=n or {p['pagination']['page'] for p in pages}!=set(range(1,n+1)): raise ValueError("Missing or duplicate pages")
    bpi={}; polls={'ap':{},'coaches':{}}; headlines={'ap':set(),'coaches':set()}
    for p in pages:
        if p['requestedSeason']['year']!=season or p['pagination']['count']!=len(ids) or p['pagination']['pages']!=n: raise ValueError("Season or roster mismatch")
        for row in p['teams']:
            t=row['team']; i=str(t['id']); rank=t['rankValue']
            if i in bpi or type(rank) is not int or not 1<=rank<=len(ids): raise ValueError("Invalid or duplicate BPI row")
            cat=next(c for c in row['categories'] if c['name']=='bpi')
            if cat['values'][1]!=rank: raise ValueError("BPI rank fields disagree")
            bpi[i]=rank
            for item in t.get('ranks',{}).get('items',[]):
                key={'ap':'ap','usa':'coaches'}.get(item.get('type'))
                r=item.get('rank',{}).get('current')
                if key and type(r) is int and 1<=r<=25:
                    if i in polls[key]: raise ValueError("Duplicate poll team")
                    polls[key][i]=r
                    headlines[key].add(item.get('headline',''))
    if set(bpi)!=ids or set(bpi.values())!=set(range(1,len(ids)+1)): raise ValueError("BPI team/rank coverage mismatch")
    good={'bpi':bpi}
    for k, ranks in polls.items():
        h=headlines[k]
        # Competition ranking permits ties and skips following positions.
        sorted_ranks=sorted(ranks.values())
        valid=bool(sorted_ranks) and sorted_ranks[0]==1 and len(sorted_ranks)>=25 and all(r==j+1 or (j>0 and r==sorted_ranks[j-1]) for j,r in enumerate(sorted_ranks))
        if valid and len(h)==1 and str(season) in next(iter(h)) and 'Week' in next(iter(h)):
            good[k]=ranks
        else: print(k+": incomplete or inconsistent poll; retaining previous data")
    return good, str(date)
def fetch(season):
    pages=[]; page=1
    while True:
        url=BASE+'?'+urllib.parse.urlencode(dict(region='us',lang='en',groups=50,limit=50,page=page,sort='bpi.bpi:desc'))
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30) as r: data=json.load(r)
        pages.append(data)
        if page>=data['pagination']['pages']: return pages
        if page>=20: raise ValueError("Unexpected page count")
        page+=1;time.sleep(1)
def run(snapshot=None):
    schedule=json.loads((P/'schedule-data.json').read_text(encoding='utf-8-sig'))
    season=schedule['meta']['season'];ids={str(t['id']) for t in schedule['teams']}
    pages=json.loads(pathlib.Path(snapshot).read_text(encoding='utf-8-sig')) if snapshot else fetch(season)
    incoming,date=validate(pages,ids,season)
    target=P/'ranking-data.js'
    old=read_js(target,'CBB_RANKINGS') if target.exists() else {}
    if old.get('season')!=season: old={}
    teams=old.get('teams',{});dates=old.get('dates',{})
    for key,ranks in incoming.items():
        if dates.get(key,'')>date: print(key+": newer data retained");continue
        prior={i:row.get(key) for i,row in teams.items() if row.get(key) is not None}
        for row in teams.values(): row.pop(key,None)
        for i,r in ranks.items(): teams.setdefault(i,{})[key]=r
        # Polls are weekly: an unchanged poll is not a new publication.
        if key=='bpi' or prior!=ranks or key not in dates:
            dates[key]=date
        record(old,key,asof=pages[0]['lastUpdated'] if key=='bpi' else None)
        print(f"{key}: {len(ranks)} teams; ESPN snapshot {date}")
    for key in ('ap','coaches'):
        if key not in incoming:record(old,key,error='Incomplete or inconsistent poll; prior data retained')
    tmp=target.with_suffix('.espn.tmp')
    old.update(season=season,teams=teams,dates=dates)
    tmp.write_text('window.CBB_RANKINGS='+json.dumps(old)+';',encoding='utf-8')
    os.replace(tmp,target)
if __name__=='__main__':
    try:
        run(sys.argv[1] if len(sys.argv)>1 else None)
        with (P/'ranking-sync.log').open('a',encoding='utf-8') as f: f.write(datetime.datetime.now().isoformat()+' ESPN sync successful\n')
    except Exception as e:
        msg="ESPN sync failed; existing ESPN ranks retained: "+str(e)
        print(msg)
        with (P/'ranking-sync.log').open('a',encoding='utf-8') as f: f.write(datetime.datetime.now().isoformat()+' '+msg+'\n')
        sys.exit(1)

