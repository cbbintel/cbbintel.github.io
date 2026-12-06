(() => {
  'use strict';
  const U=window.CBBUI,D=window.CBB_DATA||{},teams=D.teams||[],mode=document.body.dataset.directory,host=document.getElementById('directory-results'),status=document.getElementById('directory-status'),q=document.getElementById('directory-search'),conf=document.getElementById('directory-conf');
  const storedFavorites=window.CBBPreferences.read('cbb.favorites');
  const favorites=new Set((Array.isArray(storedFavorites)?storedFavorites:[]).map(String));
  [...new Set(teams.map(t=>t.conf))].sort().forEach(c=>conf.add(new Option(c,c)));
  const match=t=>(!conf.value||t.conf===conf.value)&&t.name.toLowerCase().includes(q.value.toLowerCase());
  let page=0,currentTable;const size=100,previous=document.getElementById('previous-page'),next=document.getElementById('next-page');
  function draw(){
    let headers,rows=[];
    if(mode==='teams'){
      headers=['School','Conference','Record','KenPom','Favorite'];rows=teams.filter(t=>match(t)&&(!document.getElementById('favorites-only').checked||favorites.has(String(t.id)))).sort((a,b)=>a.name.localeCompare(b.name)).map(t=>{const b=U.el('button',favorites.has(String(t.id))?'★ Saved':'☆ Save','favorite-button');b.setAttribute('aria-label','Favorite '+t.name);b.setAttribute('aria-pressed',String(favorites.has(String(t.id))));b.onclick=()=>{const id=String(t.id);if(favorites.has(id))favorites.delete(id);else favorites.add(id);window.CBBPreferences.save('cbb.favorites',[...favorites]);draw();};return [U.teamLink(t),t.conf,t.record,t.rank,b];});
    }else if(mode==='players'){
      const players=U.playerRows(),recruiting=window.CBBRecruiting?.match(players)||new Map(),position=document.getElementById('player-position'),classFilter=document.getElementById('player-class');
      if(position.options.length===1){for(const value of [...new Set(players.map(p=>p.position||'Unknown'))].sort())position.add(new Option(({G:'Guard',F:'Forward',C:'Center',PG:'Point guard',SG:'Shooting guard',SF:'Small forward',PF:'Power forward'}[value]||value)+' ('+value+')',value));}
      if(classFilter.options.length===1){for(const value of [...new Set(players.map(p=>p.className||'Unknown'))].sort())classFilter.add(new Option(value,value));}
      document.getElementById('recruiting-coverage').textContent='Verified HS recruiting matches: '+recruiting.size+'/'+players.length+' roster entries. '+(window.CBB_SUPPLEMENTS?.rosterRecruitsUpdated?'Collected '+CBB_SUPPLEMENTS.rosterRecruitsUpdated:'Historical collection pending.');
      headers=['Player','HS rank','Stars','School','Position','Class','PPG','MPG','Total minutes','Starts','Games played','Rebounds','Assists','Blocks','Turnovers','3PM','3P%'];
      rows=players.filter(p=>(!conf.value||p.team.conf===conf.value)&&(!position.value||(p.position||'Unknown')===position.value)&&(!classFilter.value||(p.className||'Unknown')===classFilter.value)&&(p.name+' '+p.team.name).toLowerCase().includes(q.value.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>{
        const a=U.el('a',p.name);a.href='player.html?id='+encodeURIComponent(p.id)+'&team='+encodeURIComponent(p.team.id);
        const name=U.el('span'),r=recruiting.get(p.id);name.dataset.sortValue=p.name;name.append(a);
        if(r){const badge=U.el('span','HS '+(r.rank?'#'+r.rank:'—')+' · '+(r.stars?r.stars+'★':'—'),'player-recruit-badge');badge.title='CBBD composite · '+r.year+' class · matched by unique full name and original school';name.append(badge);}
        const stat=(key,average=false)=>Number.isFinite(p.stats?.[key])?(average?Number(p.stats[key].toFixed(1)):p.stats[key]):null;
        return [name,r?.rank??null,r?.stars??null,U.teamLink(p.team),p.position,p.className,stat('avgPoints',true),stat('avgMinutes',true),stat('minutes'),stat('gamesStarted'),stat('gamesPlayed'),stat('totalRebounds'),stat('assists'),stat('blocks'),stat('turnovers'),stat('threePointFieldGoalsMade'),p.stats?.threePointFieldGoalsAttempted>0?stat('threePointFieldGoalPct',true):null];
      });
    }else if(mode==='scores'){
      headers=['Date','Team · score','Opponent · score','Venue','Game'];const seen=new Set();rows=(D.data||[]).filter(g=>{if(!window.CBBAnalytics.completed(g))return false;const key=g[1]+'|'+[g[0],g[2]].sort().join('|');if(seen.has(key))return false;seen.add(key);const a=teams.find(t=>t.name===g[0]),b=teams.find(t=>t.name===g[2]);return (!conf.value||a?.conf===conf.value||b?.conf===conf.value)&&(g[0]+' '+g[2]).toLowerCase().includes(q.value.toLowerCase())&&(!document.getElementById('score-date').value||g[1]===document.getElementById('score-date').value);}).sort((a,b)=>b[1].localeCompare(a[1])).map(g=>{
        const result=g[6].match(/^([WL])\s+(\d+)\s*[–—-]\s*(\d+)(.*)$/),query=q.value.trim().toLowerCase();
        // Keep a uniquely matched team on the left, regardless of stored perspective.
        const flip=query&&!g[0].toLowerCase().includes(query)&&g[2].toLowerCase().includes(query);
        function pill(name,score,won){
          const team=teams.find(t=>t.name===name),box=U.el('span',null,'score-team-pill '+(won?'score-team-winner':'score-team-loser'));
          box.append(U.el('strong',won?'W':'L'),team?U.teamLink(team):U.el('span',name),U.el('strong',score));
          box.setAttribute('aria-label',name+': '+(won?'Win':'Loss')+', '+score+' points');return box;
        }
        const ownWin=result[1]==='W',a=pill(g[0],result[2],ownWin),b=pill(g[2],result[3],!ownWin);
        const event=D.eventIds?.[JSON.stringify(g.slice(0,3))],game=U.el(/^\d+$/.test(event||'')?'a':'span','Final'+(result[4]||'')+(/^\d+$/.test(event||'')?' · Box score':''));
        if(game.tagName==='A')game.href='https://www.espn.com/mens-college-basketball/boxscore/_/gameId/'+event;
        const venue=flip?({Home:'Away',Away:'Home'}[g[3]]||g[3]):g[3];
        return [g[1],flip?b:a,flip?a:b,venue,game];
      });
    }else{
      headers=['Conference','Schools','Team-games','Nonconf wins','Nonconf losses','Avg opponent KP','Rank coverage'];rows=window.CBBAnalytics.conferences(D.data||[]).filter(r=>(!conf.value||r[0]===conf.value)&&r[0].toLowerCase().includes(q.value.toLowerCase()));
    }
    currentTable=U.table(headers,rows,{id:'directory-table',key:'directory-'+mode+'-v2',pageSize:size,pageIndex:page,onPageChange:state=>{
      page=state.page;const from=page*size;status.textContent=state.total+' matches · '+(state.total?from+1:0)+'–'+Math.min(state.total,from+size)+' shown · Snapshot '+(D.meta?.updated||'unavailable');previous.disabled=page===0;next.disabled=from+size>=state.total;
    }});host.replaceChildren(currentTable);
    if(mode==='conferences'){
      const pairs=CBBAnalytics.conferenceMatchups(D.data||[]).filter(p=>(!conf.value||p.a===conf.value||p.b===conf.value)&&(p.a+' '+p.b).toLowerCase().includes(q.value.toLowerCase())).map(p=>conf.value&&p.b===conf.value?{...p,a:p.b,b:p.a,wins:p.losses,losses:p.wins}:p);
      if(conf.value){const wins=pairs.reduce((n,p)=>n+p.wins,0),losses=pairs.reduce((n,p)=>n+p.losses,0);host.append(U.el('p',conf.value+' vs other conferences: '+wins+'–'+losses+' · '+(wins+losses?(100*wins/(wins+losses)).toFixed(1)+'%':'—')+' wins'+(q.value?' · matching search':''),'conference-summary'));}
      host.append(U.el('h2','Conference vs conference'),U.el('p','Completed games counted once. W/L is from the first conference’s perspective. Unknown conference opponents are excluded.','note'),U.table(['Conference','Opponent conference','Wins','Losses','Win %','Games'],pairs.map(p=>{const a=U.el('a',String(p.games.length));a.href='schedules.html?schedule-conference='+encodeURIComponent(p.a)+'&ledgerOppConf='+encodeURIComponent(p.b)+'&schedule-period=played#ledger';return [p.a,p.b,p.wins,p.losses,Math.round(p.wins/p.games.length*1000)/10,a];}),{key:'directory-conference-matchups'}));
    }
  }
  [q,conf,document.getElementById('favorites-only'),document.getElementById('score-date'),document.getElementById('player-position'),document.getElementById('player-class')].filter(Boolean).forEach(e=>e.addEventListener(e.tagName==='INPUT'?'input':'change',()=>{page=0;draw();}));previous.onclick=()=>currentTable.setPage(page-1);next.onclick=()=>currentTable.setPage(page+1);
  if(mode==='players'){status.textContent='Loading collected player directory…';U.loadPlayers().then(draw).catch(e=>status.textContent=e.message);}else draw();
})();
