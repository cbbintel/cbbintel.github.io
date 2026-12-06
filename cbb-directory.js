(() => {
  'use strict';
  const U=window.CBBUI,D=window.CBB_DATA||{},teams=D.teams||[],mode=document.body.dataset.directory,host=document.getElementById('directory-results'),status=document.getElementById('directory-status'),q=document.getElementById('directory-search'),conf=document.getElementById('directory-conf');
  const storedFavorites=window.CBBPreferences.read('cbb.favorites');
  const favorites=new Set((Array.isArray(storedFavorites)?storedFavorites:[]).map(String));
  [...new Set(teams.map(t=>t.conf))].sort().forEach(c=>conf.add(new Option(c,c)));
  const match=t=>(!conf.value||t.conf===conf.value)&&t.name.toLowerCase().includes(q.value.toLowerCase());
  let page=0;const size=100,previous=document.getElementById('previous-page'),next=document.getElementById('next-page');
  function draw(){
    let headers,rows=[];
    if(mode==='teams'){
      headers=['School','Conference','Record','KenPom','Favorite'];rows=teams.filter(t=>match(t)&&(!document.getElementById('favorites-only').checked||favorites.has(String(t.id)))).sort((a,b)=>a.name.localeCompare(b.name)).map(t=>{const b=U.el('button',favorites.has(String(t.id))?'★ Saved':'☆ Save','favorite-button');b.setAttribute('aria-label','Favorite '+t.name);b.setAttribute('aria-pressed',String(favorites.has(String(t.id))));b.onclick=()=>{const id=String(t.id);if(favorites.has(id))favorites.delete(id);else favorites.add(id);window.CBBPreferences.save('cbb.favorites',[...favorites]);draw();};return [U.teamLink(t),t.conf,t.record,t.rank,b];});
    }else if(mode==='players'){
      headers=['Player','School','Position','Class','PPG','Games'];rows=U.playerRows().filter(p=>(!conf.value||p.team.conf===conf.value)&&(p.name+' '+p.team.name).toLowerCase().includes(q.value.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>{const a=U.el('a',p.name);a.href='player.html?id='+encodeURIComponent(p.id)+'&team='+encodeURIComponent(p.team.id);return [a,U.teamLink(p.team),p.position,p.className,Number.isFinite(p.stats?.avgPoints)?p.stats.avgPoints.toFixed(1):null,p.stats?.gamesPlayed];});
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
    page=Math.min(page,Math.max(0,Math.ceil(rows.length/size)-1));const from=page*size;host.replaceChildren(U.table(headers,rows.slice(from,from+size)));status.textContent=rows.length+' matches · '+(rows.length?from+1:0)+'–'+Math.min(rows.length,from+size)+' shown · Snapshot '+(D.meta?.updated||'unavailable');previous.disabled=page===0;next.disabled=from+size>=rows.length;
    if(mode==='conferences'){
      const pairs=CBBAnalytics.conferenceMatchups(D.data||[]).filter(p=>(!conf.value||p.a===conf.value||p.b===conf.value)&&(p.a+' '+p.b).toLowerCase().includes(q.value.toLowerCase()));
      host.append(U.el('h2','Conference vs conference'),U.el('p','Completed games counted once. W/L is from the first conference’s perspective. Unknown conference opponents are excluded.','note'),U.table(['Conference','Opponent conference','Wins','Losses','Win %','Games'],pairs.map(p=>{const a=U.el('a',String(p.games.length));a.href='schedules.html?schedule-conference='+encodeURIComponent(p.a)+'&ledgerOppConf='+encodeURIComponent(p.b)+'&schedule-period=played#ledger';return [p.a,p.b,p.wins,p.losses,Math.round(p.wins/p.games.length*1000)/10,a];}),{key:'directory-conference-matchups'}));
    }
  }
  [q,conf,document.getElementById('favorites-only'),document.getElementById('score-date')].filter(Boolean).forEach(e=>e.addEventListener(e.tagName==='INPUT'?'input':'change',()=>{page=0;draw();}));previous.onclick=()=>{page--;draw();};next.onclick=()=>{page++;draw();};
  if(mode==='players'){status.textContent='Loading collected player directory…';U.loadPlayers().then(draw).catch(e=>status.textContent=e.message);}else draw();
})();
