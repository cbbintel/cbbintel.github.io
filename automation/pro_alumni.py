"""Current NBA roster affiliations, explicit college IDs and season salaries."""
import concurrent.futures
import datetime
import json
from pathlib import Path
import requests

BASE='https://site.api.espn.com/apis/site/v2/sports/basketball/nba'
def get(url):
    response=requests.get(url,timeout=30);response.raise_for_status();return response.json()
def collect(root):
    listing=get(BASE+'/teams?limit=100')['sports'][0]['leagues'][0]['teams']
    if len(listing)!=30:raise ValueError('NBA team coverage incomplete; retained existing alumni data')
    def roster(item):
        team=item['team'];data=get(BASE+'/teams/'+team['id']+'/roster')
        if not data.get('athletes'):raise ValueError('Roster unavailable')
        return team,data
    players=[];seasons=set()
    for team,data in concurrent.futures.ThreadPoolExecutor(max_workers=4).map(roster,listing):
        season=data['season']['year'];seasons.add(season)
        for p in data['athletes']:
            college=p.get('college',{}).get('id')
            if not college:continue
            contract=next((c for c in p.get('contracts',[]) if c.get('season',{}).get('year')==season),{})
            salary=contract.get('salary')
            if not isinstance(salary,(int,float)) or salary<0:salary=None
            players.append({'id':p['id'],'name':p['displayName'],'collegeId':str(college),'team':team['displayName'],'teamId':team['id'],'league':'NBA','experience':p.get('experience',{}).get('years'),'salary':salary,'salarySeason':season,'status':p.get('status',{}).get('name'),'source':BASE+'/teams/'+team['id']+'/roster'})
    if len(seasons)!=1:raise ValueError('Roster seasons disagree')
    payload={'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'season':seasons.pop(),'teamsCovered':30,'players':players,'note':'ESPN roster affiliation and listed college; transfers are not attributed to every prior school. Season salary is not career earnings or team payroll. Missing contracts remain unavailable.'}
    (root/'pro-alumni.js').write_text('window.CBB_PRO_ALUMNI='+json.dumps(payload,separators=(',',':'))+';',encoding='utf-8')
if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
