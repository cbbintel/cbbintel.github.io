"""Source provenance. Retrieval time must never masquerade as publication time."""
import datetime as dt

def utcnow():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')

def record(ranks, key, *, asof=None, error=None, manual=False, now=None):
    now = now or utcnow()
    item = ranks.setdefault('sources', {}).setdefault(key, {})
    item.update(lastChecked=now, manual=manual)
    if error:
        item.update(status='error', error=str(error)[:240])
    else:
        item.update(status='ok', lastSuccess=now, error=None, dataAsOf=asof)
    return item

def match_ranks(incoming, teams, norm, allow_missing=False):
    indexed = {}
    for name, value in incoming.items():
        n = norm(name)
        if n in indexed:
            raise ValueError('Duplicate normalized source team: '+name)
        indexed[n] = value
    matched = {}; used = set(); missing = []
    for team in teams:
        names = {norm(team['name']), norm(team.get('kenpomName',team['name']))}
        found = names & indexed.keys()
        if len(found) > 1:
            raise ValueError('Ambiguous source team: '+team['name'])
        if not found:
            missing.append(team['name']); continue
        n = found.pop()
        if n in used: raise ValueError('Source identity used twice: '+n)
        used.add(n)
        value = indexed[n][0]
        if type(value) is not int or not 1 <= value <= len(incoming):
            raise ValueError('Invalid published rank')
        matched[str(team['id'])] = value
    unknown = sorted(indexed.keys()-used)
    if unknown: raise ValueError('Unmatched source schools: '+', '.join(unknown))
    if missing and not allow_missing: raise ValueError('Missing schools: '+', '.join(missing))
    if allow_missing and len(matched) < len(teams)*0.95:
        raise ValueError('NET coverage below 95%; missing: '+', '.join(missing))
    return matched, missing
