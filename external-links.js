/* Keep external sources and ESPN game details over the current workspace. */
(() => {
  'use strict';
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  let panel,heading,source,content,closeButton,original,refresh,trigger,controller,current,marker,previousOverflow,generation=0;
  let refreshTimer;const sortState=new Map();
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
  function hide(){clearTimeout(refreshTimer);if(!panel?.open)return;generation++;controller?.abort();content.replaceChildren();panel.close();document.body.style.overflow=previousOverflow;const target=trigger?.isConnected?trigger:[...document.querySelectorAll('a[href]')].find(a=>a!==original&&a.href===trigger?.href);if(target)target.focus({preventScroll:true});else{const main=document.querySelector('main');if(main){main.tabIndex=-1;main.focus({preventScroll:true});}}}
  function close(){const own=history.state?.[historyKey]===marker;hide();if(own)history.back();}
  function show(url,push=true){
    build();clearTimeout(refreshTimer);if(current?.href!==url.href)sortState.clear();current=url;generation++;controller?.abort();content.replaceChildren();original.href=url.href;source.textContent=url.hostname;heading.textContent='Source page';refresh.hidden=true;
    if(!panel.open){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.showModal();closeButton.focus();if(push){marker='source-'+Date.now()+'-'+generation;try{history.pushState({...history.state,[historyKey]:marker},'',location.href);}catch{marker=null;}}}
    const game=gameId(url);if(game){heading.textContent='Game details & box score';refresh.hidden=false;loadGame(url);return;}
    const note=el('p','Some websites block embedded viewing or require sign-in. If the page is blank or unavailable, use Open original; OmniStats AI stays open here.','external-embed-note');content.append(note);
    if(url.protocol!=='https:'){content.append(el('p','This source uses an unsecured connection and cannot be embedded here. Use Open original to visit it.'));return;}
    const frame=el('iframe');frame.title='External page from '+url.hostname;frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');frame.src=url.href;content.append(frame);
  }
  function gameId(url){if(!['espn.com','www.espn.com'].includes(url.hostname)||!/^\/mens-college-basketball\/(boxscore|game|matchup)(\/|$)/.test(url.pathname))return null;const id=url.pathname.match(/\/gameId\/(\d+)(?:\/|$)/)?.[1]||url.searchParams.get('gameId');return /^\d+$/.test(id||'')?id:null;}
  function sortValue(v){if(v instanceof Node&&v.dataset?.sortValue!==undefined)return Number(v.dataset.sortValue);const text=String(v instanceof Node?v.textContent:v??'').trim();if(!text||text==='—')return null;const pair=text.match(/^(\d+)\s*-\s*(\d+)$/);if(pair)return [+pair[1],+pair[2]];const time=text.match(/^(\d+):(\d+)$/);if(time)return +time[1]+ +time[2]/60;const number=Number(text.replace(/[%,$]/g,''));return Number.isFinite(number)?number:text.toLowerCase();}
  function table(caption,headers,rows,options={}){const wrap=el('div',null,'external-table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption+' table; scroll for more columns');const t=el('table');t.append(el('caption',caption));const h=t.createTHead().insertRow(),body=t.createTBody(),records=rows.map((r,i)=>({cells:r.cells||r,onCourt:r.onCourt,total:r.total,index:i})),key=caption+'|'+headers.join('|');let state=sortState.get(key)||options.defaultSort||null;
    function draw(){body.replaceChildren();const sorted=records.filter(r=>!r.total).slice();if(state)sorted.sort((a,b)=>{const x=sortValue(a.cells[state.column]),y=sortValue(b.cells[state.column]);if(x===null||y===null)return x===y?a.index-b.index:x===null?1:-1;const cmp=Array.isArray(x)&&Array.isArray(y)?x[0]-y[0]||x[1]-y[1]:typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y));return (state.desc?-cmp:cmp)||a.index-b.index;});for(const r of sorted){const row=body.insertRow();if(r.onCourt)row.className='box-on-court';r.cells.forEach((v,i)=>{const cell=el(i?'td':'th');if(!i)cell.scope='row';if(v instanceof Node)cell.append(v);else cell.textContent=v??'—';row.append(cell);});}for(const [i,th] of [...h.cells].entries())th.setAttribute('aria-sort',state?.column===i?(state.desc?'descending':'ascending'):'none');}
    for(const [i,label] of headers.entries()){const th=el('th');th.scope='col';const button=el('button',label+' ↕');button.type='button';button.title=/^(FG|3PT|FT)$/.test(label)?'Sort by shots made, then attempts':'Sort '+label;button.onclick=()=>{state={column:i,desc:state?.column===i?!state.desc:i>=2};sortState.set(key,state);draw();};th.append(button);h.append(th);}for(const r of records.filter(r=>r.total)){const row=t.createTFoot().insertRow();r.cells.forEach((v,i)=>{const c=el(i?'td':'th',v??'—');row.append(c);});}draw();wrap.append(t);return wrap;}
  function onCourt(athletes,status){if(status.state!=='in'||status.completed||/halftime|delay|suspend/i.test(status.name||''))return new Set();const explicit=athletes.every(a=>typeof a.onCourt==='boolean'),field=explicit?'onCourt':'active';if(!athletes.every(a=>typeof a[field]==='boolean'))return new Set();const active=athletes.filter(a=>a[field]);if(active.length!==5||active.some(a=>a.didNotPlay||a.ejected))return new Set();return new Set(active);}
  function roleIcon(a){const role=a.didNotPlay?'DNP':a.starter?'Starter':'Bench',span=el('span',a.didNotPlay?'⊘':a.starter?'★':'▰','box-role');span.title=role;span.setAttribute('role','img');span.setAttribute('aria-label',role);span.dataset.sortValue=a.didNotPlay?'2':a.starter?'0':'1';return span;}
  function renderGame(data){
    const competition=data.header?.competitions?.[0];if(!competition||!Array.isArray(competition.competitors))throw Error('No game information');
    const fragment=document.createDocumentFragment(),status=competition.status?.type||{},scores=el('div',null,'external-game-scores');
    for(const c of competition.competitors){const finished=status.completed===true,outcome=finished&&typeof c.winner==='boolean'?(c.winner?'W':'L'):'';const box=el('div',null,outcome==='W'?'result-win':outcome==='L'?'result-loss':'');box.append(el('strong',c.team?.displayName||'Team'),el('span',(outcome?outcome+' · ':'')+(status.state==='pre'?'—':c.score??'—')));scores.append(box);}
    fragment.append(scores,el('p',[status.detail||status.description||'Status unavailable',competition.date?new Date(competition.date).toLocaleString():null].filter(Boolean).join(' · ')));
    const officials=data.gameInfo?.officials||[];if(officials.length)fragment.append(el('p','Game officials: '+officials.map(o=>o.fullName||o.displayName).filter(Boolean).join(' · ')));
    fragment.append(el('p','★ Starter · ▰ Bench · ⊘ Did not play · Blue dot: on court. Shooting columns sort by made shots, then attempts.','external-source'));
    let tables=0;
    for(const group of data.boxscore?.players||[])for(const s of group.statistics||[]){const labels=s.labels||s.names||[];if(!labels.length||!Array.isArray(s.athletes))continue;const active=onCourt(s.athletes,status);const rows=s.athletes.map(a=>{const dot=el('span',active.has(a)?'●':'','box-court-dot');dot.dataset.sortValue=active.has(a)?'1':'0';if(active.has(a)){dot.setAttribute('role','img');dot.setAttribute('aria-label','On court');dot.title='On court';}return {cells:[a.athlete?.displayName||'Player',roleIcon(a),dot,...labels.map((_,i)=>a.didNotPlay?'—':a.stats?.[i]??'—')],onCourt:active.has(a)};});if(s.totals?.length)rows.push({total:true,cells:['Team total','','',...labels.map((_,i)=>s.totals[i]??'—')]});fragment.append(table(group.team?.displayName||'Player statistics',['Player','Role','On court',...labels],rows,{defaultSort:status.state==='in'?{column:2,desc:true}:null}));tables++;}
    if(!tables)fragment.append(el('p','Player box-score statistics are not available from ESPN for this game yet.'));
    const teams=data.boxscore?.teams||[];if(teams.length){const names=[...new Set(teams.flatMap(t=>(t.statistics||[]).map(s=>s.name)))];if(names.length)fragment.append(table('Team statistics',['Statistic',...teams.map(t=>t.team?.displayName||'Team')],names.map(name=>[teams.flatMap(t=>t.statistics||[]).find(s=>s.name===name)?.label||name,...teams.map(t=>t.statistics?.find(s=>s.name===name)?.displayValue??'—')])));}
    fragment.append(el('p','Source: ESPN · fetched '+new Date().toLocaleTimeString()+'. Live games refresh every 30 seconds while this panel is open; manual sorting is preserved.','external-source'));
    return fragment;
  }
  async function loadGame(url){
    clearTimeout(refreshTimer);const scroll=content.scrollTop;const id=gameId(url);if(!id)return;const own=++generation;controller?.abort();controller=new AbortController();const local=controller;refresh.disabled=true;
    const note=el('p','Loading ESPN game details…');note.setAttribute('role','status');content.replaceChildren(note);
    try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+id,{signal:AbortSignal.any([local.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Feed unavailable');const data=await response.json();if(own!==generation||!panel.open)return;if(String(data.header?.id)!==id)throw Error('Unexpected game');content.replaceChildren(renderGame(data));content.scrollTop=scroll;if(data.header?.competitions?.[0]?.status?.type?.state==='in')refreshTimer=setTimeout(()=>{if(panel.open&&own===generation)loadGame(url);},30000);}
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
