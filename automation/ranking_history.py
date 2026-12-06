"""Archive actual collected rankings; never backdate a newly collected value."""
import datetime
import json
from pathlib import Path

def read(path):
    text=path.read_text(encoding='utf-8-sig')
    return json.loads(text.split('=',1)[1].strip().rstrip(';'))

def collect(root):
    schedule=read(root/'schedule-data.js'); ranks=read(root/'ranking-data.js')
    target=root/'ranking-history.js'
    history=read(target) if target.exists() else {'seasons':{}}
    season=str(schedule['meta']['season'])
    snapshots=history.setdefault('seasons',{}).setdefault(season,[])
    teams={str(t['id']):dict(ranks.get('teams',{}).get(str(t['id']),{}),kp=t.get('rank')) for t in schedule['teams']}
    dates=dict(ranks.get('dates',{})); dates['kp']=schedule['meta'].get('rankDate')
    # Fixed default composite, distinct from a visitor's customized weights.
    def composite(values):
        keys=[k for k in ['kp','bt','bpi','em','massey'] if values and all(isinstance(row.get(k),int) and row[k]>0 for row in values.values())]
        if len(keys)<2:return
        ordered=sorted((sum(row[k] for k in keys)/len(keys),ident) for ident,row in values.items())
        prior=None;rank=0
        for i,(average,ident) in enumerate(ordered):
            if prior!=average:rank=i+1
            values[ident]['composite']=rank;prior=average
    composite(teams)
    for prior in snapshots:composite(prior['teams'])
    snapshot={'collectedAt':schedule['meta']['updated'],'sourceDates':dates,'teams':teams}
    if snapshots and snapshots[-1]['collectedAt']==snapshot['collectedAt']:snapshots[-1]=snapshot
    elif not snapshots or snapshots[-1]['teams']!=teams or snapshots[-1]['sourceDates']!=dates:
        snapshots.append(snapshot)
    target.write_text('window.CBB_RANKING_HISTORY='+json.dumps(history,separators=(',',':'))+';',encoding='utf-8')

if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
