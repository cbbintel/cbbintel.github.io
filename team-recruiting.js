(() => {
  const U=CBBUI,id=new URLSearchParams(location.search).get('id'),team=CBB_DATA.teams.find(t=>String(t.id)===id),data=window.CBB_SUPPLEMENTS;if(!team||!data)return;
  const normalize=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''),names=new Set([team.name,team.kenpomName].filter(Boolean).map(normalize)),matches=s=>names.has(normalize(s));
  const section=U.el('details');section.append(U.el('summary','Incoming recruits & NBA draft history'));document.getElementById('overview').append(section);
  if(!data.updated){section.append(U.el('p','Recruiting and draft coverage is awaiting the first successful CBBD collection.'));return;}
  section.append(U.el('h3',data.year+' recruiting class'),U.el('p','CBBD composite recruiting ratings · Collected '+data.updated+'. Commitments can change; unmatched school names are excluded.','note'));
  const ranking=data.recruitingTeams.find(r=>matches(r.team));if(ranking)section.append(U.el('p','Class ranking: '+(ranking.ranking??'—')+' · Rating: '+(ranking.rating??'—')));
  section.append(U.table(['Player','Position','Stars','Composite rating','National rank'],data.recruits.filter(r=>matches(r.committedTo?.name)).map(r=>[r.name,r.position,r.stars,r.rating,r.ranking]),{key:'team-recruits'}));
  section.append(U.el('h3','NBA draft selections'),U.el('p','Historical draft destination, not current team. Years without verified school attribution may be absent.','note'),U.table(['Player','Draft year','Draft team','Round','Overall pick'],data.draft.filter(p=>matches(p.sourceTeamLocation)||matches(p.sourceTeamName)).map(p=>[p.name,p.year,p.draftTeam,p.round,p.overall]),{key:'team-draft',column:1,descending:true}));
})();
