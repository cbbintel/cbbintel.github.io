"""Run the existing collectors in an isolated staging folder; publish only validated schedules."""
import datetime,json,pathlib,shutil,subprocess,sys,tempfile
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
  subprocess.run([sys.executable,'collect.py','--season',str(season)],cwd=stage,check=True)
  # Existing BPI importer validates all pages, season and date; failed sources keep original dates.
  result=subprocess.run([sys.executable,'sync_rankings.py'],cwd=stage)
  if result.returncode:print('WARNING: ESPN rank refresh failed; source dates retained',flush=True)
  sys.path.insert(0,str(stage));import cloud_sources as sources
  sources.YEAR=season
  from sync_rankings_legacy import read_js
  schedule=json.loads((stage/'schedule-data.json').read_text(encoding='utf-8'))
  target=stage/'ranking-data.js';ranks=read_js(target,'CBB_RANKINGS') if target.exists() else {'season':season,'teams':{},'dates':{}}
  if ranks.get('season')!=season:ranks={'season':season,'teams':{},'dates':{}}
  for key,loader in [('bt',sources.torvik),('em',sources.evanmiya),('net',sources.net)]:
   try:
    incoming=loader();indexed={sources.norm(name):value for name,value in incoming.items()}
    matched={str(t['id']):indexed.get(sources.norm(t['name'])) or indexed.get(sources.norm(t.get('kenpomName',t['name']))) for t in schedule['teams']}
    if any(v is None for v in matched.values()):raise ValueError('Full team coverage required')
    values={ident:int(value[0]) for ident,value in matched.items()}
    if any(v<1 or v>len(values) for v in values.values()) or (key!='net' and len(set(values.values()))!=len(values)):raise ValueError('Invalid ranks')
    for row in ranks.setdefault('teams',{}).values():row.pop(key,None)
    for ident,value in values.items():ranks['teams'].setdefault(ident,{})[key]=value
    ranks.setdefault('dates',{})[key]=datetime.date.today().isoformat()
    print(key+': refreshed '+str(len(values))+' teams',flush=True)
   except Exception as e:print(key+': retained prior dated source: '+str(e),flush=True)
  target.write_text('window.CBB_RANKINGS='+json.dumps(ranks)+';',encoding='utf-8')
  subprocess.run([sys.executable,'profiles.py','--season',str(season)],cwd=stage,check=True)
  subprocess.run([sys.executable,'player_stats.py','--root',str(stage)],cwd=stage,check=True)
  subprocess.run([sys.executable,'venues.py'],cwd=stage,check=True)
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
