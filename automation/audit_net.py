"""Read-only live verification of the official NCAA table and roster mapping."""
import json
from pathlib import Path
import cloud_sources as sources
from freshness import match_ranks
from sync_rankings_legacy import read_js
root=Path(__file__).resolve().parents[1]
data=read_js(root/'schedule-data.js','CBB_DATA')
sources.YEAR=data['meta']['season']
incoming=sources.net()
values,missing=match_ranks(incoming,data['teams'],sources.norm,True)
print(json.dumps({'source':'NCAA official NET','asOf':sources.SOURCE_DATES['net'],'published':len(incoming),'matched':len(values),'unranked':missing}))
