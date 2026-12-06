"""Optional, cached CBBD recruiting and draft enrichment: three requests per day."""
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
        if data.get('updated') and now-datetime.datetime.fromisoformat(data['updated'])<datetime.timedelta(hours=24):return
        season=read(root/'schedule-data.js')['meta']['season']
        incoming={'year':season,'updated':now.isoformat(),'source':'https://api.collegebasketballdata.com','status':'collected'}
        for key,path,params in [('recruits','/recruiting/players',{'year':season}),('recruitingTeams','/recruiting/teams',{'year':season}),('draft','/draft/picks',{})]:
            response=requests.get('https://api.collegebasketballdata.com'+path,params=params,headers={'Authorization':'Bearer '+token},timeout=30)
            if not response.ok:raise RuntimeError('CBBD returned HTTP '+str(response.status_code)+'; cached data retained')
            rows=response.json()
            if not isinstance(rows,list) or any(not isinstance(row,dict) for row in rows):raise ValueError('Unexpected CBBD response')
            incoming[key]=rows
        data=incoming
    target.write_text('window.CBB_SUPPLEMENTS='+json.dumps(data,separators=(',',':'))+';',encoding='utf-8')
if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
