"""Build home-arena records offline from the existing validated schedule cache."""
import collections,datetime,json,pathlib
P=pathlib.Path(__file__).resolve().parent
def read(path):
 s=path.read_text(encoding='utf-8-sig');return json.loads(s[s.index('=')+1:].strip().rstrip(';'))
def collect(root=P,cache_source=None):
 root=pathlib.Path(root);data=read(root/'schedule-data.js');year=data['meta']['season'];cache=pathlib.Path(cache_source) if cache_source else root/'cache'/str(year);target=root/'venue-data.js';old=read(target) if target.exists() else {};old=old if old.get('season')==year else {};override=root/'arena-overrides.json';overrides=json.loads(override.read_text()) if override.exists() else {};output={};errors=[]
 for t in data['teams']:
  ident=str(t['id']);file=cache/(ident+'.json');result={}
  try:
   payload=json.loads(file.read_text(encoding='utf-8-sig'));returned=payload.get('requestedSeason',payload.get('season',{})).get('year')
   if int(returned)!=year:raise ValueError('Schedule season mismatch')
   venues=[]
   for event in payload.get('events',[]):
    for c in event.get('competitions',[]):
     own=next((s for s in c.get('competitors',[]) if str(s.get('team',{}).get('id',s.get('id')))==ident),{})
     if own.get('homeAway')=='home' and c.get('neutralSite') is False and c.get('venue',{}).get('fullName'):venues.append(c['venue'])
   if not venues:raise ValueError('No verified home-game venue in schedule cache')
   name=collections.Counter(v['fullName'] for v in venues).most_common(1)[0][0];venue=next(v for v in venues if v['fullName']==name);capacity=venue.get('capacity');capacity=capacity if isinstance(capacity,(int,float)) and capacity>0 else None
   result={'name':name,'capacity':capacity,'source':'ESPN home-game schedules; most frequent venue','url':f'https://www.espn.com/mens-college-basketball/team/schedule/_/id/{ident}/season/{year}','updated':datetime.datetime.fromtimestamp(file.stat().st_mtime,datetime.timezone.utc).isoformat(),'otherHomeArenas':sorted(set(v['fullName'] for v in venues if v['fullName']!=name))}
  except Exception as e:
   result={**old.get('teams',{}).get(ident,{}),'error':str(e),'cached':ident in old.get('teams',{})};errors.append({'id':ident,'error':str(e)})
  explicit=overrides.get(ident)
  if explicit and (not result.get('name') or result['name'].casefold()==explicit['name'].casefold()):result.update(explicit)
  output[ident]=result
 payload={'season':year,'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'teams':output,'errors':errors}
 tmp=target.with_suffix('.tmp');tmp.write_text('window.CBB_VENUES='+json.dumps(payload,ensure_ascii=True).replace('<','\\u003c')+';',encoding='utf-8');tmp.replace(target)
 print('Offline home arena records:',sum(bool(v.get('name')) for v in output.values()),'; explicit capacities:',sum(bool(v.get('capacity')) for v in output.values()),flush=True)
if __name__=='__main__':collect()
