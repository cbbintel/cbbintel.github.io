"""Authenticated Torvik archive, using CBBData's documented parquet endpoint."""
import datetime as dt
import io
import os
import pandas as pd
import requests

def parse_archive(frame, season, today=None):
    today = today or dt.datetime.now(dt.timezone.utc).date()
    rank_column = next((k for k in ('barthag_rk','rank','t_rank') if k in frame.columns),None)
    if not {'team','date','year'} <= set(frame.columns) or not rank_column or frame.empty:
        raise ValueError('CBBData archive schema missing team, date, year or rank')
    if not (pd.to_numeric(frame['year'],errors='coerce') == season).all():
        raise ValueError('CBBData season mismatch')
    dates = pd.to_datetime(frame['date'],utc=True,errors='coerce')
    if dates.isna().any(): raise ValueError('Invalid CBBData archive dates')
    latest = dates.max().date()
    if latest > today or latest < today-dt.timedelta(days=3):
        raise ValueError('CBBData latest snapshot is outside the current three-day window')
    rows = frame.loc[dates.dt.date == latest]
    result = {}; ranks = set()
    for _, row in rows.iterrows():
        name = row['team']; rank = row[rank_column]
        if not isinstance(name,str) or not name.strip() or name in result:
            raise ValueError('Missing or duplicate CBBData team')
        if isinstance(rank,bool) or not isinstance(rank,(int,float)) or not float(rank).is_integer() or not 1<=rank<=len(rows):
            raise ValueError('Invalid CBBData Torvik rank')
        if int(rank) in ranks: raise ValueError('Duplicate CBBData Torvik rank')
        ranks.add(int(rank)); result[name]=(int(rank),row.get('conf'))
    return result,latest.isoformat()

def fetch(season):
    token=os.environ.get('CBD_API_KEY','').strip()
    if not token: raise ValueError('CBBData key is not configured')
    try:
        response=requests.get('https://www.cbbdata.com/api/torvik/ratings/archive',
            params={'year':season,'key':token},timeout=45,allow_redirects=False)
    except requests.RequestException:
        raise ValueError('CBBData request failed') from None
    # Do not include request URLs in errors: this API authenticates in the query.
    if response.status_code!=200:
        # Classify the reply without logging response text, URLs, or credentials.
        content_type=response.headers.get('Content-Type','').lower()
        body=response.text[:20000].lower()
        if 'cf-mitigated' in response.headers or 'just a moment' in body or 'cloudflare' in body:
            detail='website protection response'
        elif 'json' in content_type:
            detail='API JSON refusal'
            for phrase in ('invalid api key','api key is invalid','expired','unauthorized','not authorized','subscription','rate limit','access denied','invalid key','missing api key','not found'):
                if phrase in body:
                    detail += ': '+phrase
        elif 'html' in content_type:
            detail='HTML refusal rather than API data'
        else:
            detail='unclassified refusal'
        raise ValueError('CBBData returned HTTP '+str(response.status_code)+' ('+detail+')')
    try: frame=pd.read_parquet(io.BytesIO(response.content))
    except Exception: raise ValueError('CBBData did not return a readable ratings archive') from None
    return parse_archive(frame,season)

if __name__=='__main__':
    from pathlib import Path
    from ranking_history import read
    from freshness import match_ranks
    from cloud_sources import norm
    schedule=read(Path(__file__).resolve().parents[1]/'schedule-data.js')
    values,asof=fetch(schedule['meta']['season'])
    matched,_=match_ranks(values,schedule['teams'],norm)
    print('Torvik via CBBData: '+str(len(matched))+' teams, as of '+asof)

