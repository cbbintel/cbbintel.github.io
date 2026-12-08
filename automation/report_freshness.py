"""Write source warnings to the Actions summary without changing source dates."""
import datetime as dt
import os
from pathlib import Path
from sync_rankings_legacy import read_js
root=Path(__file__).resolve().parents[1]
data=read_js(root/'ranking-data.js','CBB_RANKINGS')
now=dt.datetime.now(dt.timezone.utc)
lines=['## Ranking source freshness','','| Source | Data as of / snapshot | Last checked | Status |','|---|---|---|---|']
for key,label in [('kp','KenPom'),('bt','Torvik'),('bpi','BPI'),('em','EvanMiya'),('massey','Massey Power'),('massey_rat','Massey Rating'),('net','NET'),('ap','AP'),('coaches','Coaches')]:
    item=data.get('sources',{}).get(key,{})
    stamp=item.get('dataAsOf') or data.get('dates',{}).get(key)
    status='Manual snapshot' if key.startswith('massey') else item.get('status','Not checked')
    if stamp:
        date=dt.datetime.fromisoformat(stamp.replace('Z','+00:00'))
        if date.tzinfo is None:date=date.replace(tzinfo=dt.timezone.utc)
        if (now-date).total_seconds()>(192 if key in ('ap','coaches') else 48)*3600:status='STALE; '+status
    elif status=='ok':status='Publication date unverified'
    lines.append(f'| {label} | {stamp or "Unknown"} | {item.get("lastChecked","Manual / unknown")} | {status} |')
print('\n'.join(lines))
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf-8') as file:file.write('\n'.join(lines)+'\n')
