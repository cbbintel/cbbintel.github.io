"""Current NBA roster affiliations, explicit college IDs and season salaries."""
import concurrent.futures
import datetime
import json
from pathlib import Path
import requests
import re, unicodedata
from lxml import html

BASE='https://site.api.espn.com/apis/site/v2/sports/basketball/nba'
def get(url):
    response=requests.get(url,timeout=30);response.raise_for_status();return response.json()
def name_key(name):
    return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().lower())

def salary_rows(source,season):
    doc=html.fromstring(source);tables=doc.xpath('//table[@id="player-contracts"]')
    if not tables:raise ValueError('Salary table missing')
    table=tables[0];label=str(season-1)+'-'+str(season)[-2:];columns=table.xpath('.//thead//th[normalize-space(text())="'+label+'"]/@data-stat')
    if len(columns)!=1:raise ValueError('Salary season not verified')
    out={}
    for row in table.xpath('.//tbody/tr'):
        cells={c.get('data-stat'):c for c in row.xpath('./td|./th')}
        if 'player' not in cells or columns[0] not in cells:continue
        name=cells['player'].text_content().strip();value=cells[columns[0]].text_content().strip()
        if not re.fullmatch(r'\$[\d,]+',value):continue
        key=name_key(name);entry={'salary':int(value.replace('$','').replace(',','')),'name':name,'team':cells.get('team_id').text_content().strip() if cells.get('team_id') is not None else ''}
        if key in out:out[key]=None
        else:out[key]=entry
    if len(out)<100:raise ValueError('Incomplete salary source')
    return out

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
            contracts=p.get('contracts',[])+([p['contract']] if isinstance(p.get('contract'),dict) else []);contract=next((c for c in contracts if c.get('season',{}).get('year')==season),{})
            salary=contract.get('salary')
            if not isinstance(salary,(int,float)) or salary<0:salary=None
            players.append({'id':p['id'],'name':p['displayName'],'collegeId':str(college),'team':team['displayName'],'teamId':team['id'],'league':'NBA','experience':p.get('experience',{}).get('years'),'salary':salary,'salarySeason':season,'salarySource':'ESPN' if salary is not None else None,'salarySourceUrl':BASE+'/teams/'+team['id']+'/roster' if salary is not None else None,'teamAbbreviation':team.get('abbreviation'),'status':p.get('status',{}).get('name'),'source':BASE+'/teams/'+team['id']+'/roster'})
    if len(seasons)!=1:raise ValueError('Roster seasons disagree')
    salary_url='https://www.basketball-reference.com/contracts/players.html';fallback_count=0
    try:
        response=requests.get(salary_url,timeout=30);response.raise_for_status();salaries=salary_rows(response.text,next(iter(seasons)))
        names={name_key(p['name']):sum(name_key(x['name'])==name_key(p['name']) for x in players) for p in players}
        aliases={'PHO':'PHX','BRK':'BKN','CHO':'CHA','NOH':'NO','NOP':'NO','NYK':'NY','SAS':'SA','GSW':'GS','UTA':'UTAH'}
        for p in players:
            candidate=salaries.get(name_key(p['name']))
            if p['salary'] is None and candidate and names[name_key(p['name'])]==1 and aliases.get(candidate['team'],candidate['team'])==p.get('teamAbbreviation'):
                p.update(salary=candidate['salary'],salarySource='Basketball Reference',salarySourceUrl=salary_url);fallback_count+=1
    except (requests.RequestException,ValueError) as error:print('Salary fallback unavailable; kept explicit ESPN contracts:',type(error).__name__)
    print('Salary fallback added',fallback_count,'verified player/team/season matches',flush=True)
    payload={'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'season':seasons.pop(),'teamsCovered':30,'players':players,'note':'ESPN roster affiliation and listed college; salaries from explicit season contracts or Basketball Reference matched by unique full name, current team and season; transfers are not attributed to every prior school. Season salary is not career earnings or team payroll. Missing contracts remain unavailable.'}
    (root/'pro-alumni.js').write_text('window.CBB_PRO_ALUMNI='+json.dumps(payload,separators=(',',':'))+';',encoding='utf-8')
if __name__=='__main__':collect(Path(__file__).resolve().parents[1])
