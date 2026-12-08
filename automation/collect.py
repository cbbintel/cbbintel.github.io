import json, re, csv, time, argparse, pathlib, urllib.request, concurrent.futures, datetime, unicodedata, os, statistics
from html.parser import HTMLParser
from team_match import match_roster, key
from opponent_status import classify

P=pathlib.Path(__file__).resolve().parent
BASE='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball'
def get(url):
 for i in range(3):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; CBB personal schedule collector)'}),timeout=25) as r:return r.read().decode('utf-8')
  except Exception:
   if i==2:raise
   time.sleep(2**i)
def js(url):return json.loads(get(url))
def norm(s):
 s=unicodedata.normalize('NFKD',s).lower().replace('&','and');s=re.sub(r'\bst\.?\b','state',s);return re.sub('[^a-z0-9]','',s)
class KP(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None;self.link=None;self.name='';self.inlink=False
 def handle_starttag(self,t,a):
  if t=='tr':self.row=[];self.name=''
  if t=='td' and self.row is not None:self.cell=''
  if t=='a' and self.cell is not None and 'team.php' in dict(a).get('href',''):self.inlink=True
 def handle_data(self,d):
  if self.cell is not None:self.cell+=d
  if self.inlink:self.name+=d
 def handle_endtag(self,t):
  if t=='a':self.inlink=False
  if t=='td' and self.cell is not None:self.row.append(self.cell.strip());self.cell=None
  if t=='tr' and self.row is not None:
   r=self.row
   if len(r)>3 and r[0].isdigit() and self.name.strip() and re.fullmatch(r'\d+-\d+',r[3]):self.rows.append((self.name.strip(),int(r[0]),r[2],r[3]))
   self.row=None

def atomic(path,s):
 tmp=path.with_suffix(path.suffix+'.tmp');tmp.write_text(s,encoding='utf-8');os.replace(tmp,path)
def game_date(value):
 # ESPN timestamps are UTC; Eastern dates align with the published scoreboard.
 try:
  dt=datetime.datetime.fromisoformat(value.replace('Z','+00:00'))
  if dt.tzinfo is None:return dt.date().isoformat()
  dt=dt.astimezone(datetime.timezone.utc);y=dt.year
  mar=datetime.datetime(y,3,8,7,tzinfo=datetime.timezone.utc);mar+=datetime.timedelta(days=(6-mar.weekday())%7)
  nov=datetime.datetime(y,11,1,6,tzinfo=datetime.timezone.utc);nov+=datetime.timedelta(days=(6-nov.weekday())%7)
  return (dt-datetime.timedelta(hours=4 if mar<=dt<nov else 5)).date().isoformat()
 except (ValueError,AttributeError):return str(value or '')[:10]
VERSION='9.0'
def game_kind(flag, team, opponent, date, year):
 if isinstance(flag,bool):return 'Conference' if flag else 'Nonconference'
 if not opponent:return 'Unknown'
 if team['conf']!=opponent['conf']:return 'Nonconference'
 if {team['id'],opponent['id']}=={'153','152'} and date=='2026-12-15':return 'Nonconference'
 return 'Conference (inferred)' if date>=f'{year-1}-12-26' else 'Unknown'
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--season',type=int,default=2027);ap.add_argument('--workers',type=int,default=4);ap.add_argument('--audit-only',action='store_true');args=ap.parse_args();year=args.season
 print(f'CBB collector {VERSION} | {P}',flush=True)
 cache=P/'cache'/str(year);cache.mkdir(parents=True,exist_ok=True)
 kp=[];kp_note='';kp_asof=None;kp_path=cache/'kenpom.json'
 try:
  page=get(f'https://kenpom.com/index.php?y={year}');parser=KP();parser.feed(page);kp=parser.rows
  plain=re.sub('<[^>]+>',' ',page);plain=' '.join(plain.split())
  stamp=re.search(r'(?:Data through games of|games played on)\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+)?([A-Za-z]+)\s+(\d{1,2})',plain,re.I)
  if stamp:
   month=datetime.datetime.strptime(stamp[1],'%B').month;kp_asof=datetime.date(year-1 if month>=7 else year,month,int(stamp[2])).isoformat()
  if len(kp)<350 or len({x[1] for x in kp})!=len(kp):raise ValueError('Incomplete KenPom table')
  atomic(kp_path,json.dumps({'asof':datetime.datetime.now().isoformat(),'rows':kp}));kp_note='KenPom retrieved this run'
 except Exception as e:
  kp=[];kp_note='KenPom unavailable: '+str(e)
  if kp_path.exists():k=json.loads(kp_path.read_text());kp=k['rows'];kp_note+='; cached '+k['asof']
  elif (P/'kenpom.csv').exists():
   with (P/'kenpom.csv').open(encoding='utf-8-sig') as f:kp=[(r['team'],int(r['rank']),r['conference'],r['record']) for r in csv.DictReader(f)]
   kp_note+='; local CSV (date not verified)'
 roster=js(BASE+'/teams?groups=50&limit=1000');raw=[x['team'] for sp in roster['sports'] for lg in sp['leagues'] for x in lg['teams']];raw=list({str(t['id']):t for t in raw}.values())
 if len(raw)<350:raise RuntimeError(f'Only {len(raw)} teams in directory; refusing incomplete national refresh')
 override_path=P/'team-overrides.json'
 overrides=json.loads(override_path.read_text(encoding='utf-8-sig')) if override_path.exists() else {}
 matches,audit,missing=match_roster(raw,kp,overrides)
 report={'season':year,'espnTeams':len(raw),'kenpomTeams':len(kp),'matched':len(matches),'unmatchedESPN':audit,'unmatchedKenPom':missing,'complete':bool(kp) and not audit and not missing}
 atomic(P/'team-match-audit.json',json.dumps(report,indent=2))
 atomic(P/'unmatched-teams.json',json.dumps(audit,indent=2))
 print(f"Team matching: {len(matches)}/{len(raw)} ESPN; {len(missing)} KenPom identities unmatched",flush=True)
 if not report['complete']:
  raise RuntimeError('National identity audit failed. Existing dashboard preserved. Inspect team-match-audit.json and add verified ESPN ID to exact KenPom name in team-overrides.json; rerun.')
 if args.audit_only:
  print('PASS: every roster identity matched exactly once in both directions.',flush=True);return
 teams=[];byid={};fail=[];data=[];loaded=[];states={};campus={};coords={};event_audit=[]
 for t in raw:
  ident=str(t['id']);name=t.get('location') or t['displayName'];kn,r,c,rec=matches[ident];name=kn if ident in ('193','2390') else name;obj={'id':ident,'name':name,'rank':r,'conf':c,'record':rec,'kenpomName':kn};teams.append(obj);byid[ident]=obj
 # Prevent ambiguous display labels (e.g. Miami).
 for t in teams:
  if sum(x['name']==t['name'] for x in teams)>1:t['name']+=' ('+t['id']+')'
 def fetch(t):
  path=cache/(t['id']+'.json');error=None
  try:
   j=js(BASE+'/teams/'+t['id']+'/schedule?season='+str(year));
   if not j.get('events'):raise ValueError('No events')
   atomic(path,json.dumps(j))
  except Exception as e:
   error=str(e);j=json.loads(path.read_text()) if path.exists() else None
  return t,j,error
 def score(x):
  s=x.get('score','');return s.get('displayValue',s.get('value','')) if isinstance(s,dict) else s
 for t,j,error in concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(args.workers,6))).map(fetch,teams):
  if error:fail.append({'team':t['name'],'error':error,'cached':bool(j)})
  if not j:continue
  rows=[];seen=set();home=[];wins=loss=0
  for e in j.get('events',[]):
   d=game_date(e.get('date',''));c=(e.get('competitions') or [{}])[0];typ=e.get('season',{}).get('type');typ=typ.get('id') if isinstance(typ,dict) else typ
   if not f'{year-1}-11-01'<=d<=f'{year}-03-15' or str(typ) in ('1','3') or not c:continue
   eid=str(e.get('id') or c.get('id'));me=next((x for x in c.get('competitors',[]) if str(x.get('team',{}).get('id'))==t['id']),None);opp=next((x for x in c.get('competitors',[]) if str(x.get('team',{}).get('id'))!=t['id']),None)
   if not me or not opp or eid in seen:continue
   seen.add(eid);o=opp['team'];ot=byid.get(str(o.get('id')));name=ot['name'] if ot else o.get('displayName','TBD');a=c.get('venue',{}).get('address',{});loc=', '.join(str(a[k]) for k in ('city','state') if a.get(k)) or 'Location not verified';site='Neutral' if c.get('neutralSite') is True else {'home':'Home','away':'Away'}.get(me.get('homeAway'),'Unknown') if c.get('neutralSite') is False else 'Unknown';status=(c.get('status') or e.get('status') or {}).get('type',{});result=status.get('shortDetail','Scheduled');flag=c.get('conferenceCompetition');flag=e.get('conferenceCompetition') if not isinstance(flag,bool) else flag;kind='Conference' if flag is True else 'Nonconference' if flag is False else 'Unknown'
   kind=game_kind(flag,t,ot,d,year)
   event_audit.append({'team':t['name'],'date':d,'opponent':name,'espn_id':str(o.get('id','')),'event_id':eid,'gameType':kind,'classificationSource':'ESPN flag' if isinstance(flag,bool) else 'different conferences' if ot and t['conf']!=ot['conf'] else 'inference or exception' if kind!='Unknown' else 'unverified','opponentStatus':'Division I' if ot else 'TBD' if not o.get('id') or name.strip().lower() in ('tbd','tba','to be determined') else 'Outside roster — unverified'})
   if status.get('completed') and isinstance(me.get('winner'),bool):
    wins+=int(me['winner']);loss+=int(not me['winner']);result=('W ' if me['winner'] else 'L ')+str(score(me))+'–'+str(score(opp))
   if site=='Home' and a.get('state'):home.append(loc)
   rows.append([t['name'],d,name,site,loc,ot['rank'] if ot else None,result,None,None,kind,str(o.get('id',''))])
  if len(rows)<25:fail.append({'team':t['name'],'error':f'Only {len(rows)} regular-season entries; verify schedule completeness','cached':False})
  if rows:
   loaded.append(t['name']);data.extend(rows)
   if t['record']=='—':t['record']=f'{wins}-{loss}'
   if home:
    city=statistics.mode(home);campus[t['name']]=city;states[t['name']]=city.rsplit(', ',1)[-1]
  print(f'{len(loaded)}/{len(teams)} {t["name"]}: {len(rows)} games'+(' (cached/error)' if error else ''),flush=True)
 # Optional local city coordinate CSV: city,state,lat,lon. Never guess missing coordinates.
 if (P/'cities.csv').exists():
  with (P/'cities.csv').open(encoding='utf-8-sig') as f:
   for r in csv.DictReader(f):coords[r['city']+', '+r['state']]=[float(r['lat']),float(r['lon'])]
 missing_games=[]
 for g in data:
  oid=g.pop();o=byid.get(oid);rec=o['record'] if o else ''
  category=classify(oid,g[2],byid,report['complete']);g.append(category)
  if category=='Outside D-I roster' and g[9]=='Unknown':g[9]='Nonconference'
  if category=='Outside D-I roster' and g[2]=='Eastern Oregon Mountaineers':g[10]='Non-D-I (verified)' 
  if not o:missing_games.append({'team':g[0],'date':g[1],'opponent':g[2],'espn_id':oid,'reason':g[10]})
  if re.fullmatch(r'\d+-\d+',rec):g[7],g[8]=map(int,rec.split('-'))
 atomic(P/'unranked-game-opponents.json',json.dumps(missing_games,indent=2))
 for a,g in zip(event_audit,data):
  a['opponentStatus']=g[10];a['gameType']=g[9]
 atomic(P/'game-audit.json',json.dumps(event_audit,indent=2))
 atomic(P/'collection-attempt.json',json.dumps({'version':VERSION,'updated':datetime.datetime.now().astimezone().isoformat(),'loaded':len(loaded),'failures':fail},indent=2))
 print('Unmatched roster teams: 0; schedule rows with opponents outside matched roster:',len(missing_games),flush=True)
 if not data or len(loaded)!=len(teams) or fail:raise RuntimeError('Incomplete or cached schedule collection; existing dashboard preserved. Review collection-attempt.json.')
 teams.sort(key=lambda t:(t['rank'] is None,t['rank'] or 9999,t['name']))
 payload={'eventIds':{json.dumps([a['team'],a['date'],a['opponent']],separators=(',',':'),ensure_ascii=False):a['event_id'] for a in event_audit},'teams':teams,'data':data,'loaded':loaded,'state':states,'campus':campus,'cityCoords':coords,'meta':{'collectorVersion':VERSION,'season':year,'updated':datetime.datetime.now().astimezone().isoformat(),'rankStatus':kp_note,'kenpomAsOf':kp_asof,'identityAudit':report,'unrankedGameOpponents':missing_games,'opponentStatusCounts':{k:sum(g[10]==k for g in data) for k in sorted({g[10] for g in data})},'failures':fail,'ranked':sum(t['rank'] is not None for t in teams), 'shortSchedules':[t['name'] for t in teams if sum(g[0]==t['name'] for g in data)<25]}}
 atomic(P/'schedule-data.json',json.dumps(payload,ensure_ascii=False));atomic(P/'schedule-data.js','window.CBB_DATA='+json.dumps(payload,ensure_ascii=True).replace('<','\\u003c')+';')
 history=P/'history';history.mkdir(exist_ok=True);atomic(history/(datetime.date.today().isoformat()+'.json'),json.dumps(payload,ensure_ascii=False));print('Dashboard data updated. Failures:',len(fail))
if __name__=='__main__':main()

