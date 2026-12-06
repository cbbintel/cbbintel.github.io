"""Bridge existing local collector to national dashboard. Never publish online."""
import pathlib,json,re,datetime,os,sys
P=pathlib.Path(__file__).resolve().parent

def read_js(path, name):
 s=path.read_text(encoding='utf-8-sig');m=re.fullmatch(r'\s*window\.'+name+r'\s*=\s*(.*?)\s*;?\s*',s,re.S)
 if not m:raise ValueError('Unexpected data format: '+str(path))
 return json.loads(m[1])

def sync():
 d=json.loads((P/'schedule-data.json').read_text(encoding='utf-8-sig')); ids={str(t['id']) for t in d['teams']}; season=d['meta']['season']
 legacy=read_js(P.parent/'data.js','DATA'); expected=f'{season-1}-{str(season)[-2:]}'
 if legacy['season']!=expected:raise ValueError('Season mismatch')
 date=datetime.date.fromisoformat(legacy['updated'][:10]); age=(datetime.date.today()-date).days
 if not 0<=age<=1:raise ValueError('Legacy snapshot is stale or future-dated: '+str(date))
 teams=legacy['teams']; incoming=[str(t['espn_id']) for t in teams]
 if len(incoming)!=len(set(incoming)) or set(incoming)!=ids:raise ValueError('Team ID coverage mismatch')
 target=P/'ranking-data.js'; old=read_js(target,'CBB_RANKINGS') if target.exists() else {}
 if old.get('season')!=season:old={}
 out=old.get('teams',{});dates=old.get('dates',{}); messages=[]
 for label,key in [('Torvik','bt'),('EvanMiya','em'),('NCAA NET','net')]:
  status=str(legacy.get('source_status',{}).get(label,'')).lower()
  # Only import a source reported live; never relabel a cached ranking with today's date.
  if not status.startswith('live'):messages.append(f'{label}: skipped ({status or "no status"})');continue
  if dates.get(key,'')>date.isoformat():messages.append(f'{label}: newer local data retained');continue
  ranks={str(t['espn_id']):t.get('ranks',{}).get(label) for t in teams}; ranks={i:r for i,r in ranks.items() if type(r) is int and 1<=r<=len(ids)}
  if not ranks or (key in ('bt','em','net') and len(ranks)!=len(ids)):messages.append(f'{label}: incomplete, previous data retained');continue
  for r in out.values():r.pop(key,None)
  for i,r in ranks.items():out.setdefault(i,{})[key]=r
  dates[key]=date.isoformat();messages.append(f'{label}: {len(ranks)}/{len(ids)}')
 if not any(': ' in m and '/' in m for m in messages):raise ValueError('No eligible ranking source: '+'; '.join(messages))
 payload={'season':season,'teams':out,'dates':dates};tmp=target.with_suffix('.tmp');tmp.write_text('window.CBB_RANKINGS='+json.dumps(payload)+';',encoding='utf-8');os.replace(tmp,target)
 return '; '.join(messages)
if __name__=='__main__':
 try:msg=sync();code=0
 except Exception as e:msg='FAILED; prior rankings retained: '+str(e);code=1
 line=datetime.datetime.now().astimezone().isoformat()+' '+msg
 with (P/'ranking-sync.log').open('a',encoding='utf-8') as f:f.write(line+'\n')
 print(line);sys.exit(code)
