import sys, unittest
from pathlib import Path
from unittest.mock import patch, Mock
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'automation'))
from cbbd_rankings import parse, collect

class CBBDTests(unittest.TestCase):
    def test_srs_ties_and_published_adjusted_rank(self):
        rows=[{'season':2027,'team':n,'rating':v} for n,v in [('A',4),('B',4),('C',2)]]
        self.assertEqual([v[0] for v in parse(rows,2027,'cbbd_srs').values()],[1,1,3])
        self.assertEqual(parse([{'season':2027,'team':'A','netRating':4,'rankings':{'net':1}}],2027,'cbbd_adj')['A'][0],1)
        with self.assertRaises(ValueError): parse(rows,2026,'cbbd_srs')
        with self.assertRaises(ValueError): parse(rows+rows,2027,'cbbd_srs')

    @patch('cbbd_rankings.requests.get')
    @patch.dict('os.environ',{'CBBD_API_KEY':'test-placeholder'})
    def test_failed_import_retains_snapshot(self,get):
        get.return_value=Mock(ok=False,status_code=503)
        ranks={'teams':{'1':{'cbbd_adj':7}},'dates':{'cbbd_adj':'2026-12-01'}}
        collect(ranks,{'meta':{'season':2027},'teams':[{'id':'1','name':'A'}]})
        self.assertEqual(ranks['teams']['1']['cbbd_adj'],7)
        self.assertEqual(ranks['dates']['cbbd_adj'],'2026-12-01')
        self.assertEqual(ranks['sources']['cbbd_adj']['status'],'error')

    @patch('cbbd_rankings.requests.get')
    @patch.dict('os.environ',{'CBBD_API_KEY':'test-placeholder'})
    def test_matching_failure_cannot_replace_data(self,get):
        get.return_value=Mock(ok=True,json=lambda:[{'season':2027,'team':'Unknown','netRating':4,'rating':4,'rankings':{'net':1}}])
        ranks={'teams':{'1':{'cbbd_adj':7}}}
        collect(ranks,{'meta':{'season':2027},'teams':[{'id':'1','name':'A'}]})
        self.assertEqual(ranks['teams']['1']['cbbd_adj'],7)
        self.assertEqual(ranks['sources']['cbbd_adj']['status'],'error')
