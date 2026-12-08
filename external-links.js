/* Keep external sources and ESPN game details over the current workspace. */
(() => {
  'use strict';
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  let panel,heading,source,content,closeButton,original,refresh,trigger,controller,current,marker,previousOverflow,generation=0;
  const historyKey='cbbExternalPanel';
  function build(){
    if(panel)return;
    panel=el('dialog',null,'external-panel');panel.id='external-panel';panel.setAttribute('aria-labelledby','external-panel-title');
    const bar=el('div',null,'external-panel-header');closeButton=el('button','← Back to OmniStats AI');closeButton.type='button';
    heading=el('h2','Source page');heading.id='external-panel-title';source=el('p',null,'external-source');
    const actions=el('div',null,'external-panel-actions');original=el('a','Open original ↗');original.target='_blank';original.rel='noopener noreferrer';original.dataset.externalOriginal='';original.setAttribute('aria-label','Open original website in a new tab');
    refresh=el('button','Refresh box score');refresh.type='button';refresh.hidden=true;refresh.onclick=()=>loadGame(current);
    actions.append(refresh,original);bar.append(closeButton,heading,source,actions);content=el('div',null,'external-panel-content');panel.append(bar,content);document.body.append(panel);
    closeButton.onclick=close;panel.addEventListener('cancel',e=>{e.preventDefault();close();});
    panel.addEventListener('click',e=>{if(e.target!==panel)return;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();});
    window.addEventListener('popstate',()=>{if(panel.open&&history.state?.[historyKey]!==marker)hide();else if(!panel.open&&current&&history.state?.[historyKey]===marker)show(current,false);});
  }
  function hide(){if(!panel?.open)return;generation++;controller?.abort();content.replaceChildren();panel.close();document.body.style.overflow=previousOverflow;const target=trigger?.isConnected?trigger:[...document.querySelectorAll('a[href]')].find(a=>a!==original&&a.href===trigger?.href);if(target)target.focus({preventScroll:true});else{const main=document.querySelector('main');if(main){main.tabIndex=-1;main.focus({preventScroll:true});}}}
  function close(){const own=history.state?.[historyKey]===marker;hide();if(own)history.back();}
  function show(url,push=true){
    build();current=url;generation++;controller?.abort();content.replaceChildren();original.href=url.href;source.textContent=url.hostname;heading.textContent='Source page';refresh.hidden=true;
    if(!panel.open){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.showModal();closeButton.focus();if(push){marker='source-'+Date.now()+'-'+generation;try{history.pushState({...history.state,[historyKey]:marker},'',location.href);}catch{marker=null;}}}
    const game=gameId(url);if(game){heading.textContent='Game details & box score';refresh.hidden=false;loadGame(url);return;}
    const note=el('p','Some websites block embedded viewing or require sign-in. If the page is blank or unavailable, use Open original; OmniStats AI stays open here.','external-embed-note');content.append(note);
    if(url.protocol!=='https:'){content.append(el('p','This source uses an unsecured connection and cannot be embedded here. Use Open original to visit it.'));return;}
    const frame=el('iframe');frame.title='External page from '+url.hostname;frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');frame.src=url.href;content.append(frame);
  }
  function gameId(url){if(!['espn.com','www.espn.com'].includes(url.hostname)||!/^\/mens-college-basketball\/(boxscore|game|matchup)(\/|$)/.test(url.pathname))return null;const id=url.pathname.match(/\/gameId\/(\d+)(?:\/|$)/)?.[1]||url.searchParams.get('gameId');return /^\d+$/.test(id||'')?id:null;}
  function table(caption,headers,rows){const wrap=el('div',null,'external-table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption+' table; scroll for more columns');const t=el('table');t.append(el('caption',caption));const h=t.createTHead().insertRow();for(const label of headers){const th=el('th',label);th.scope='col';h.append(th);}const body=t.createTBody();for(const cells of rows){const row=body.insertRow();cells.forEach((v,i)=>{const c=el(i?'td':'th',v??'—');if(!i)c.scope='row';row.append(c);});}wrap.append(t);return wrap;}
  function renderGame(data){
    const competition=data.header?.competitions?.[0];if(!competition||!Array.isArray(competition.competitors))throw Error('No game information');
    const fragment=document.createDocumentFragment(),status=competition.status?.type||{},scores=el('div',null,'external-game-scores');
    for(const c of competition.competitors){const finished=status.completed===true,outcome=finished&&typeof c.winner==='boolean'?(c.winner?'W':'L'):'';const box=el('div',null,outcome==='W'?'result-win':outcome==='L'?'result-loss':'');box.append(el('strong',c.team?.displayName||'Team'),el('span',(outcome?outcome+' · ':'')+(status.state==='pre'?'—':c.score??'—')));scores.append(box);}
    fragment.append(scores,el('p',[status.detail||status.description||'Status unavailable',competition.date?new Date(competition.date).toLocaleString():null].filter(Boolean).join(' · ')));
    let tables=0;
    for(const group of data.boxscore?.players||[])for(const s of group.statistics||[]){const labels=s.labels||s.names||[];if(!labels.length||!Array.isArray(s.athletes))continue;const rows=s.athletes.map(a=>[a.athlete?.displayName||'Player',a.didNotPlay?'DNP':a.starter?'Starter':'Bench',...labels.map((_,i)=>a.didNotPlay?'—':a.stats?.[i]??'—')]);if(s.totals?.length)rows.push(['Team total','',...labels.map((_,i)=>s.totals[i]||'—')]);fragment.append(table(group.team?.displayName||'Player statistics',['Player','Role',...labels],rows));tables++;}
    if(!tables)fragment.append(el('p','Player box-score statistics are not available from ESPN for this game yet.'));
    const teams=data.boxscore?.teams||[];if(teams.length){const names=[...new Set(teams.flatMap(t=>(t.statistics||[]).map(s=>s.name)))];if(names.length)fragment.append(table('Team statistics',['Statistic',...teams.map(t=>t.team?.displayName||'Team')],names.map(name=>[teams.flatMap(t=>t.statistics||[]).find(s=>s.name===name)?.label||name,...teams.map(t=>t.statistics?.find(s=>s.name===name)?.displayValue??'—')])));}
    fragment.append(el('p','Source: ESPN · fetched '+new Date().toLocaleTimeString()+'. This is a snapshot; use Refresh box score for updates.','external-source'));
    return fragment;
  }
  async function loadGame(url){
    const id=gameId(url);if(!id)return;const own=++generation;controller?.abort();controller=new AbortController();const local=controller;refresh.disabled=true;
    const note=el('p','Loading ESPN game details…');note.setAttribute('role','status');content.replaceChildren(note);
    try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+id,{signal:AbortSignal.any([local.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Feed unavailable');const data=await response.json();if(own!==generation||!panel.open)return;if(String(data.header?.id)!==id)throw Error('Unexpected game');content.replaceChildren(renderGame(data));}
    catch{if(own===generation&&panel.open){note.textContent='ESPN game details could not be loaded. Try Refresh box score or Open original. Your OmniStats AI page is still here.';content.replaceChildren(note);}}
    finally{if(own===generation)refresh.disabled=false;}
  }
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||a.hasAttribute('data-external-original'))return;
    let url;try{url=new URL(a.href,location.href);}catch{return;}
    if(!['http:','https:'].includes(url.protocol)||url.origin===location.origin||url.username||url.password)return;
    e.preventDefault();if(!panel?.open)trigger=a;show(url);
  });
})();
