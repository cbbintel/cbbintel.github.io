"""Optional, cached CBBD recruiting and draft enrichment: daily supplements plus weekly historical recruiting."""
import datetime
import json
import os
from pathlib import Path
import requests
from ranking_history import read

def collect(root):
    target=root/'cbbd-data.js'
    data=read(target) if target.exists() else {'recruits':[],'recruitingTeams':[],'draft':[],'updated':None}
    token=os.environ.get('CBBD_API_KEY')
    if not token:
        print('CBBD secret not configured; retained collected supplements')
    else:
        now=datetime.datetime.now(datetime.timezone.utc)
        season=read(root/'schedule-data.js')['meta']['season']
        def fetch(path,params):
            response=requests.get('https://api.collegebasketballdata.com'+path,params=params,headers={'Authorization':'Bearer '+token},timeout=30)
            if not response.ok:raise RuntimeError('CBBD returned HTTP '+str(response.status_code)+'; cached data retained')
            rows=response.json()
            if not isinstance(rows,list) or any(not isinstance(row,dict) for row in rows):raise ValueError('Unexpected CBBD response')
            return rows
        fresh=data.get('updated') and data.get('year')==season and now-datetime.datetime.fromisoformat(data['updated'])<datetime.timedelta(hours=24)
        if not fresh:
            incoming={**data,'year':season,'updated':now.isoformat(),'source':'https://api.collegebasketballdata.com','status':'collected'}
            for key,path,params in [('recruits','/recruiting/players',{'year':season}),('recruitingTeams','/recruiting/teams',{'year':season}),('draft','/draft/picks',{})]:
                incoming[key]=fetch(path,params)
            data=incoming
        history_fresh=data.get('rosterRecruitsUpdated') and data.get('rosterRecruitsSeason')==season and data.get('recruitingHistory') is not None and now-datetime.datetime.fromisoformat(data['rosterRecruitsUpdated'])<datetime.timedelta(days=7)
        if not history_fresh:
            try:
                # Omitting year requests historical recruiting; never mix upcoming commits into current rosters.
                rows=fetch('/recruiting/players',{})
                history=[r for r in rows if isinstance(r.get('year'),int) and r['year']<=season+1]
                rows=[{k:r.get(k) for k in ('id','name','year','committedTo','ranking','stars')} for r in rows if isinstance(r.get('year'),int) and season-9<=r['year']<season]
                if not rows:raise ValueError('No historical recruiting returned')
                data.update(recruitingHistory=history,recruitingHistoryUpdated=now.isoformat(),rosterRecruits=rows,rosterRecruitsUpdated=now.isoformat(),rosterRecruitsSeason=season)
                print('Historical recruiting records:',len(rows))
            except Exception as error:
                print('Historical recruiting unavailable; retained prior history:',type(error).__name__)

    target.write_text('window.CBB_SUPPLEMENTS='+json.dumps(data,separators=(',',':'))+';',encoding='utf-8')
if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
