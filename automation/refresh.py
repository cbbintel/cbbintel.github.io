"""Run the existing collectors in an isolated staging folder; publish only validated schedules."""
import datetime,json,pathlib,shutil,subprocess,sys,tempfile
from freshness import record, match_ranks, utcnow
ROOT=pathlib.Path(__file__).resolve().parents[1]
def main():
 with tempfile.TemporaryDirectory() as temp:
  stage=pathlib.Path(temp)
  for path in pathlib.Path(__file__).parent.iterdir():
   if path.suffix in ('.py','.csv','.json'):shutil.copy2(path,stage/path.name)
  for name in ['schedule-data.js','ranking-data.js','team-profiles.js','player-data.js','venue-data.js']:
   if (ROOT/name).exists():shutil.copy2(ROOT/name,stage/name)
  raw=(stage/'schedule-data.js').read_text(encoding='utf-8-sig');data=json.loads(raw[raw.index('=')+1:].strip().rstrip(';'))
  season=data['meta']['season'];(stage/'schedule-data.json').write_text(json.dumps(data),encoding='utf-8')
  core=subprocess.run([sys.executable,'collect.py','--season',str(season)],cwd=stage)
  if core.returncode:
   print('WARNING: schedule collection failed; prior validated schedule retained',flush=True)
   shutil.copy2(ROOT/'schedule-data.js',stage/'schedule-data.js')
   (stage/'schedule-data.json').write_text(json.dumps(data),encoding='utf-8')
  # Existing BPI importer validates all pages, season and date; failed sources keep original dates.
  result=subprocess.run([sys.executable,'sync_rankings.py'],cwd=stage)
  if result.returncode:print('WARNING: ESPN rank refresh failed; source dates retained',flush=True)
  sys.path.insert(0,str(stage));import cloud_sources as sources
  sources.YEAR=season
  from sync_rankings_legacy import read_js
  schedule=json.loads((stage/'schedule-data.json').read_text(encoding='utf-8'))
  target=stage/'ranking-data.js';ranks=read_js(target,'CBB_RANKINGS') if target.exists() else {'season':season,'teams':{},'dates':{}}
  if ranks.get('season')!=season:ranks={'season':season,'teams':{},'dates':{}}
  if result.returncode:
   for key in ('bpi','ap','coaches'):record(ranks,key,error='ESPN import failed; previous snapshot retained')
  if core.returncode or not schedule['meta'].get('rankStatus','').startswith('KenPom retrieved this run'):
   record(ranks,'kp',error='KenPom cached or manual snapshot')
  else:record(ranks,'kp',asof=schedule['meta'].get('kenpomAsOf'))
  for key,loader in [('bt',sources.torvik),('em',sources.evanmiya),('net',sources.net)]:
   try:
    incoming=loader()
    values,missing=match_ranks(incoming,schedule['teams'],sources.norm,allow_missing=key=='net')
    if key!='net' and len(set(values.values()))!=len(values):raise ValueError('Duplicate ranks')
    asof=sources.SOURCE_DATES.get(key)
    previous=ranks.get('sources',{}).get(key,{}).get('dataAsOf')
    if asof and previous and asof[:10]<previous[:10]:raise ValueError('Older source snapshot rejected')
    oldvalues={ident:row[key] for ident,row in ranks.get('teams',{}).items() if key in row}
    for row in ranks.setdefault('teams',{}).values():row.pop(key,None)
    for ident,value in values.items():ranks['teams'].setdefault(ident,{})[key]=value
    if asof or values!=oldvalues or key not in ranks.setdefault('dates',{}):
     ranks['dates'][key]=asof[:10] if asof else utcnow()[:10]
    item=record(ranks,key,asof=asof)
    item.update(coverage=len(values),missingTeams=missing)
    print(key+': refreshed '+str(len(values))+' teams; not ranked: '+', '.join(missing),flush=True)
   except Exception as e:
    record(ranks,key,error=e)
    print(key+': retained prior dated source: '+str(e),flush=True)
  from cbbd_rankings import collect as collect_cbbd_ranks
  collect_cbbd_ranks(ranks,schedule)
  target.write_text('window.CBB_RANKINGS='+json.dumps(ranks)+';',encoding='utf-8')
  for args,output in [(['profiles.py','--season',str(season)],'team-profiles.js'),(['player_stats.py','--root',str(stage)],'player-data.js'),(['venues.py'],'venue-data.js')]:
   supplement=subprocess.run([sys.executable,*args],cwd=stage)
   if supplement.returncode:
    print('WARNING: '+output+' refresh failed; prior snapshot retained',flush=True)
    if (ROOT/output).exists():shutil.copy2(ROOT/output,stage/output)
  for name in ['schedule-data.js','ranking-data.js','team-profiles.js','player-data.js','venue-data.js']:shutil.copy2(stage/name,ROOT/name)
if __name__=='__main__':
 main()
 from ranking_history import collect
 collect(ROOT)
 try:
  from pro_alumni import collect as collect_alumni
  collect_alumni(ROOT)
 except Exception as error:print("NBA alumni refresh unavailable; retained prior snapshot:",type(error).__name__)


 # Optional supplements never prevent core schedule publication.
 try:
  from cbbd_supplements import collect as collect_supplements
  collect_supplements(ROOT)
 except Exception as error:print("CBBD supplements unavailable; retained prior snapshot:",type(error).__name__)



 try:
  from rotations import collect as collect_rotations
  collect_rotations(ROOT, limit=3000)
 except Exception as error:print("Historical rotations unavailable; retained prior snapshot:",type(error).__name__)

 try:
  from roster_careers import collect as collect_careers
  collect_careers(ROOT)
 except Exception as error:print("Career history refresh unavailable; retained prior snapshot:",type(error).__name__)
