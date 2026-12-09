"""Cache verified completed-game starter/bench totals; never infer roles from season starts."""
import concurrent.futures
import datetime
import json
import re
from pathlib import Path
import requests
from ranking_history import read

BASE='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='

def number(v):
    try:
        if ':' in str(v):
            m,s=map(float,str(v).split(':'));return m+s/60
        return float(v)
    except (TypeError,ValueError):return None

def parse(data,event,season):
    header=data.get('header',{});c=(header.get('competitions') or [{}])[0]
    if str(header.get('id'))!=str(event) or not c.get('status',{}).get('type',{}).get('completed'):return None
    if header.get('season',{}).get('year')!=season:return None
    result={}
    for group in data.get('boxscore',{}).get('players',[]):
        ident=str(group.get('team',{}).get('id',''))
        opponent=next((x for x in c.get('competitors',[]) if str(x.get('team',{}).get('id'))==ident),{})
        score=number(opponent.get('score'));totals={'starterPoints':0,'benchPoints':0,'starterMinutes':0,'benchMinutes':0};count=0;valid=True
        stats=next((s for s in group.get('statistics',[]) if 'MIN' in s.get('labels',[]) and 'PTS' in s.get('labels',[])),None)
        if not stats:continue
        labels=stats['labels']
        for p in stats.get('athletes',[]):
            if p.get('didNotPlay') is True:continue
            vals=p.get('stats',[])
            if not isinstance(p.get('starter'),bool) or len(vals)<len(labels):valid=False;break
            minutes=number(vals[labels.index('MIN')]);points=number(vals[labels.index('PTS')])
            if minutes is None or points is None or minutes<0 or points<0:valid=False;break
            role='starter' if p['starter'] else 'bench';count+=int(p['starter']);totals[role+'Points']+=points;totals[role+'Minutes']+=minutes
        if valid and count==5 and score is not None and totals['starterPoints']+totals['benchPoints']==score and totals['starterMinutes']+totals['benchMinutes']>=195:
            result[ident]=totals
    return {'date':c.get('date'),'teams':result} if result else None

def collect(root,limit=300):
    schedule=read(root/'schedule-data.js');season=schedule['meta']['season'];target=root/'rotation-data.js'
    previous=read(target) if target.exists() else {};games=previous.get('games',{}) if previous.get('season')==season else {}
    expected={};teamids={t['name']:str(t['id']) for t in schedule['teams']}
    for row in schedule['data']:
        if not re.match(r'^[WL]\s',str(row[6])):continue
        key=json.dumps(row[:3],separators=(',',':'),ensure_ascii=False);event=schedule.get('eventIds',{}).get(key)
        if event:expected.setdefault(teamids[row[0]],set()).add(str(event))
    allids=set().union(*expected.values()) if expected else set();games={k:v for k,v in games.items() if k in allids}
    pending=[i for i in sorted(allids) if any(i in ids and ident not in games.get(i,{}).get('teams',{}) for ident,ids in expected.items())][:limit]
    def fetch(event):
        try:
            r=requests.get(BASE+event,timeout=20);r.raise_for_status();return event,parse(r.json(),event,season)
        except (requests.RequestException,ValueError):return event,None
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for event,value in pool.map(fetch,pending):
            if value:games[event]=value
    teams={}
    for ident,ids in expected.items():
        rows=[games[i]['teams'][ident] for i in ids if ident in games.get(i,{}).get('teams',{})]
        teams[ident]={'games':len(rows),'expected':len(ids),**{k:sum(r[k] for r in rows)/len(rows) if rows else None for k in ('starterPoints','benchPoints','starterMinutes','benchMinutes')}}
    payload={'season':season,'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':BASE,'games':games,'teams':teams}
    target.write_text('window.CBB_ROTATIONS='+json.dumps(payload,separators=(',',':'))+';',encoding='utf-8')
    print('Historical rotation coverage:',sum(t['games'] for t in teams.values()),'of',sum(t['expected'] for t in teams.values()),'team games',flush=True)

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--limit',type=int,default=300);args=p.parse_args();collect(Path(__file__).resolve().parents[1],args.limit)
