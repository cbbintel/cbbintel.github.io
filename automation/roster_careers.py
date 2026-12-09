"""Collect source-listed college career appearances by stable ESPN athlete ID."""
import concurrent.futures,datetime,json
from pathlib import Path
import requests
BASE='https://site.web.api.espn.com/apis/common/v3/sports/basketball/mens-college-basketball/athletes/'
def read(path):
 return json.loads(path.read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
def parse(data,season):
 if not any(f.get('name')=='league' and f.get('value')=='mens-college-basketball' for f in data.get('filters',[])):raise ValueError('Wrong sport')
 rows={}
 for cat in data.get('categories',[]):
  if cat.get('name')!='averages' or 'gamesPlayed' not in cat.get('names',[]):continue
  ix=cat['names'].index('gamesPlayed')
  for r in cat.get('statistics',[]):
   year=r.get('season',{}).get('year');team=str(r.get('teamId',''))
   if not isinstance(year,int) or year>season or not team.isdigit():raise ValueError('Invalid season/team')
   value=r.get('stats',[])[ix];gp=float(value)
   if not gp.is_integer() or not 0<=gp<=60:raise ValueError('Invalid appearances')
   key=(year,team)
   if key in rows and rows[key]['games']!=int(gp):raise ValueError('Conflicting duplicate')
   rows[key]={'year':year,'teamId':team,'games':int(gp)}
 if not rows:raise ValueError('No seasons')
 # Aggregate rows alongside split-team rows cannot safely be added together.
 for year in {r['year'] for r in rows.values()}:
  if sum(r['games'] for r in rows.values() if r['year']==year)>60:raise ValueError('Ambiguous season total')
 return {'seasons':sorted(rows.values(),key=lambda r:(r['year'],r['teamId'])),'games':sum(r['games'] for r in rows.values())}
def collect(root):
 profiles=read(root/'team-profiles.js');season=profiles['season'];target=root/'roster-careers.js';old=read(target) if target.exists() else {};prior=old.get('players',{}) if old.get('season')==season else {};ids=set()
 for team in profiles.get('teams',{}).values():
  roster=team.get('roster',{}).get('data',{})
  if roster.get('season',{}).get('year')!=season:continue
  for group in roster.get('athletes',[]):
   for p in group.get('items',[group]):
    if str(p.get('id','')).isdigit():ids.add(str(p['id']))
 now=datetime.datetime.now(datetime.timezone.utc).isoformat()
 def fetch(ident):
  try:
   r=requests.get(BASE+ident+'/stats?region=us&lang=en',timeout=20);r.raise_for_status();entry=parse(r.json(),season);entry.update(updated=now,source=BASE+ident+'/stats?region=us&lang=en');return ident,entry
  except (requests.RequestException,ValueError,KeyError,IndexError,TypeError):
   return ident,{**prior[ident],'cached':True} if ident in prior else None
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:players={i:p for i,p in pool.map(fetch,sorted(ids)) if p}
 target.write_text('window.CBB_CAREERS='+json.dumps({'season':season,'updated':now,'players':players},separators=(',',':'))+';',encoding='utf-8')
 print('Career histories:',len(players),'of',len(ids),'roster players',flush=True)
if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
