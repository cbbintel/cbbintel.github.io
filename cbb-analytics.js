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
  function conferenceMatchups(rows){
    const seen=new Set(),pairs=new Map();
    for(const g of rows){if(!completed(g))continue;const a=byName.get(g[0]),b=byName.get(g[2]);if(!a||!b||a.conf===b.conf)continue;
      const event=g[1]+'|'+[g[0],g[2]].sort().join('|');if(seen.has(event))continue;seen.add(event);
      const order=[a.conf,b.conf].sort(),key=order.join('|');if(!pairs.has(key))pairs.set(key,{a:order[0],b:order[1],wins:0,losses:0,games:[]});
      const p=pairs.get(key),win=(g[6].startsWith('W'))===(a.conf===p.a);p[win?'wins':'losses']++;p.games.push(g);
    }
    return [...pairs.values()].sort((a,b)=>a.a.localeCompare(b.a)||a.b.localeCompare(b.b));
  }
  window.CBBAnalytics={strength,conferences,completed,conferenceMatchups};
  if(!document.body.classList.contains('schedule-workspace'))return;
  const tablist=document.querySelector('[role=tablist]');
  for(const [id,title] of [['strength','Schedule strength'],['venues','Venue analysis'],['conferences','Conference analysis']]){
    const button=U.el('button',title);button.id='tab-'+id;button.setAttribute('role','tab');button.setAttribute('aria-selected','false');button.setAttribute('aria-controls','panel-'+id);button.tabIndex=-1;tablist.append(button);
    const panel=U.el('section');panel.id='panel-'+id;panel.dataset.workspacePanel='';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);panel.tabIndex=0;panel.hidden=true;panel.append(U.el('h2',title));
    const note=U.el('p',id==='strength'?'Lower average opponent rank means a harder listed schedule. Ranked opponents only; missing ranks are excluded. This is not adjusted SOS. Repeat opponents count per matchup.':id==='venues'?'Counts are team-game entries, not unique events. True road games remain Away; Neutral includes home-like locations.':'Conference totals use the selected schedule. Nonconference W–L uses completed games explicitly classified nonconference; inferred conference entries are not treated as nonconference.','note');panel.append(note);
    if(id==='strength'){const tools=U.el('div',null,'analytics-tools');const label=U.el('label','Minimum rank coverage '),select=U.el('select');select.id='strength-coverage';for(const [value,name] of [['0','Any coverage'],['0.5','At least 50%'],['0.9','At least 90%'],['1','Complete']])select.add(new Option(name,value));label.append(select);tools.append(label);panel.append(tools);select.onchange=draw;}
    const scroll=U.el('div',null,'scroll');scroll.id='analytics-'+id;scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label',title+' table');panel.append(scroll);document.querySelector('main').append(panel);
  }
  function tableControls(table,key){
    const caption=table.createCaption(),choices=U.el('details'),summary=U.el('summary','Columns'),exportButton=U.el('button','Export this summary');choices.append(summary);caption.append(choices,exportButton);caption.className='analytics-table-tools';
    const saved=CBBPreferences.read('cbb.columns.'+key),hidden=new Set(Array.isArray(saved)?saved:[]);
    const apply=()=>{for(const row of table.rows)if(row.cells.length>1)[...row.cells].forEach((c,i)=>c.hidden=i>0&&hidden.has(i));};
    [...table.tHead.rows[0].cells].forEach((h,i)=>{const l=U.el('label'),c=U.el('input');c.type='checkbox';c.checked=!hidden.has(i);c.disabled=i===0;l.append(c,document.createTextNode(h.textContent.replace(/[↑↓↕]/g,'')));choices.append(l);c.onchange=()=>{c.checked?hidden.delete(i):hidden.add(i);CBBPreferences.save('cbb.columns.'+key,[...hidden]);apply();};});apply();new MutationObserver(apply).observe(table.tBodies[0],{childList:true});
    exportButton.onclick=()=>{const rows=[...table.rows].map(r=>[...r.cells].map(c=>c.textContent.replace(/[↑↓↕]/g,'').trim()));const csv=rows.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=U.el('a');a.href=url;a.download=key+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  }
  function draw(){
    const rows=shown,source=document.getElementById('schedule-source').value;
    document.getElementById('analytics-strength').replaceChildren(U.table(['Team','Conference','Games','Rank coverage','Avg opponent rank','Top 25 (known)','Top 50 (known)','Away','Neutral'],strength(rows,source).filter(x=>x.coverage/x.games>=Number(document.getElementById('strength-coverage').value)).map(x=>{const own=rows.filter(g=>g[0]===x.team.name);return [U.teamLink(x.team),x.team.conf,x.games,x.coverage+'/'+x.games,x.avg,x.top25,own.filter(g=>Number.isFinite(scheduleRank(g))&&scheduleRank(g)<=50).length,x.away,own.filter(g=>g[3]==='Neutral').length];}),{key:'schedule-strength',column:4}));
    document.getElementById('analytics-venues').replaceChildren(U.table(['Team','Home','Away','Neutral','Other / unknown','Total'],[...new Set(rows.map(g=>g[0]))].sort().map(name=>{const g=rows.filter(x=>x[0]===name);return [U.teamLink(byName.get(name)),...['Home','Away','Neutral'].map(v=>g.filter(x=>x[3]===v).length),g.filter(x=>!['Home','Away','Neutral'].includes(x[3])).length,g.length];})));
    const conferenceHost=document.getElementById('analytics-conferences');conferenceHost.replaceChildren(U.table(['Conference','League members','Team-games','Nonconf wins','Nonconf losses','Avg opponent KP','Rank coverage'],conferences(rows)));
    conferenceHost.append(U.el('h3','Conference vs conference'),U.el('p','Completed games counted once per matchup. Records are from the first conference’s perspective. Unknown conference opponents are excluded.','note'),U.table(['Conference','Opponent conference','Wins','Losses','Win %','Games'],conferenceMatchups(rows).map(p=>{const b=U.el('button',String(p.games.length));b.onclick=()=>drill(p.games,p.a+' vs '+p.b);return [p.a,p.b,p.wins,p.losses,Math.round(p.wins/p.games.length*1000)/10,b];}),{key:'conference-matchups'}));
    for(const id of ['strength','venues','conferences'])document.querySelectorAll('#analytics-'+id+' table').forEach((t,i)=>tableControls(t,'schedule-'+id+'-'+i));
  }
  new MutationObserver(draw).observe(document.getElementById('teamrows'),{childList:true});draw();
  U.setContext([['overview','Overview'],['national','National schedules'],['compare','Compare teams'],['ledger','Game ledger'],['strength','Schedule strength'],['venues','Venue analysis'],['conferences','Conference analysis'],['methodology','Data & methodology']]);
})();
