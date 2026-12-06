/* Navigation and discovery over the existing season snapshots. */
(() => {
  'use strict';
  const D=window.CBB_DATA||{},teams=D.teams||[],prefs=window.CBBPreferences;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
  const teamLink=t=>{const a=el('a',t.name);a.href='team.html?id='+encodeURIComponent(t.id);return a;};
  function table(headers,rows,options={}){
    const t=el('table'),head=t.createTHead().insertRow(),body=t.createTBody();
    if(options.id)t.id=options.id;
    const key=options.key,stored=key?prefs.read('cbb.sort.'+key):null;
    let column=stored?.column??options.column??-1,descending=stored?.descending??options.descending??false;
    const value=x=>x instanceof Node?(x.dataset.sortValue??x.textContent):x;
    const missing=x=>x===null||x===undefined||x===''||x==='—';
    function draw(){
      const sorted=rows.map((row,index)=>({row,index}));
      if(column>=0)sorted.sort((a,b)=>{const x=value(a.row[column]),y=value(b.row[column]);if(missing(x)||missing(y))return missing(x)===missing(y)?a.index-b.index:missing(x)?1:-1;const comparison=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true,sensitivity:'base'});return (descending?-1:1)*comparison||a.index-b.index;});
      const pageSize=options.pageSize||Math.max(1,rows.length),pageCount=Math.max(1,Math.ceil(rows.length/pageSize));options.pageIndex=Math.min(options.pageIndex||0,pageCount-1);
      options.onPageChange?.({page:options.pageIndex,total:rows.length,pageSize});
      body.replaceChildren();sorted.slice(options.pageIndex*pageSize,(options.pageIndex+1)*pageSize).forEach(({row})=>{const tr=body.insertRow();row.forEach(x=>{const c=tr.insertCell();if(x instanceof Node)c.append(x);else c.textContent=x??'—';});});
      if(!rows.length){const c=body.insertRow().insertCell();c.colSpan=headers.length;c.textContent='No matching records in this snapshot.';}
      [...head.cells].forEach((th,i)=>{th.setAttribute('aria-sort',i===column?(descending?'descending':'ascending'):'none');th.firstChild.textContent=headers[i].replace(/\s*[↑↓↕]$/,'')+(i===column?(descending?' ↓':' ↑'):' ↕');});
    }
    headers.forEach((h,i)=>{const th=el('th'),button=el('button',h);button.type='button';th.scope='col';button.onclick=()=>{descending=column===i?!descending:false;column=i;options.pageIndex=0;if(key)prefs.save('cbb.sort.'+key,{column,descending});draw();};th.append(button);head.append(th);});t.setPage=index=>{options.pageIndex=Math.max(0,index);draw();};draw();return t;
  }
  function setContext(items){const nav=document.getElementById('cbb-navigation');nav.setAttribute('aria-label','Page contents');nav.replaceChildren(el('span','ON THIS PAGE','nav-caption'));for(const [id,label] of items){const a=el('a');a.href='#'+id;a.title=label;a.setAttribute('aria-label',label);a.append(el('span','•','context-icon'),el('span',label));a.onclick=e=>{const tab=document.getElementById('workspace-tab-'+id)||document.getElementById('tab-'+id);if(tab){e.preventDefault();tab.click();history.replaceState(null,'','#'+id);}else if(id==='methodology'){e.preventDefault();(document.getElementById('open-health')||document.querySelector('[data-methodology]'))?.click();}};nav.append(a);}const update=id=>nav.querySelectorAll('a').forEach(a=>{if(a.hash==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});document.addEventListener('cbb:tab',e=>update(e.detail));window.addEventListener('hashchange',()=>update(location.hash.slice(1)));update(location.hash.slice(1)||items[0]?.[0]);nav.append(el('p','Men’s Division I · Source-driven. Coverage-aware.','nav-footnote'));}
  let loading;
  function loadPlayers(){if(window.CBB_PLAYERS)return Promise.resolve(window.CBB_PLAYERS);if(!loading)loading=new Promise((resolve,reject)=>{const s=el('script');s.src='player-data.js';s.onload=()=>resolve(window.CBB_PLAYERS);s.onerror=()=>{loading=null;s.remove();reject(Error('Player directory unavailable. Try again.'));};document.body.append(s);});return loading;}
  function playerRows(){const P=window.CBB_PLAYERS;if(P?.season!==D.meta?.season)return [];const result=[];for(const [teamId,ids] of Object.entries(P.rosters||{})){const team=teams.find(t=>String(t.id)===teamId);if(!team)continue;for(const id of ids){const p=P.players?.[id];if(p?.name)result.push({...p,id:String(id),team});}}return result;}
  window.CBBUI={el,table,teamLink,setContext,loadPlayers,playerRows};
  const bar=document.querySelector('.cbb-appbar');bar.querySelector('.brand-version').textContent='2.2';bar.querySelector('.brand-ball').textContent='🏀';bar.querySelector('.cbb-tagline')?.remove();bar.querySelector('.cbb-season')?.remove();
  const nav=el('nav',null,'cbb-global');nav.setAttribute('aria-label','Main navigation');const page=location.pathname.split('/').pop()||'index.html';
  [['index.html','Rankings'],['schedules.html','Schedules'],['scores.html','Scores'],['teams.html','Teams'],['players.html','Players'],['conferences.html','Conferences'],['head-to-head.html','Compare']].forEach(([href,name])=>{const a=el('a',name);a.href=href;if(page===href||page==='rankings.html'&&href==='index.html'||page==='team.html'&&href==='teams.html'||page==='player.html'&&href==='players.html')a.setAttribute('aria-current','page');nav.append(a);});bar.append(nav);
  const searchButton=el('button','Search','global-search-button');searchButton.setAttribute('aria-label','Search schools and players');bar.append(searchButton);
  const dialog=el('dialog',null,'cbb-search-dialog');dialog.setAttribute('aria-labelledby','global-search-title');const title=el('h2','Find a school or player');title.id='global-search-title';const close=el('button','Close'),input=el('input'),label=el('label','Search schools and players');input.type='search';input.placeholder='School or player name';input.id='global-search';label.htmlFor=input.id;const results=el('div',null,'search-results'),status=el('p',null,'note');status.setAttribute('role','status');dialog.append(title,close,label,input,status,results);document.body.append(dialog);
  let ticket=0;function draw(){const q=input.value.trim().toLowerCase();results.replaceChildren();if(q.length<2){status.textContent='Enter at least two characters. Tab through results; Escape closes search.';return;}const schools=teams.filter(t=>t.name.toLowerCase().includes(q)).slice(0,10);schools.forEach(t=>results.append(teamLink(t)));const ps=playerRows().filter(p=>p.name.toLowerCase().includes(q)||p.team.name.toLowerCase().includes(q)).slice(0,15);ps.forEach(p=>{const a=el('a',p.name+' · '+p.team.name);a.href='player.html?id='+encodeURIComponent(p.id)+'&team='+encodeURIComponent(p.team.id);results.append(a);});status.textContent=schools.length+' schools · '+ps.length+' players shown'+(!window.CBB_PLAYERS?' · Loading player directory…':'');}
  input.oninput=draw;searchButton.onclick=async()=>{dialog.showModal();input.focus();draw();const own=++ticket;try{await loadPlayers();if(own===ticket)draw();}catch(e){status.textContent=e.message;}};close.onclick=()=>dialog.close();
  if(!['schedules.html','team.html','player.html','head-to-head.html','index.html','rankings.html'].includes(page))setContext([['directory','Overview']]);
})();
