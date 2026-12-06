"""Collect compact, ID-matched player totals. Preserve failed players with original timestamps."""
import argparse,concurrent.futures,datetime,json,math,pathlib,time,urllib.request
P=pathlib.Path(__file__).resolve().parent
KEYS={'gamesPlayed','gamesStarted','minutes','avgMinutes','points','avgPoints','totalRebounds','avgRebounds','assists','avgAssists','steals','avgSteals','blocks','avgBlocks','turnovers','avgTurnovers','fouls','avgFouls','fieldGoalsMade','fieldGoalsAttempted','fieldGoalPct','threePointFieldGoalsMade','threePointFieldGoalsAttempted','threePointFieldGoalPct','freeThrowsMade','freeThrowsAttempted','freeThrowPct','offensiveRebounds','defensiveRebounds','assistTurnoverRatio'}
def read_js(path):
 s=path.read_text(encoding='utf-8-sig');return json.loads(s[s.index('=')+1:].strip().rstrip(';'))
def flatten(a):
 out=[]
 for item in a or []:
  if item.get('items') is not None:out.extend(flatten(item['items']))
  elif item.get('athletes') is not None:out.extend(flatten(item['athletes']))
  elif item.get('id'):out.append(item)
 return out
def parse(payload,ident,season):
 ref=payload.get('athlete',{}).get('$ref','');season_ref=payload.get('season',{}).get('$ref','')
 if f'/athletes/{ident}?' not in ref or f'/seasons/{season}?' not in season_ref:raise ValueError('Player/season identity mismatch')
 own=payload.get('$ref','')
 if f'/seasons/{season}/types/2/athletes/{ident}/statistics/' not in own:raise ValueError('Regular season could not be verified')
 stats={};ranks={}
 for c in payload.get('splits',{}).get('categories',[]):
  for s in c.get('stats',[]):
   key=s.get('name');v=s.get('value')
   if key not in KEYS or not isinstance(v,(int,float)) or not math.isfinite(v):continue
   stats[key]=v
   if isinstance(s.get('rank'),int) and s['rank']>0:ranks[key]=s['rank']
 if not stats:raise ValueError('No player statistics returned')
 return {'id':str(ident),'season':season,'stats':stats,'providerRanks':ranks,'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'ESPN core regular-season statistics'}
def collect(root=P,only=None,workers=6):
 root=pathlib.Path(root);profiles=read_js(root/'team-profiles.js');season=profiles['season'];target=root/'player-data.js';old=read_js(target) if target.exists() else {};old=old if old.get('season')==season else {};players={};rosters={};errors=[]
 for team,profile in profiles['teams'].items():
  if only and team not in only:continue
  athletes=flatten(profile.get('roster',{}).get('data',{}).get('athletes',[]));rosters[team]=[str(a['id']) for a in athletes if a.get('id')]
  for a in athletes:
   if a.get('id'):players.setdefault(str(a['id']),a)
 def work(item):
  ident,a=item
  try:
   u=f'https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/seasons/{season}/types/2/athletes/{ident}/statistics/0'
   with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'CBBIntel public statistics dashboard'}),timeout=18) as r:payload=json.load(r)
   result=parse(payload,ident,season);result.update(name=a.get('displayName') or a.get('fullName'),className=a.get('experience',{}).get('displayValue'),position=a.get('position',{}).get('abbreviation'),headshot=a.get('headshot',{}).get('href'));return ident,result,None
  except Exception as e:
   cached=old.get('players',{}).get(ident)
   if cached:cached={**cached,'cached':True,'error':str(e)}
   return ident,cached,str(e)
 output={};done=0
 with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(workers,8))) as pool:
  for ident,result,error in pool.map(work,players.items()):
   done+=1
   if result:output[ident]=result
   if error:errors.append({'id':ident,'error':error})
   if done%100==0 or done==len(players):print(f'Players {done}/{len(players)}; source issues {len(errors)}',flush=True)
 if not output or (len(players)>100 and len(output)<len(players)*0.2):raise RuntimeError('Insufficient player coverage; existing published snapshot preserved')
 data={'season':season,'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'players':output,'rosters':rosters,'coverage':{'expected':len(players),'available':len(output),'fresh':sum(not p.get('cached') for p in output.values()),'teams':len(rosters)},'errors':errors,'rankNote':'ESPN provider rank; eligibility/population not independently verified. Regular season only.'}
 tmp=target.with_suffix('.tmp');tmp.write_text('window.CBB_PLAYERS='+json.dumps(data,ensure_ascii=True).replace('<','\\u003c')+';',encoding='utf-8');tmp.replace(target)
 return data
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--root',default=str(P));ap.add_argument('--teams');ap.add_argument('--workers',type=int,default=6);a=ap.parse_args();collect(a.root,set(a.teams.split(',')) if a.teams else None,a.workers)
