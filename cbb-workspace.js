/* Shared accessible workspaces and table preferences; no source calculations. */
(() => {
  'use strict';
  const main=document.querySelector('main'), prefs=window.CBBPreferences;
  const page=location.pathname.split('/').pop()||'index.html';
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  function drawer(title,nodes,host=main){
    const button=el('button',title),dialog=el('dialog',null,'cbb-drawer'),head=el('div',null,'drawer-heading'),h=el('h2',title),close=el('button','Close');
    h.id='drawer-'+document.querySelectorAll('dialog').length;dialog.setAttribute('aria-labelledby',h.id);
    head.append(h,close);const content=el('div',null,'drawer-body');content.append(...nodes);dialog.append(head,content);document.body.append(dialog);host.append(button);
    button.dataset.methodology='';button.onclick=()=>dialog.showModal();close.onclick=()=>dialog.close();return button;
  }
  function workspace(items,before){
    const bar=el('div',null,'cbb-tabs');bar.setAttribute('role','tablist');bar.setAttribute('aria-label','Page workspace');before.before(bar);
    const activate=(id,focus=false)=>{
      items.forEach(([key,,nodes],i)=>{const on=id===key;nodes.forEach(n=>n.hidden=!on);const b=bar.children[i];b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;if(on&&focus)b.focus();});
      prefs.save('cbb.tab.'+page,id);document.dispatchEvent(new CustomEvent('cbb:tab',{detail:id}));
    };
    items.forEach(([id,label,nodes],i)=>{
      const b=el('button',label);b.id='workspace-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls',nodes.map((n,j)=>n.id||=id+'-'+j).join(' '));
      nodes.forEach(n=>{n.setAttribute('role','tabpanel');n.setAttribute('aria-labelledby',b.id);n.tabIndex=0;});
      b.onclick=()=>{history.replaceState(null,'','#'+id);activate(id);};
      b.onkeydown=e=>{const k={ArrowRight:(i+1)%items.length,ArrowLeft:(i+items.length-1)%items.length,Home:0,End:items.length-1}[e.key];if(k!==undefined){e.preventDefault();activate(items[k][0],true);}};bar.append(b);
    });
    const wanted=location.hash.slice(1)||prefs.read('cbb.tab.'+page);activate(items.some(x=>x[0]===wanted)?wanted:items[0][0]);
    window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(items.some(x=>x[0]===id))activate(id);});
    return items.map(([id,label])=>[id,label]);
  }
  let contexts=[];
  if(page==='team.html'){
    document.querySelector('header nav:not(.cbb-nav)')?.remove();
    const get=id=>document.getElementById(id);
    const ranking=el('section');ranking.id='team-rankings';ranking.append(el('h2','Computer rankings'));
    const t=window.CBB_DATA?.teams?.find(t=>String(t.id)===new URLSearchParams(location.search).get('id')||t.name===new URLSearchParams(location.search).get('name'));
    const grid=el('div',null,'grid');window.CBBRanks?.src.forEach(([k,label])=>{const card=el('div',label,'metric');card.append(el('strong',String(window.CBBRanks.val(t,k)??'—')));grid.append(card);});ranking.append(grid);main.append(ranking);
    contexts=workspace([['overview','Overview',[get('overview')]],['schedule','Schedule',[get('schedule')]],['roster','Roster',[get('roster')]],['stats','Statistics',[get('stats'),get('classMinutes')].filter(Boolean)],['rankings','Rankings',[ranking]],['school','School information',[get('school'),get('arena')].filter(Boolean)]],get('overview'));
    if(t){const a=el('a','Compare team','cbb-context-link');a.href='head-to-head.html?teams='+encodeURIComponent(t.id)+','+(String(t.id)==='150'?'153':'150');document.querySelector('body>header').append(a);}
    const back=el('a','← All teams','cbb-context-link');back.href='teams.html';document.querySelector('body>header').append(back);
    drawer('Data & methodology',[el('p','Schedule averages use collected regular-season games. Opponent-rank averages exclude missing ranks and count repeat opponents per matchup. Scoring is unadjusted for pace and opponent strength. Player roles are estimates from collected season statistics, not confirmed lineups. Provider dates and coverage remain alongside each view. Ranking sources and composite weights are documented on Rankings.')]);
    const cards=[...get('kpis').children];if(cards.length>6){const more=el('details');more.append(el('summary','More schedule metrics'));const rest=el('div',null,'grid');rest.append(...cards.slice(6));more.append(rest);get('kpis').after(more);}
  }else if(page==='player.html'){
    const back=document.getElementById('backTeam');back.textContent='← Back to Team';back.className='cbb-context-link';document.querySelector('body>header').prepend(back);
    const sections=[...main.querySelectorAll(':scope>section')];
    contexts=workspace([['overview','Overview',[sections[0]]],['career','Career seasons',[sections[1]]],['logs','Season & game logs',[sections[2]]]],sections[0]);
    document.getElementById('careerRows').addEventListener('click',e=>{if(e.target.closest('button'))document.getElementById('workspace-tab-logs').click();});
    drawer('Data & methodology',[main.querySelector('footer')]);
  }else if(page==='head-to-head.html'){
    const sections=[...main.querySelectorAll(':scope>section')];sections[0].classList.add('comparison-selection');
    const detail=el('details'),summary=el('summary','Category leaders & reading the table');detail.append(summary);const leaders=document.getElementById('categoryLeaders');if(leaders)detail.append(leaders);sections[1].querySelectorAll(':scope>.note').forEach(n=>detail.append(n));sections[1].querySelector('.comparisonScroll').before(detail);
    contexts=workspace([['comparison','Side by side',[sections[1]]],['forecast','Matchup forecast',[sections[2]]],['common','Common opponents',[sections[3]]],['history','Series history',[sections[4]]]],sections[1]);
    drawer('Data & methodology',[sections[5]]);
  }else if(['index.html','rankings.html'].includes(page)){
    const sections=[...main.querySelectorAll(':scope>section')];sections[0].querySelector('h2')?.remove();
    drawer('Data & methodology',[document.getElementById('coverage'),document.getElementById('config')],sections[0]);
    const disagreement=el('section');disagreement.id='ranking-disagreement';disagreement.append(el('h2','Ranking disagreement'),el('p','Spread = highest minus lowest available rank across KenPom, Torvik, BPI, EvanMiya and CBBD Adj. Efficiency. At least two sources required. This compares snapshots, not movement over time.','note'));
    const host=el('div',null,'scroll');disagreement.append(host);main.append(disagreement);
    const draw=()=>{
      const R=window.CBBRanks;const rows=R.ts.filter(t=>t.name.toLowerCase().includes(document.getElementById('q').value.toLowerCase())&&(!document.getElementById('conf').value||t.conf===document.getElementById('conf').value)).map(t=>{const v=['kp','bt','bpi','em','cbbd_adj'].map(k=>R.val(t,k)).filter(Number.isFinite);return {t,v,spread:v.length>=2?Math.max(...v)-Math.min(...v):null};}).sort((a,b)=>(b.spread??-1)-(a.spread??-1));
      host.replaceChildren(window.CBBUI.table(['Team','Conference','Best','Worst','Spread','Sources'],rows.map(({t,v,spread})=>[window.CBBUI.teamLink(t),t.conf,spread===null?null:Math.min(...v),spread===null?null:Math.max(...v),spread,v.length]),{key:"ranking-disagreement",column:4,descending:true}));
    };draw();document.getElementById('q').addEventListener('input',draw);document.getElementById('conf').addEventListener('change',draw);
    contexts=workspace([['rankings','Rankings',[sections[1]]],['disagreement','Ranking disagreement',[disagreement]]],sections[1]);
  }
  if(contexts.length)window.CBBUI.setContext([...contexts,...(document.querySelector('[data-methodology]')?[['methodology','Data & methodology']]:[])]);
  // One preference store per page and stable table identity. Observers only process replaced rows.
  const enhance=table=>{
    if(table.dataset.tableTools||table.tBodies[0]?.id==='players'||table.closest('dialog')||table.closest('.schedule-workspace'))return;
    table.dataset.tableTools='true';const key='cbb.table.'+page+'.'+(table.id||table.tBodies[0]?.id||document.querySelectorAll('[data-table-tools]').length);
    let saved=prefs.read(key)||{},hidden=Array.isArray(saved.hidden)?saved.hidden:[];
    const tools=el('div',null,'table-tools'),label=el('label','Density '),density=el('select');density.setAttribute('aria-label','Table density');['compact','comfortable','expanded'].forEach(v=>density.add(new Option(v[0].toUpperCase()+v.slice(1),v)));density.value=['compact','comfortable','expanded'].includes(saved.density)?saved.density:'compact';label.append(density);const columns=el('details'),summary=el('summary','Columns'),choices=el('div',null,'column-choices');columns.append(summary,choices);tools.append(label,columns);
    let scroll=table.closest('.scroll,.stats-scroll,.comparisonScroll');if(!scroll){scroll=el('div',null,'scroll');table.before(scroll);scroll.append(table);}if(scroll.previousElementSibling?.classList.contains('table-tools'))scroll.previousElementSibling.remove();scroll.before(tools);scroll.classList.add('cbb-table-scroll');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label',(table.getAttribute('aria-label')||table.closest('section')?.querySelector('h2')?.textContent||'Data')+' table');
    function apply(){table.dataset.density=density.value;for(const row of table.rows)if(row.cells.length>1)[...row.cells].forEach((c,i)=>c.hidden=i>1&&hidden.includes(i));}
    function controls(){const heads=[...(table.tHead?.rows[0]?.cells||[])];choices.replaceChildren();heads.forEach((h,i)=>{h.scope='col';const l=el('label'),c=el('input');c.type='checkbox';c.checked=i<2||!hidden.includes(i);c.disabled=i<2;l.append(c,document.createTextNode(h.dataset.label||h.textContent.replace(/[↕↑↓]/g,'').trim()));choices.append(l);c.onchange=()=>{hidden=hidden.filter(x=>x!==i);if(!c.checked)hidden.push(i);persist();};if(h.onclick&&!h.querySelector('button')){const fn=h.onclick;h.onclick=null;const b=el('button',h.textContent);h.replaceChildren(b);b.onclick=e=>fn.call(h,e);}if(/[↑↓]/.test(h.textContent))h.setAttribute('aria-sort',h.textContent.includes('↑')?'ascending':'descending');else if(h.querySelector('button'))h.setAttribute('aria-sort',h.getAttribute('aria-sort')||'none');});apply();}
    function persist(){prefs.save(key,{hidden,density:density.value});apply();}density.onchange=persist;controls();
    const obs=new MutationObserver(()=>{obs.disconnect();controls();observe();});function observe(){if(table.tHead)obs.observe(table.tHead,{childList:true,subtree:true});for(const b of table.tBodies)obs.observe(b,{childList:true});}observe();
  };
  if(page!=='schedules.html'){
    main.querySelectorAll('table').forEach(enhance);
    new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1){if(n.matches('table'))enhance(n);n.querySelectorAll('table').forEach(enhance);}}).observe(main,{childList:true,subtree:true});
  }
})();


