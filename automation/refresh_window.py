"""Match the scheduled UTC slot to 01:00, 09:00 and 15:00 Eastern, including DST."""
import datetime as dt
import sys
from zoneinfo import ZoneInfo

def should_run(cron, now=None):
    now=now or dt.datetime.now(dt.timezone.utc)
    hours=[int(x) for x in cron.split()[1].split(',')]
    # Use the intended slot, not the runner's possibly delayed start hour.
    slots=[now.replace(hour=h,minute=0,second=0,microsecond=0)-dt.timedelta(days=d)
           for h in hours for d in (0,1)]
    slot=max(s for s in slots if s<=now)
    local=slot.astimezone(ZoneInfo('America/New_York'))
    return local.hour in (1,9,15) and not local.fold

if __name__=='__main__':
    print('true' if should_run(sys.argv[1]) else 'false')
