import datetime as dt
import sys, unittest
from pathlib import Path
import pandas as pd
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'automation'))
from cbbdata_torvik import parse_archive

class TorvikArchiveTests(unittest.TestCase):
    def rows(self):
        return pd.DataFrame([{'team':name,'year':2027,'date':date,'barthag_rk':rank}
            for date in ('2026-12-06','2026-12-07') for name,rank in [('Duke',1),('Houston',2)]])
    def test_latest_date_only(self):
        data,date=parse_archive(self.rows(),2027,dt.date(2026,12,8))
        self.assertEqual(date,'2026-12-07');self.assertEqual(len(data),2)
    def test_stale_wrong_season_duplicates_rejected(self):
        with self.assertRaises(ValueError):parse_archive(self.rows(),2027,dt.date(2026,12,15))
        with self.assertRaises(ValueError):parse_archive(self.rows(),2026,dt.date(2026,12,8))
        with self.assertRaises(ValueError):parse_archive(pd.concat([self.rows(),self.rows()]),2027,dt.date(2026,12,8))
