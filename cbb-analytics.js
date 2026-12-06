/* Descriptive views from collected rows only. Missing ranks stay missing. */
(() => {
  'use strict';
  const U=window.CBBUI,D=window.CBB_DATA||{},teams=D.teams||[],byName=new Map(teams.map(t=>[t.name,t]));
  const mean=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10:null;
  const completed=g=>/^[WL]\s+\d+\s*[–—-]\s*\d+/.test(g[6]);
  function strength(rows,source='kp'){
    return [...new Set(rows.map(g=>g[0]))].map(name=>{const games=rows.filter(g=>g[0]===name),ranks=games.map(g=>source==='kp'?g[5]:window.CBBRanks?.rank(g[2],source)).filter(Number.isFinite);return {team:byName.get(name),games:games.length,coverage:ranks.length,avg:mean(ranks),top25:ranks.filter(n=>n<=25).length,away:games.filter(g=>g[3]==='Away').length};}).filter(x=>x.team).sort((a,b)=>(a.avg??Infinity)-(b.avg??Infinity));
  }
  function conferences(rows){return [...new Set(teams.map(t=>t.conf))].sort().map(conf=>{const members=teams.filter(t=>t.conf===conf),games=rows.filter(g=>members.some(t=>t.name===g[0])),non=games.filter(g=>g[9]?.startsWith('Nonconference')&&completed(g));return [conf,members.length,games.length,non.filter(g=>g[6].startsWith('W')).length,non.filter(g=>g[6].startsWith('L')).length,mean(games.map(g=>g[5]).filter(Number.isFinite)),games.filter(g=>Number.isFinite(g[5])).length+'/'+games.length];}).filter(r=>r[2]>0);}
  window.CBBAnalytics={strength,conferences,completed};
  if(!document.body.classList.contains('schedule-workspace'))return;
  const tablist=document.querySelector('[role=tablist]');
  for(const [id,title] of [['strength','Schedule strength'],['venues','Venue analysis'],['conferences','Conference analysis']]){
    const button=U.el('button',title);button.id='tab-'+id;button.setAttribute('role','tab');button.setAttribute('aria-selected','false');button.setAttribute('aria-controls','panel-'+id);button.tabIndex=-1;tablist.append(button);
    const panel=U.el('section');panel.id='panel-'+id;panel.dataset.workspacePanel='';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);panel.tabIndex=0;panel.hidden=true;panel.append(U.el('h2',title));
    const note=U.el('p',id==='strength'?'Lower average opponent rank means a harder listed schedule. Ranked opponents only; missing ranks are excluded. This is not adjusted SOS. Repeat opponents count per matchup.':id==='venues'?'Counts are team-game entries, not unique events. True road games remain Away; Neutral includes home-like locations.':'Conference totals use the selected schedule. Nonconference W–L uses completed games explicitly classified nonconference; inferred conference entries are not treated as nonconference.','note');panel.append(note);
    if(id==='strength'){const tools=U.el('div',null,'analytics-tools');const label=U.el('label','Ranking source '),select=U.el('select');select.id='strength-source';for(const [key,name] of window.CBBRanks.src.filter(([k])=>['kp','bt','bpi','em','massey'].includes(k)))select.add(new Option(name,key));label.append(select);tools.append(label);panel.append(tools);select.onchange=draw;}
    const scroll=U.el('div',null,'scroll');scroll.id='analytics-'+id;scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label',title+' table');panel.append(scroll);document.querySelector('main').append(panel);
  }
  function draw(){
    const rows=shown,source=document.getElementById('strength-source').value;
    document.getElementById('analytics-strength').replaceChildren(U.table(['Team','Games','Rank coverage','Avg opponent rank ↑','Top 25 (known)','Away'],strength(rows,source).map(x=>[U.teamLink(x.team),x.games,x.coverage+'/'+x.games,x.avg,x.top25,x.away])));
    document.getElementById('analytics-venues').replaceChildren(U.table(['Team','Home','Away','Neutral','Other / unknown','Total'],[...new Set(rows.map(g=>g[0]))].sort().map(name=>{const g=rows.filter(x=>x[0]===name);return [U.teamLink(byName.get(name)),...['Home','Away','Neutral'].map(v=>g.filter(x=>x[3]===v).length),g.filter(x=>!['Home','Away','Neutral'].includes(x[3])).length,g.length];})));
    document.getElementById('analytics-conferences').replaceChildren(U.table(['Conference','Schools','Team-games','Nonconf wins','Nonconf losses','Avg opponent KP','Rank coverage'],conferences(rows)));
  }
  new MutationObserver(draw).observe(document.getElementById('teamrows'),{childList:true});draw();
  U.setContext([['overview','Overview'],['national','National schedules'],['compare','Compare teams'],['ledger','Game ledger'],['strength','Schedule strength'],['venues','Venue analysis'],['conferences','Conference analysis'],['methodology','Data & methodology']]);
})();
