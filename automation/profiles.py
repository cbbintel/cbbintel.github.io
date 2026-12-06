"""Optional team detail cache; independent from schedule publication."""
import json, datetime, concurrent.futures, pathlib, argparse
from collect import js, atomic, BASE, P

def collect_profiles(season=2027):
    data=json.loads((P/'schedule-data.json').read_text(encoding='utf-8'))
    if data['meta']['season']!=season: raise ValueError('Schedule season mismatch')
    path=P/'team-profiles.js'; cache=P/'cache'/str(season)/'profiles';cache.mkdir(parents=True,exist_ok=True)
    def work(t):
        ident=t['id']; result={}; errors={}
        for kind, suffix in [('school',''),('roster','/roster'),('statistics','/statistics')]:
            file=cache/(ident+'-'+kind+'.json')
            try:
                value=js(BASE+'/teams/'+ident+suffix+'?season='+str(season))
                if not isinstance(value,dict) or not value: raise ValueError('Empty response')
                if kind=='roster' and not value.get('athletes'): raise ValueError('No athletes returned')
                if kind=='school' and not value.get('team'): raise ValueError('No team returned')
                atomic(file,json.dumps({'data':value,'updated':datetime.datetime.now().astimezone().isoformat()}))
                result[kind]=json.loads(file.read_text(encoding='utf-8'))
            except Exception as e:
                errors[kind]=str(e)
                if file.exists(): result[kind]=json.loads(file.read_text(encoding='utf-8'));result[kind]['cached']=True
        result['errors']=errors
        return ident,result
    output={}
    for ident,result in concurrent.futures.ThreadPoolExecutor(max_workers=4).map(work,data['teams']):
        output[ident]=result
        print(f'Profiles {len(output)}/{len(data["teams"])}: {ident}',flush=True)
    atomic(path,'window.CBB_PROFILES='+json.dumps({'season':season,'teams':output},ensure_ascii=True).replace('<','\\u003c')+';')
    print('Profile collection complete; source failures:',sum(len(x['errors']) for x in output.values()))
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--season',type=int,default=2027);collect_profiles(ap.parse_args().season)
