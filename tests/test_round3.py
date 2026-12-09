import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'automation'))
from rotations import parse
from pro_alumni import salary_rows

class Round3(unittest.TestCase):
 def test_actual_starting_roles_and_incomplete_games(self):
  athletes=[{'starter':i<5,'didNotPlay':False,'stats':['30','10']} for i in range(5)]+[{'starter':False,'didNotPlay':False,'stats':['50','20']}]
  data={'header':{'id':'1','season':{'year':2027},'competitions':[{'status':{'type':{'completed':True}},'competitors':[{'team':{'id':'150'},'score':'70'}]}]},'boxscore':{'players':[{'team':{'id':'150'},'statistics':[{'labels':['MIN','PTS'],'athletes':athletes}]}]}}
  r=parse(data,'1',2027)['teams']['150'];self.assertEqual(r,{'starterPoints':50,'benchPoints':20,'starterMinutes':150,'benchMinutes':50})
  athletes[0]['starter']=False;athletes[-1]['starter']=True;r=parse(data,'1',2027)['teams']['150'];self.assertEqual(r['starterPoints'],60);self.assertEqual(r['benchPoints'],10)
  self.assertIsNone(parse(data,'1',2026));athletes[0]['stats'][0]='—';self.assertIsNone(parse(data,'1',2027))
 def test_salary_season_and_ambiguous_names(self):
  rows=''.join('<tr><td data-stat="player">Player '+str(i)+'</td><td data-stat="team_id">BOS</td><td data-stat="y1">$1,000</td></tr>' for i in range(101))
  source='<table id="player-contracts"><thead><tr><th data-stat="y1">2026-27</th></tr></thead><tbody>'+rows+rows[:rows.index('</tr>')+5]+'</tbody></table>'
  result=salary_rows(source,2027);self.assertIsNone(result['player0']);self.assertEqual(result['player1']['salary'],1000)
  with self.assertRaises(ValueError):salary_rows(source,2028)
