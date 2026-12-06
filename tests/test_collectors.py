import importlib.util
import datetime
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'automation'))
from ranking_history import collect,read
import cbbd_supplements

class Collectors(unittest.TestCase):
    def test_history_enrichment_bypasses_fresh_daily_cache_and_is_weekly(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);target=root/'cbbd-data.js'
            now=datetime.datetime.now(datetime.timezone.utc).isoformat()
            old={'year':2027,'updated':now,'recruits':[{'name':'Incoming'}],'recruitingTeams':[],'draft':[]}
            target.write_text('window.DATA='+json.dumps(old)+';')
            (root/'schedule-data.js').write_text('window.DATA='+json.dumps({'meta':{'season':2027}})+';')
            with patch.dict('os.environ',{'CBBD_API_KEY':'test-only'}),patch.object(cbbd_supplements.requests,'get') as get:
                get.return_value.ok=True
                get.return_value.json.return_value=[{'name':'Roster','year':2026,'ranking':7,'stars':5,'committedTo':{'name':'Duke'}},{'name':'Future','year':2027},{'name':'Old','year':2001}]
                cbbd_supplements.collect(root)
                self.assertEqual(get.call_count,1)
                self.assertEqual(get.call_args.kwargs['params'],{})
                data=read(target);self.assertEqual([r['name'] for r in data['rosterRecruits']],['Roster'])
                self.assertEqual(data['recruits'],old['recruits'])
                cbbd_supplements.collect(root);self.assertEqual(get.call_count,1)
                data['rosterRecruitsUpdated']='2020-01-01T00:00:00+00:00';target.write_text('window.DATA='+json.dumps(data)+';')
                get.return_value.ok=False;get.return_value.status_code=429
                cbbd_supplements.collect(root);self.assertEqual(read(target)['rosterRecruits'],data['rosterRecruits'])
    def test_history_keeps_real_points_and_default_composite(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            def write(name,data): (root/name).write_text('window.DATA='+json.dumps(data)+';',encoding='utf-8')
            schedule={'meta':{'season':2027,'updated':'2026-12-01T10:00:00Z'},'teams':[{'id':'1','rank':1},{'id':'2','rank':2}]}
            write('schedule-data.js',schedule);write('ranking-data.js',{'teams':{'1':{'bt':2},'2':{'bt':1}},'dates':{'bt':'2026-11-30'}})
            collect(root);collect(root)
            snapshots=read(root/'ranking-history.js')['seasons']['2027']
            self.assertEqual(len(snapshots),1);self.assertEqual(snapshots[0]['teams']['1']['composite'],1);self.assertEqual(snapshots[0]['teams']['2']['composite'],1)
            self.assertEqual(snapshots[0]['sourceDates']['bt'],'2026-11-30');self.assertIsNone(snapshots[0]['sourceDates']['kp'])
            schedule['meta']['updated']='2026-12-02T10:00:00Z';schedule['teams'][0]['rank']=3;write('schedule-data.js',schedule);collect(root)
            self.assertEqual(len(read(root/'ranking-history.js')['seasons']['2027']),2)
    def test_optional_secret_does_not_make_requests_or_erase_cache(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);target=root/'cbbd-data.js';old={'updated':'2026-12-01T00:00:00+00:00','recruits':[{'name':'Fixture'}]};target.write_text('window.CBB_SUPPLEMENTS='+json.dumps(old)+';')
            with patch.dict('os.environ',{},clear=True),patch.object(cbbd_supplements.requests,'get') as get:
                cbbd_supplements.collect(root);get.assert_not_called()
            self.assertEqual(read(target),old)

if __name__=='__main__':unittest.main()
