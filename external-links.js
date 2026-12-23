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
    const game=gameId(url);panel.classList.toggle('gc-active',!!game);if(game){heading.textContent='OmniStats AI · Gamecast';refresh.hidden=false;loadGame(url);return;}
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
  const views=new Map(),statKeys=['MIN','PTS','REB','AST'];
  function gameRows(group,status){
    const stat=group.statistics?.find(x=>x.athletes?.length);
    if(!stat)return [];
    const labels=(stat.labels||stat.names||[]).map(x=>String(x).toUpperCase());
    const live=onCourt(stat.athletes,status),db=window.CBB_PLAYERS;
    const roster=(db?.rosters?.[group.team.id]||[]).map(id=>db.players[id]).filter(Boolean);
    const keys=window.PlayerMetrics?.roles?.(roster)?.keys||new Set();
    return stat.athletes.map(a=>{
      const t=a.athlete||{},id=String(t.id),p=db?.players?.[id];
      const cls=p?.className||t.experience?.displayValue||t.experience?.abbreviation||'';
      const year=/grad|senior\+|fifth|sixth|sr\+/i.test(cls)?'Sr+':/^(fr|fresh)/i.test(cls)?'Fr':/^so/i.test(cls)?'Soph':/^ju|^jr/i.test(cls)?'Jr':/^se|^sr/i.test(cls)?'Sr':'';
      const name=t.displayName||p?.name||t.shortName||'Player';
      const numbers=statKeys.map(k=>{
        const v=a.stats?.[labels.indexOf(k)];
        if(a.didNotPlay||v==null||v==='')return null;
        if(k==='MIN'&&/^\d+:\d+$/.test(v)){const [m,s]=v.split(':');return +m+s/60}
        return Number.isFinite(+v)?+v:null;
      });
      return {id,name,short:t.shortName||name.replace(/^(\S)\S* /,'$1. '),year,jersey:t.jersey,position:t.position?.abbreviation||p?.position,
        photo:t.headshot?.href||p?.headshot,starter:a.starter===true,key:keys.has(p?.id),court:live.has(a),dnp:!!a.didNotPlay,numbers};
    });
  }
  function lastStats(plays,rows){
    const last={},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const find=s=>{const matches=rows.filter(r=>[r.name,r.short].some(n=>norm(n).length>3&&norm(s).includes(norm(n))));return matches.length===1?matches[0]:null};
    for(const play of plays||[]){
      const txt=play.text||'',parts=txt.split(/assist(?:ed)? by/i);
      const trailing=txt.match(/\(([^()]+?)\s+assists?\s*\)/i);
      if(trailing){parts[0]=txt.slice(0,trailing.index);parts[1]=trailing[1]}
      const first=rows.find(r=>r.id===String(play.participants?.[0]?.athlete?.id))||find(parts[0]);
      if(play.scoringPlay&&Number(play.scoreValue??1)>0){
        if(first)last[1]=first.id;
        const helper=find(parts[1])||rows.find(r=>r.id===String(play.participants?.[1]?.athlete?.id));
        if(helper&&parts[1])last[3]=helper.id;
      }
      if(first&&/rebound/i.test(play.type?.text||txt)&&!/team rebound/i.test(txt))last[2]=first.id;
    }
    return last;
  }
  function sortedRows(rows,field,reverse){
    return rows.slice().sort((a,b)=>{
      if(field==='name')return (reverse?-1:1)*a.name.localeCompare(b.name);
      const val=r=>typeof field==='number'?r.numbers[field]:Number(r[field]);
      const x=val(a),y=val(b);
      if(x==null||y==null)return Number(x==null)-Number(y==null);
      return (reverse?-1:1)*(y-x);
    });
  }
  function totals(rows){
    return statKeys.map((_,i)=>{const nums=rows.map(r=>r.numbers[i]).filter(x=>x!=null);return nums.length?Math.round(nums.reduce((a,b)=>a+b,0)):0});
  }
  function gamecast(data,id){
    const game=data.header.competitions[0],status=game.status.type;
    const teams=[...game.competitors].sort((a,b)=>Number(a.homeAway==='home')-Number(b.homeAway==='home'));
    const groups=data.boxscore?.players||[],root=el('section',null,'osa-game');
    const state=views.get(id)||{page:'Box Score',team:String(teams[0].team.id),sort:null,reverse:false};
    views.set(id,state);
    const button=(label,fn,active=false)=>{const b=el('button',label);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b};
    const plays=(data.plays||[]).slice().sort((a,b)=>Number(a.sequenceNumber??a.id)-Number(b.sequenceNumber??b.id));
    const redraw=()=>{
      const old=content.scrollTop;
      root.replaceChildren();
      const board=el('div',null,'gc-board');
      let record=window.OSABook?.[id]||window.CBBPreferences?.read?.('osa-'+id);
      const forecast=record?.osa||record?.replay;
      const mid=el('div',null,'gc-time');
      mid.append(el('b',status.completed?'FINAL':status.state==='in'?'LIVE':'UPCOMING'),el('span',status.completed&&/^final$/i.test(status.shortDetail||status.detail)?'':status.shortDetail||status.detail));
      if(forecast&&teams.every(t=>forecast.scores[t.team.id]!=null))mid.append(el('small',(record.osa?'OSA forecast ':'OSA replay ')+teams.map(t=>forecast.scores[t.team.id]).join(' – ')));
      for(const [i,c] of teams.entries()){
        if(i===1)board.append(mid);
        const side=el('div',null,'gc-side'),logo=el('img');logo.alt='';
        const src=c.team.logos?.[0]?.href||c.team.logo;
        if(src){logo.src=src;side.append(logo)}
        side.append(el('span',c.team.location||c.team.shortDisplayName||c.team.abbreviation),el('strong',status.state==='pre'?'—':c.score));
        board.append(side);
      }
      const nav=el('div',null,'gc-nav');
      for(const page of ['Gamecast','Box Score','Plays','Team Stats'])nav.append(button(page,()=>{state.page=page;redraw();content.scrollTop=0},page===state.page));
      root.append(board,nav);
      if(state.page==='Box Score'){
        const tabs=el('div',null,'gc-nav');
        for(const c of teams)tabs.append(button(c.team.location||c.team.shortDisplayName||c.team.abbreviation,()=>{state.team=String(c.team.id);redraw()},state.team===String(c.team.id)));
        root.append(tabs);
        const group=groups.find(g=>String(g.team.id)===state.team);
        if(group&&gameRows(group,status).length)drawPlayers(group);
        else root.append(el('p','Player stats will appear when ESPN posts the box score.'));
        const full=el('details',null,'gc-full');full.open=!!state.full;full.append(el('summary','Full box score & game details'));
        full.ontoggle=()=>{if(full.isConnected)state.full=full.open;if(full.open&&full.children.length===1)full.append(renderGame(data))};
        root.append(full);
      }else if(state.page==='Team Stats'){
        const list=data.boxscore?.teams||[];
        const names=[...new Set(list.flatMap(t=>(t.statistics||[]).map(s=>s.name)))];
        if(names.length)root.append(table('Team statistics',['Stat',...list.map(t=>t.team.abbreviation)],names.map(n=>[list.flatMap(t=>t.statistics||[]).find(s=>s.name===n)?.label||n,...list.map(t=>t.statistics?.find(s=>s.name===n)?.displayValue??'—')])));
        else root.append(el('p','No team stats available yet.'));
      }else{
        if(state.page==='Gamecast')root.append(el('h3',game.venue?.fullName||data.gameInfo?.venue?.fullName||'Game details'),el('p','Latest plays'));
        if(!plays.length)root.append(el('p','No play-by-play available yet.'));
        for(const play of plays.slice(state.page==='Gamecast'?-6:0).reverse()){
          const line=el('div',null,'gc-play');line.append(el('b',[play.period?.displayValue||play.period?.number,play.clock?.displayValue].filter(Boolean).join(' · ')),el('span',play.text),el('strong',[play.awayScore,play.homeScore].join('–')));root.append(line);
        }
      }
      root.append(el('small','ESPN · '+new Date().toLocaleTimeString()+(status.state==='in'?' · Refreshes every 30 seconds':'')));
      content.scrollTop=old;
    };
    function drawPlayers(group){
      const all=gameRows(group,status),rows=all.filter(r=>!r.dnp),latest=lastStats(plays,rows);
      const labels={starter:['Starters','Bench'],key:['Key players','Other players'],court:['On court','Off court']};
      const sorters=el('div',null,'gc-sort');
      const available={starter:rows.some(r=>r.starter),key:rows.some(r=>r.key),court:rows.filter(r=>r.court).length===5};
      const field=state.sort??(available.court?'court':available.starter?'starter':1);
      const choose=k=>{state.reverse=field===k?!state.reverse:false;state.sort=k;redraw()};
      for(const [k,label] of [['starter','⭐ Starter'],['key','🗝️ Key player'],['court','🟢 On court']]){
        const b=button(label,()=>choose(k),field===k);
        b.disabled=!available[k];b.title=b.disabled?'No confirmed group available':labels[k][0]+' first';
        sorters.append(b);
      }
      root.append(sorters);
      const grid=el('table',null,'gc-grid'),head=grid.createTHead().insertRow(),body=grid.createTBody();
      grid.setAttribute('aria-label',group.team.displayName+' box score');
      for(const [idx,label] of ['Player',...statKeys].entries()){
        const k=idx===0?'name':idx-1,th=el('th'),desc=(k!=='name')!==state.reverse;
        const b=button(label,()=>choose(k),field===k);
        if(field===k)th.setAttribute('aria-sort',desc?'descending':'ascending');
        b.append(el('small',field===k?(desc?' ▼':' ▲'):' ↕'));th.append(b);head.append(th);
      }
      function line(r){
        const row=body.insertRow(),who=row.insertCell(),wrap=el('div',null,'gc-who'),avatar=el('span',null,'gc-avatar');
        const img=el('img');img.alt='';img.loading='lazy';img.onerror=()=>img.remove();
        if(r.photo||/^\d+$/.test(r.id)){img.src=r.photo?.href||r.photo||'https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/'+r.id+'.png';avatar.append(img)}
        if(r.court){const dot=el('i');dot.title='On court';dot.setAttribute('aria-label','On court');avatar.append(dot)}
        const meta=el('div'),name=el('strong',r.short);name.title=r.name;
        name.append(el('small',' '+r.year));
        meta.append(name,el('span',[r.jersey!=null?'#'+r.jersey:'',r.position,r.starter?'⭐':'',r.key?'🗝️':''].filter(Boolean).join(' ')));
        wrap.append(avatar,meta);who.append(wrap);
        r.numbers.forEach((v,i)=>{
          const cell=row.insertCell(),value=el('b',v==null?'—':Math.round(v));
          if(latest[i]===r.id&&v>0){value.className='gc-last';value.title='Latest '+['','scorer','rebound','assist'][i];value.setAttribute('aria-label',value.textContent+' · '+value.title)}
          cell.append(value);
        });
      }
      function sum(label,subset,foot=false,values=totals(subset)){
        const row=(foot?grid.createTFoot():body).insertRow();row.className=foot?'gc-total':'gc-sub';
        row.insertCell().textContent=label;for(const value of values)row.insertCell().textContent=value;
      }
      if(labels[field]&&available[field]){
        for(const flag of state.reverse?[false,true]:[true,false]){
          const subset=rows.filter(r=>r[field]===flag);
          subset.forEach(line);sum(labels[field][flag?0:1]+' ('+subset.length+')',subset);
        }
      }else sortedRows(rows,labels[field]?1:field,state.reverse).forEach(line);
      const aggregate=totals(rows),stat=group.statistics.find(x=>x.athletes?.length);
      const official=statKeys.map((k,i)=>{const v=stat.totals?.[(stat.labels||stat.names||[]).indexOf(k)];return i&&v!=null&&v!==''&&Number.isFinite(+v)?+v:aggregate[i]});
      if(labels[field]&&official.some((v,i)=>v!==aggregate[i]))sum('Team adjustment',[],false,official.map((v,i)=>v-aggregate[i]));
      sum('Team total',rows,true,official);root.append(grid);
      if(Object.keys(latest).length)root.append(el('small','Highlighted totals show the latest scorer, rebounder and assister for this team.'));
      if(!available.court&&status.state==='in')root.append(el('small','Current five not confirmed by ESPN.'));
      if(all.some(r=>r.dnp))root.append(el('small','DNP · '+all.filter(r=>r.dnp).map(r=>r.short).join(', ')));
    }
    redraw();return root;
  }
  async function loadGame(url){
    clearTimeout(refreshTimer);const scroll=content.scrollTop;const id=gameId(url);if(!id)return;const own=++generation;controller?.abort();controller=new AbortController();const local=controller;refresh.disabled=true;
    const note=el('p','Loading ESPN game details…');note.setAttribute('role','status');if(!content.querySelector('.osa-game'))content.replaceChildren(note);
    const directory=window.CBBUI?.loadPlayers?.().catch(()=>null);
    const metrics=window.PlayerMetrics?null:new Promise(resolve=>{const s=el('script');s.src='player-metrics.js';s.onload=()=>resolve(true);s.onerror=()=>resolve(false);document.head.append(s)});
    try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+id,{signal:AbortSignal.any([local.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Feed unavailable');const data=await response.json();if(own!==generation||!panel.open)return;if(String(data.header?.id)!==id)throw Error('Unexpected game');const render=()=>{if(own!==generation||!panel.open)return;const pos=content.scrollTop||scroll;try{content.replaceChildren(gamecast(data,id))}catch(error){console.warn(error);content.replaceChildren(renderGame(data))}content.scrollTop=pos};
      render();if(!window.CBB_PLAYERS||metrics)Promise.all([directory,metrics]).then(([v])=>{if(v)render()});if(data.header?.competitions?.[0]?.status?.type?.state==='in')refreshTimer=setTimeout(()=>{if(panel.open&&own===generation)loadGame(url);},30000);}
    catch{if(own===generation&&panel.open){note.textContent='ESPN game details could not be loaded. Try Refresh box score or Open original. Your OmniStats AI page is still here.';if(!content.querySelector('.osa-game'))content.replaceChildren(note);refreshTimer=setTimeout(()=>{if(panel.open&&own===generation)loadGame(url)},30000);}}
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
