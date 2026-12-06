"""Classify against the season's validated Division I roster; never guess ranks."""
def classify(oid, name, byid, complete):
    if oid in byid:
        return 'Ranked D-I' if byid[oid].get('rank') is not None else 'Missing D-I rank'
    if not oid or oid=='0' or name.strip().lower() in ('tbd','tba','to be determined','unknown'):
        return 'TBD / unresolved'
    return 'Outside D-I roster' if complete else 'Unverified opponent'
