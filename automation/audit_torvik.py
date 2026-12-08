"""Read-only check of Torvik's documented CSV export from the hosted runner."""
import csv, io, json
from pathlib import Path
from cloud_sources import get, norm
from freshness import match_ranks
from ranking_history import read
root=Path(__file__).resolve().parents[1]
schedule=read(root/'schedule-data.js')
url=f"https://barttorvik.com/{schedule['meta']['season']}_team_results.csv"
response=get(url)
reader=csv.DictReader(io.StringIO(response.text))
rows=list(reader)
print(json.dumps({'url':url,'columns':reader.fieldnames,'rows':len(rows),'sample':rows[:2],'lastModified':response.headers.get('Last-Modified')}))
