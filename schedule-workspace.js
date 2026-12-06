/* Presentation layer over the existing schedule calculations and exports. */
(() => {
  'use strict';
  const {read,save} = window.CBBPreferences;
  const key = 'cbb.schedule.workspace.v2';
  const stored = read(key);
  const preferences = stored && typeof stored==='object' && !Array.isArray(stored) ? stored : {};
  const ids = ['team','month','conf','venue','rank','search','compareA','compareB','radius',...ledgerIds,...window.CBBScheduleFilterIds];
  const filterBar=document.getElementById('global-filters');
  const advancedIds=['conf','venue','rank','search','month','schedule-from','schedule-to'].map(id=>{
    const label=document.getElementById(id).parentElement;
    label.id='filter-field-'+id;label.dataset.advancedFilter='';return label.id;
  });
  const moreFilters=document.createElement('button');moreFilters.id='more-filters';moreFilters.type='button';
  moreFilters.setAttribute('aria-controls',advancedIds.join(' '));moreFilters.setAttribute('aria-expanded','false');
  moreFilters.textContent='More filters';filterBar.insertBefore(moreFilters,document.getElementById('reset-global'));
  moreFilters.onclick=()=>{
    const open=filterBar.classList.toggle('filters-expanded');
    moreFilters.setAttribute('aria-expanded',String(open));moreFilters.textContent=open?'Fewer filters':'More filters';
  };
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const requested=location.hash.slice(1)||preferences.tab;
  const urlFilters=new URLSearchParams(location.search);
  let active = tabs.some(t=>t.id==='tab-'+requested) ? requested : 'national';
  const hidden = {};
  for(const table of ['national','ledger']) hidden[table] = Array.isArray(preferences.columns?.[table]) ? preferences.columns[table].filter(Number.isInteger) : [];
  for(const id of ids) {
    const el = document.getElementById(id), value = urlFilters.has(id)?urlFilters.get(id):preferences.filters?.[id];
    if(typeof value!=='string') continue;
    if(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===value)) el.value=value;
  }
  const density = document.getElementById('display-density');
  density.value = ['compact','comfortable','expanded'].includes(preferences.density) ? preferences.density : 'compact';
  function persist() {
    save(key,{tab:active,density:density.value,columns:hidden,filters:Object.fromEntries(ids.map(id=>[id,document.getElementById(id).value]))});
  }
  function selectTab(name,focus=false) {
    active=name;
    for(const tab of tabs) {
      const selected=tab.id==='tab-'+name;
      tab.setAttribute('aria-selected',String(selected));
      tab.tabIndex=selected?0:-1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected;
      if(selected&&focus)tab.focus();
    }
    document.getElementById('open-columns').hidden=!['national','ledger'].includes(name);
    document.getElementById('workspace-export').textContent=name==='ledger'?'Export ledger':'Export games';
    persist();
    if(typeof refresh==='function')refresh();
    fitTables();
    document.dispatchEvent(new CustomEvent('cbb:tab',{detail:name}));
  }
  function fitTables() {
    document.querySelectorAll('[data-workspace-panel] .scroll').forEach(scroll=>{
      if(innerWidth<=760){scroll.style.removeProperty('max-height');return;}
      if(!scroll.closest('[data-workspace-panel]').hidden)scroll.style.maxHeight=Math.max(240,innerHeight-scroll.getBoundingClientRect().top-scrollY-16)+'px';
    });
  }
  window.addEventListener('resize',fitTables);
  if('ResizeObserver' in window){
    const layoutObserver=new ResizeObserver(fitTables);
    for(const selector of ['#global-filters','.workspace-toolbar','#quick-metrics','#active-filters','#workspace-status'])layoutObserver.observe(document.querySelector(selector));
  }
  tabs.forEach((tab,index)=>{
    tab.onclick=()=>selectTab(tab.id.slice(4));
    tab.onkeydown=event=>{
      let next;
      if(event.key==='ArrowRight')next=(index+1)%tabs.length;
      if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
      if(event.key==='Home')next=0;
      if(event.key==='End')next=tabs.length-1;
      if(next!==undefined){event.preventDefault();selectTab(tabs[next].id.slice(4),true);}
    };
  });
  window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(tabs.some(t=>t.id==='tab-'+id))selectTab(id);});
  density.onchange=()=>{document.querySelector('main').dataset.density=density.value;persist();};
  density.onchange();
  const dialogButtons = [['open-health','data-health'],['open-columns','column-dialog']];
  for(const [button,id] of dialogButtons) document.getElementById(button).onclick=()=>{
    if(id==='column-dialog')drawColumns();
    document.getElementById(id).showModal();
  };
  document.querySelectorAll('[data-close-dialog]').forEach(button=>button.onclick=()=>document.getElementById(button.dataset.closeDialog).close());
  document.getElementById('opponentDetails').setAttribute('aria-labelledby','detailTitle');
  const tableFor = name=>document.querySelector('.'+name+'-table');
  function applyColumns(name) {
    const table=tableFor(name), frozen=name==='national'?1:0;
    for(const row of table.rows) {
      if(row.cells.length===1&&row.cells[0].colSpan>1)continue;
      [...row.cells].forEach((cell,index)=>cell.hidden=index!==frozen&&hidden[name].includes(index));
    }
  }
  function drawColumns() {
    const host=document.getElementById('column-options');host.replaceChildren();
    const name=active==='ledger'?'ledger':'national', frozen=name==='national'?1:0;
    [...tableFor(name).tHead.rows[0].cells].forEach((cell,index)=>{
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';input.checked=index===frozen||!hidden[name].includes(index);input.disabled=index===frozen;
      label.append(input,document.createTextNode(cell.textContent.replace(/[↕↑↓]/g,'').trim()));host.append(label);
      input.onchange=()=>{hidden[name]=hidden[name].filter(n=>n!==index);if(!input.checked)hidden[name].push(index);applyColumns(name);persist();};
    });
  }
  document.getElementById('reset-columns').onclick=()=>{const name=active==='ledger'?'ledger':'national';hidden[name]=[];applyColumns(name);drawColumns();persist();};
  document.getElementById('reset-global').onclick=()=>{[...filters,...window.CBBScheduleFilterIds].forEach(id=>document.getElementById(id).value=id==='schedule-source'?'kp':'');render();};
  document.getElementById('workspace-export').onclick=()=>active==='ledger'?document.getElementById('ledgerExport').click():exportCSV();
  function accessibleHeaders(root) {
    root.querySelectorAll('th').forEach(th=>{
      th.scope='col';
      if(!th.onclick||th.querySelector('button'))return;
      const action=th.onclick;th.onclick=null;th.removeAttribute('onclick');
      const button=document.createElement('button');button.type='button';button.textContent=th.textContent;
      button.onclick=event=>{event.stopPropagation();action.call(th,event);};
      th.replaceChildren(button);
    });
  }
  function refresh() {
    persist();
    for(const name of ['national','ledger'])applyColumns(name);
    accessibleHeaders(document.querySelector('main'));
    for(const [head,index,direction] of [['thead',ts,td],['ghead',gs,gd]]) {
      [...document.getElementById(head).rows[0].cells].forEach((cell,i)=>{
        cell.setAttribute('aria-sort',i===index?(direction===1?'ascending':'descending'):'none');
        const button=cell.querySelector('button');
        if(button)button.textContent=button.textContent.replace(/[↕↑↓]/g,'').trim()+' '+(i===index?(direction===1?'↑':'↓'):'↕');
      });
    }
    const chips=document.getElementById('active-filters');chips.replaceChildren();
    [...filters,...window.CBBScheduleFilterIds].forEach(id=>{
      const el=document.getElementById(id);if(!el.value||id==='schedule-source')return;
      const button=document.createElement('button');button.className='filter-chip';
      const label=el.parentElement.firstChild.textContent.trim();
      button.textContent=label+': '+(el.tagName==='SELECT'?el.selectedOptions[0].textContent:el.value)+' ×';
      button.setAttribute('aria-label','Remove '+button.textContent+' filter');button.onclick=()=>{el.value='';render();};chips.append(button);
    });
    const scope=active==='ledger'?ledgerShown:active==='compare'?filtered(true).filter(g=>[$('compareA').value,$('compareB').value].includes(g[0])):shown;
    const metrics=stats(scope),host=document.getElementById('quick-metrics');host.replaceChildren();
    const cards=[['Team-game entries',0,()=>scope,'Includes both team perspectives'],['Top 25 opponents',3,()=>scope.filter(g=>Number.isFinite(scheduleRank(g))&&scheduleRank(g)<=25),'Known ranked opponents'],['Home games',5,()=>scope.filter(g=>g[3]==='Home'),'Selected schedule'],['Away games',6,()=>scope.filter(g=>g[3]==='Away'),'True road games'],['Neutral games',7,()=>scope.filter(g=>g[3]==='Neutral'),'Includes home-like neutral'],['Unresolved',17,()=>scope.filter(unresolved),'Review coverage gaps']];
    cards.forEach(([label,index,rows,note])=>{
      const button=document.createElement('button');button.type='button';
      const caption=document.createElement('span'),value=document.createElement('strong'),hint=document.createElement('small');
      caption.textContent=label;value.textContent=metrics[index]??'—';hint.textContent=note;
      button.append(caption,value,hint);button.title='Inspect games';button.onclick=()=>drill(rows(),label);host.append(button);
    });
    document.getElementById('workspace-status').textContent=`${shown.length.toLocaleString()} matching team-game entries · ${new Set(shown.map(g=>g[0])).size} teams · Ledger: ${ledgerShown.length.toLocaleString()} entries after its additional filters · Rank metrics: ${$('schedule-source').selectedOptions[0].textContent} · Collected ${live?.meta?.updated||'unknown'}`;
    const warnings=live?.meta?.failures?.length;
    document.getElementById('open-health').textContent='Data health'+(Number.isFinite(warnings)?` · ${warnings} collection warnings`:' · legacy data');
    document.querySelectorAll('#teamrows tr').forEach(row=>{
      const cell=row.cells[1];if(!cell||cell.querySelector('.team-drill'))return;
      const link=cell.querySelector('a');if(!link)return;
      const name=link.textContent.trim(),button=document.createElement('button');
      button.type='button';button.className='team-drill';button.textContent='↗';button.setAttribute('aria-label','Inspect '+name+' schedule');
      button.onclick=()=>drill(filtered(true).filter(g=>g[0]===name),name);cell.append(' ',button);
    });
    fitTables();
  }
  // Observe only row replacements, not cell controls added by this layer.
  const observer=new MutationObserver(refresh);
  for(const id of ['teamrows','games'])observer.observe(document.getElementById(id),{childList:true});
  new MutationObserver(()=>accessibleHeaders(document.getElementById('detailRows'))).observe(document.getElementById('detailRows'),{childList:true});
  ids.forEach(id=>{const el=document.getElementById(id);el.addEventListener('change',persist);el.addEventListener('input',persist);});
  const share=document.createElement('button');share.textContent='Copy view link';share.onclick=async()=>{const u=new URL(location.href);u.search='';ids.forEach(id=>{const v=document.getElementById(id).value;if(v)u.searchParams.set(id,v);});u.hash=active;try{await navigator.clipboard.writeText(u.href);share.textContent='Link copied';}catch{share.textContent='Copy this address';history.replaceState(null,'',u);}};document.getElementById('workspace-export').after(share);
  selectTab(active);
  render();refresh();
})();
