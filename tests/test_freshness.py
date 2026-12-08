import datetime as dt
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'automation'))
from freshness import record, match_ranks
from refresh_window import should_run
import cloud_sources as sources

class Freshness(unittest.TestCase):
    def test_failure_does_not_advance_publication_or_success(self):
        data={}
        record(data,'net',asof='2026-12-07',now='2026-12-08T14:00:00Z')
        record(data,'net',error='unavailable',now='2026-12-08T20:00:00Z')
        item=data['sources']['net']
        self.assertEqual(item['dataAsOf'],'2026-12-07')
        self.assertEqual(item['lastSuccess'],'2026-12-08T14:00:00Z')
        self.assertEqual(item['lastChecked'],'2026-12-08T20:00:00Z')

    def test_net_source_date_and_invalid_season(self):
        page='<p>Through Games Dec. 07 2026</p><table><tr><th>Rank</th><th>School</th></tr>'+''.join(f'<tr><td>{i}</td><td>School {i}</td></tr>' for i in range(1,102))+'</table>'
        sources.YEAR=2027
        self.assertEqual(len(sources.parse_net(page)),101)
        self.assertEqual(sources.SOURCE_DATES['net'],'2026-12-07')
        with self.assertRaises(ValueError):sources.parse_net(page.replace('2026','2025'))
        with self.assertRaises(ValueError):sources.parse_net(page.replace('<td>101</td>','<td>103</td>'))

    def test_matching_rejects_unknown_and_colliding_names(self):
        teams=[{'id':str(i),'name':f'School {i}'} for i in range(20)]
        rows={t['name']:(i+1,None) for i,t in enumerate(teams[:-1])}
        matched,missing=match_ranks(rows,teams,sources.norm,True)
        self.assertEqual(len(matched),19);self.assertEqual(missing,['School 19'])
        with self.assertRaises(ValueError):match_ranks(rows,teams,sources.norm)
        rows['Unknown']=(20,None)
        with self.assertRaises(ValueError):match_ranks(rows,teams,sources.norm,True)

    def test_schedule_tracks_eastern_dst(self):
        for month,expected in [(1,{6,14,20}),(7,{5,13,19})]:
            for hour in [5,6,13,14,19,20]:
                now=dt.datetime(2026,month,8,hour,40,tzinfo=dt.timezone.utc)
                self.assertEqual(should_run(f'0 {hour} * * *',now),hour in expected)
        # A delayed winter 9am run is still the 9am slot.
        self.assertTrue(should_run('0 14 * * *',dt.datetime(2026,12,8,16,tzinfo=dt.timezone.utc)))

if __name__=='__main__':unittest.main()
