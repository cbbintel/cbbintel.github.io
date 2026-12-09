import unittest
from automation.roster_careers import parse
class CareerTests(unittest.TestCase):
 def payload(self,rows):return {'filters':[{'name':'league','value':'mens-college-basketball'}],'categories':[{'name':'averages','names':['gamesPlayed'],'statistics':[{'season':{'year':y},'teamId':t,'stats':[str(g)]} for y,t,g in rows]}]}
 def test_transfers_and_duplicate_rows(self):
  d=parse(self.payload([(2024,'1',30),(2025,'2',31),(2025,'2',31),(2027,'3',9)]),2027)
  self.assertEqual(d['games'],70);self.assertEqual(len(d['seasons']),3)
 def test_missing_and_conflicting_data(self):
  for rows in [[],[(2028,'1',3)],[(2027,'1',-1)],[(2027,'1',30),(2027,'1',31)]]:
   with self.assertRaises(ValueError):parse(self.payload(rows),2027)
