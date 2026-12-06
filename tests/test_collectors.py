import importlib.util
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
