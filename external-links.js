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
  const views=new Map(),statKeys=['MIN','PTS','FG','3PT','FT','REB','AST','TO','STL','BLK','OREB','DREB','PF'];
  const shot=i=>i>=2&&i<=4;
  const normalize=k=>({OR:'OREB',DR:'DREB','3PM':'3PT',TOV:'TO',FOULS:'PF',OFF:'OREB',DEF:'DREB','3P':'3PT'}[String(k).toUpperCase()]||String(k).toUpperCase());
  const stature=h=>Math.floor(h/12)+'-'+Math.round(h%12);
  const showStat=(n,i,tries)=>n==null?'—':shot(i)?n+'-'+tries:Math.round(n);
  const inks=['','#104dc9','#126199','#006b67','#7742ac','#691290','#af4000','#ac253d','#006c53','#3943a0','#682593','#682593','#9e364c'];
  function playerLink(r,team){
    const link=el('a',r.short);
    link.href='player.html?id='+encodeURIComponent(r.id)+'&team='+encodeURIComponent(team);
    link.title=r.name;return link;
  }
  function sizes(list){
    const avg=k=>{const a=list.map(r=>r[k]).filter(Boolean);return a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null};
    const h=avg('height'),w=avg('weight');return [h?stature(h):'',w?w+' lb':''].filter(Boolean).join(' · ');
  }

  function gameRows(group,status){
    const stat=group.statistics?.find(x=>x.athletes?.length);
    if(!stat)return [];
    const labels=(stat.labels||stat.names||[]).map(normalize);
    const live=onCourt(stat.athletes,status),db=window.CBB_PLAYERS;
    const roster=(db?.rosters?.[group.team.id]||[]).map(id=>db.players[id]).filter(Boolean);
    const keys=window.PlayerMetrics?.roles?.(roster)?.keys||new Set();
    const flatten=a=>(a||[]).flatMap(p=>p.items||p.athletes?flatten(p.items||p.athletes):[p]);
    const bio=new Map(flatten(window.CBB_PROFILES?.teams?.[group.team.id]?.roster?.data?.athletes).map(p=>[String(p.id),p]));
    return stat.athletes.map(a=>{
      const t=a.athlete||{},id=String(t.id),p=db?.players?.[id];
      const cls=p?.className||t.experience?.displayValue||t.experience?.abbreviation||'';
      const year=/grad|senior\+|fifth|sixth|sr\+/i.test(cls)?'Sr+':/^(fr|fresh)/i.test(cls)?'Fr':/^so/i.test(cls)?'Soph':/^ju|^jr/i.test(cls)?'Jr':/^se|^sr/i.test(cls)?'Sr':'';
      const name=t.displayName||p?.name||t.shortName||'Player';
      const profile=bio.get(id)||{},height=Number(t.height||profile.height)||null,weight=Number(t.weight||profile.weight)||null,attempts=[];
      const numbers=statKeys.map((k,i)=>{
        const v=a.stats?.[labels.indexOf(k)];
        if(a.didNotPlay||v==null||v==='')return null;
        if(shot(i)){const m=String(v).match(/^(\d+)\s*[-–/]\s*(\d+)$/);if(!m)return null;attempts[i]=+m[2];return +m[1]}
        if(k==='MIN'&&/^\d+:\d+$/.test(v)){const [m,s]=v.split(':');return +m+s/60}
        return Number.isFinite(+v)?+v:null;
      });
      return {id,teamId:String(group.team.id),name,height,weight,attempts,short:t.shortName||name.replace(/^(\S)\S* /,'$1. '),year,jersey:t.jersey??profile.jersey,position:t.position?.abbreviation||p?.position||profile.position?.abbreviation||'—',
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
      const kind=(play.type?.text||'')+' '+txt;

      if(first&&(!play.team?.id||String(play.team.id)===first.teamId)&&/turnover|bad pass|lost ball/i.test(kind)&&!/(team turnover|team shot clock)/i.test(txt))last[7]=first.id;
      if(first&&/foul/i.test(kind)&&!/team foul|technical foul on bench/i.test(txt))last[12]=first.id;
      for(const [word,col] of [['steal',8],['block',9]]){
        const match=txt.match(new RegExp('([^()]+?) '+word+'s?\\b','i'));
        const actor=find(match?.[1])||find(txt.split(new RegExp(word+'(?:ed)? by ','i'))[1])||(/^(steal|block)$/i.test(play.type?.text||'')?first:null);
        if(actor)last[col]=actor.id;
      }
      if(play.scoringPlay&&Number(play.scoreValue??1)>0){
        if(first){
          last[1]=first.id;
          if(/free throw/i.test(kind)||Number(play.scoreValue)===1)last[4]=first.id;
          else{last[2]=first.id;if(Number(play.scoreValue)===3||/three point|3-point/i.test(kind))last[3]=first.id}
        }
        const helper=find(parts[1])||rows.find(r=>r.id===String(play.participants?.[1]?.athlete?.id));
        if(helper&&parts[1])last[6]=helper.id;
      }
      if(first&&/rebound/i.test(play.type?.text||txt)&&!/team rebound/i.test(txt)){last[5]=first.id;if(/offensive/i.test(kind))last[10]=first.id;if(/defensive/i.test(kind))last[11]=first.id}
    }
    return last;
  }
  function sortedRows(rows,field,reverse){
    return rows.slice().sort((a,b)=>{
      if(field==='name')return (reverse?-1:1)*a.name.localeCompare(b.name);
      const val=r=>typeof field==='number'?r.numbers[field]:r[field];
      const x=val(a),y=val(b);
      if(x==null||y==null)return Number(x==null)-Number(y==null);
      return (reverse?-1:1)*(y-x);
    });
  }
  function totals(rows){
    return statKeys.map((_,i)=>{const nums=rows.map(r=>r.numbers[i]).filter(x=>x!=null);return nums.length?Math.round(nums.reduce((a,b)=>a+b,0)):0});
  }

  const probabilities=d=>(d.winprobability||d.winProbability||[]).filter(p=>p.homeWinPercentage!=null&&p.homeWinPercentage>=0&&p.homeWinPercentage<=1);
  const pct=n=>Number((100*n).toFixed(1))+'%';
  function chance(d,teams){
    const series=probabilities(d),p=series.at(-1);
    if(!p||teams.length!==2)return;
    const h=+p.homeWinPercentage,i=h>=.5?1:0,delta=(h-Number(series.at(-2)?.homeWinPercentage))*(i?1:-1);
    const line=el('div','ESPN Win % · '+teams[i].team.abbreviation+' '+pct(i?h:1-h),'osa-chance');
    if(delta)line.append(el('span',delta>0?' ▲':' ▼',delta>0?'osa-up':'osa-down'));
    return line;
  }
  const chances=new Map(),tasks=[];
  let active=0;
  function drain(){
    while(active<3&&tasks.length){
      const [slot,id]=tasks.shift();
      if(!slot.isConnected)continue;
      active++;
      fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+encodeURIComponent(id),{signal:AbortSignal.timeout(9000)})
        .then(r=>r.json()).then(d=>{
          const g=d.header?.competitions?.[0];
          if(g?.status?.type?.state!=='in')return;
          const line=chance(d,g.competitors.slice().sort((a,b)=>Number(a.homeAway==='home')-Number(b.homeAway==='home')));
          if(line){chances.set(id,{at:Date.now(),line});slot.replaceChildren(line.cloneNode(true))}
        }).catch(()=>{}).finally(()=>{active--;drain()});
    }
  }
  window.osaLiveChance=(slot,id)=>{
    const hit=chances.get(id);
    if(hit&&Date.now()-hit.at<30000){slot.append(hit.line.cloneNode(true));return}
    tasks.push([slot,id]);setTimeout(drain,0);
  };
  function comparison(root,list){
    const stats=list.flatMap(t=>t.statistics||[]),names=[...new Set(stats.map(s=>s.name))],wins=[0,0];
    let ties=0;
    if(!names.length)return root.append(el('p','No team stats available yet.'));
    const rows=names.map(n=>{
      const label=stats.find(s=>s.name===n).label||n,values=list.map(t=>t.statistics?.find(s=>s.name===n)?.displayValue??'—');
      const nums=values.map(v=>parseFloat(v)),pair=values.some(v=>/^\d+\s*-\s*\d+$/.test(v));
      const lower=/turnover|foul/i.test(n)&&!/points|offturnover/i.test(n);
      const duplicate=/leadChanges/i.test(n)||/^(teamTurnovers|totalTechnicalFouls)$/i.test(n)||(/^turnovers$/i.test(n)&&names.includes('totalTurnovers'));
      const shot=/freeThrowPct|fieldGoalPct|threePointFieldGoalPct/i.test(n);
      const missing=shot&&list.some(t=>t.statistics?.some(s=>s.name.toLowerCase().startsWith(n.replace(/Pct$/i,'').toLowerCase()+'s')&&/-\s*0$/.test(s.displayValue)));
      if(values.length===2&&!pair&&!duplicate&&!missing&&nums.every(Number.isFinite)){
        if(nums[0]===nums[1])ties++;
        else{
          const i=(nums[0]>nums[1])!==lower?0:1;
          wins[i]++;
          const mark=el('strong','✓ '+values[i],'osa-best');mark.dataset.sortValue=nums[i];values[i]=mark;
        }
      }
      return [label,...values];
    });
    const i=Number(wins[1]>wins[0]);
    if(list.length===2)root.append(el('div',(wins[0]===wins[1]?'Even':list[i].team.abbreviation+' leads')+' '+wins[i]+'–'+wins[1-i]+' · '+ties+' tied','osa-count'));
    root.append(table('Team statistics',['Stat',...list.map(t=>t.team.abbreviation)],rows),el('small','✓ Category leader · Fewer turnovers and fouls win. Shooting splits and duplicate totals are excluded.'));
  }
  function gamecast(data,id,url){
    const game=data.header.competitions[0],status=game.status.type;
    const teams=[...game.competitors].sort((a,b)=>Number(a.homeAway==='home')-Number(b.homeAway==='home'));
    const groups=data.boxscore?.players||[],root=el('section',null,'osa-game');
    const state=views.get(id)||{page:/\/game\/?$|\/game\//.test(url.pathname)?'Gamecast':'Box Score',team:String(teams[0].team.id),sort:null,reverse:false};
    views.set(id,state);
    const button=(label,fn,active=false)=>{const b=el('button',label);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b};
    const plays=(data.plays||[]).slice().sort((a,b)=>Number(a.sequenceNumber??a.id)-Number(b.sequenceNumber??b.id));

    function analytics(){
      const series=probabilities(data),map=new Map(series.map(p=>[String(p.playId),+p.homeWinPercentage]));
      const labels=teams.map(t=>t.team.abbreviation);
      let lead=0,changes=0,run=0,last=0,big=0,best=0,swing=0,prev,score=[0,0];
      const pts=plays.map(p=>{
        const period=Number(p.period?.number)||1,clock=p.clock?.displayValue||'0:00',parts=clock.split(':').map(Number);
        const time=period<=2?period*1200:2400+(period-2)*300;
        const x=time-(parts.length===2?parts[0]*60+parts[1]:parts[0]||0);
        const s=[+(p.awayScore??score[0]),+(p.homeScore??score[1])],diff=s[0]-s[1],sign=Math.sign(diff);
        if(sign&&lead&&sign!==lead)changes++;
        if(sign)lead=sign;
        if(Math.abs(diff)>Math.abs(big))big=diff;
        const gain=s[0]-score[0]-(s[1]-score[1]);
        if(gain){run=Math.sign(gain)===last?run+gain:gain;last=Math.sign(gain);if(Math.abs(run)>Math.abs(best))best=run}
        score=s;
        const h=map.get(String(p.id)),a=h==null?null:1-h;
        if(a!=null){if(prev!=null&&Math.abs(a-prev)>Math.abs(swing))swing=a-prev;prev=a}
        return {x,s,a:a??prev,carried:a==null&&prev!=null,p,clock,period};
      });
      const available=pts.some(t=>t.a!=null),flow=state.flow??!available;
      const box=el('section',null,'osa-trend'),tabs=el('div',null,'gc-nav');
      box.append(el('h3','Probabilities & Game Flow'),tabs);
      for(const [i,name] of ['Win Probability','Game Flow'].entries())tabs.append(button(name,()=>{state.flow=!!i;redraw()},flow===!!i));
      root.append(box);
      if(!pts.length||(!flow&&!available)){box.append(el('p',flow?'Waiting for plays.':'ESPN has not supplied play-by-play probabilities for this game.'));return}
      const end=Math.max(2400,2400+300*(pts.at(-1).period-2)),max=flow?Math.max(80,Math.ceil(Math.max(...score)/20)*20):1;
      const legend=el('div',null,'osa-legend'),canvas=el('canvas'),note=el('div',null,'osa-note'),back=button('‹',()=>show(index-1)),next=button('›',()=>show(index+1)),detail=el('div');
      back.setAttribute('aria-label','Previous play');next.setAttribute('aria-label','Next play');
      canvas.width=680;canvas.height=320;canvas.tabIndex=0;canvas.setAttribute('aria-label','Use left and right arrows to review plays');
      note.append(back,detail,next);
      box.append(legend,canvas,el('small','Drag to review plays · ESPN Analytics'),note);
      const who=v=>v?labels[Number(v<0)]+' '+Math.abs(v):'—';
      box.append(el('p','Largest lead '+who(big)+' · Best run '+who(best)+(best?'–0':'')+(swing?' · Biggest swing '+labels[Number(swing<0)]+' +'+(Math.abs(swing)*100).toFixed(1)+' pp':'')));
      const ctx=canvas.getContext('2d'),X=t=>10+t.x/end*282,Y=v=>137-v/max*125;
      ctx.scale(2,2);
      let index=pts.findIndex(t=>state.review!=null&&String(t.p.id)===state.review);
      function show(k){
        index=Math.max(0,Math.min(k,pts.length-1));
        const t=pts[index];state.review=index===pts.length-1?null:String(t.p.id);
        back.disabled=!index;next.disabled=index===pts.length-1;
        legend.replaceChildren(...labels.map((l,i)=>el('b',l+' '+(flow?t.s[i]:t.a==null?'—':pct(i?1-t.a:t.a)))));
        if(flow)legend.append(el('span',changes+' lead change'+(changes===1?'':'s')));
        detail.replaceChildren(el('b',t.clock+' · '+(t.period<=2?'Half '+t.period:'OT '+(t.period-2))+' · '+labels[0]+' '+t.s.join('–')+' '+labels[1]),el('div',t.p.text||t.p.type?.text||'Play'));
        if(t.a!=null)detail.append(el('strong',(t.carried?'Last reported · ':'')+labels[0]+' '+pct(t.a)+' · '+labels[1]+' '+pct(1-t.a)));
        ctx.clearRect(0,0,340,160);ctx.font='11px system-ui';ctx.fillStyle='#475569';
        for(let i=0;i<=4;i++){const v=max*i/4;ctx.fillText(flow?v:pct(v),298,Y(v)+4);ctx.fillStyle='#dbe4ea';ctx.fillRect(10,Y(v),282,1);ctx.fillStyle='#475569'}
        ctx.fillText('Tip',8,154);ctx.fillText('Half',X({x:1200})-10,154);ctx.fillText('Final',268,154);
        ctx.fillRect(X(t),10,1,128);
        for(let i=0;i<(flow?2:1);i++){
          ctx.strokeStyle=ctx.fillStyle=i?'#be8200':'#103b71';ctx.lineWidth=2;ctx.beginPath();
          let y=flow?137:null;if(flow)ctx.moveTo(10,y);
          for(const q of pts){const v=flow?q.s[i]:q.a;if(v==null)continue;
            if(flow)ctx.lineTo(X(q),y);
            y=Y(v);ctx.lineTo(X(q),y)}
          ctx.stroke();
          if(flow||t.a!=null){ctx.beginPath();ctx.arc(X(t),Y(flow?t.s[i]:t.a),4,0,Math.PI*2);ctx.fill()}
        }
      }
      const drag=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*340/r.width;let k=0;pts.forEach((t,i)=>{if(Math.abs(X(t)-x)<=Math.abs(X(pts[k])-x))k=i});show(k)};
      canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag(e)};
      canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e)};
      canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1))}};
      show(index<0?pts.length-1:index);
    }
    const redraw=()=>{
      const old=content.scrollTop;
      root.replaceChildren();
      const board=el('div',null,'gc-board');
      let record=window.OSABook?.[id]||window.CBBPreferences?.read?.('osa-'+id);
      const forecast=record?.osa||record?.replay;
      const mid=el('div',null,'gc-time');
      mid.append(el('b',status.completed?'FINAL':status.state==='in'?'LIVE':'UPCOMING'),el('span',status.completed&&/^final$/i.test(status.shortDetail||status.detail)?'':status.shortDetail||status.detail));
      if(forecast&&teams.every(t=>forecast.scores[t.team.id]!=null))mid.append(el('small',(record.osa?'OSA forecast ':'OSA replay ')+teams.map(t=>forecast.scores[t.team.id]).join(' – ')));
      if(status.state==='in'){
        const line=chance(data,teams);
        if(line){
          mid.append(line);
          const h=+probabilities(data).at(-1).homeWinPercentage;
          const split=el('div',null,'osa-split'),bar=el('div');
          bar.style.background='linear-gradient(to right,#153764 '+(100-h*100)+'%,#efb400 0)';
          split.append(el('span',pct(1-h)),bar,el('span',pct(h)));
          board._split=split;
        }
      }
      for(const [i,c] of teams.entries()){
        if(i===1)board.append(mid);
        const side=el('div',null,'gc-side'),logo=el('img');logo.alt='';
        const src=c.team.logos?.[0]?.href||c.team.logo;
        if(src){logo.src=src;side.append(logo)}
        side.append(el('span',c.team.location||c.team.shortDisplayName||c.team.abbreviation),el('strong',status.state==='pre'?'—':c.score));
        board.append(side);
      }
      const nav=el('div',null,'gc-nav');
      for(const page of ['Gamecast','Box Score','Plays','Team Stats','Leaders'])nav.append(button(page,()=>{state.page=page;redraw();content.scrollTop=0},page===state.page));
      root.append(board);if(board._split)root.append(board._split);root.append(nav);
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
      }else if(state.page==='Leaders'){drawLeaders()}else if(state.page==='Team Stats'){
        comparison(root,teams.map(c=>data.boxscore?.teams?.find(t=>String(t.team.id)===String(c.team.id))).filter(Boolean));
      }else{
        if(state.page==='Gamecast')analytics();
        if(state.page==='Gamecast')root.append(el('h3',game.venue?.fullName||data.gameInfo?.venue?.fullName||'Game details'),el('p','Latest plays'));
        if(!plays.length)root.append(el('p','No play-by-play available yet.'));
        for(const play of plays.slice(state.page==='Gamecast'?-6:0).reverse()){
          const line=el('div',null,'gc-play');line.append(el('b',[play.period?.displayValue||play.period?.number,play.clock?.displayValue].filter(Boolean).join(' · ')),el('span',play.text),el('strong',[play.awayScore,play.homeScore].join('–')));root.append(line);
        }
      }
      root.append(el('small','ESPN · '+new Date().toLocaleTimeString()+(status.state==='in'?' · Refreshes every 30 seconds':'')));
      content.scrollTop=old;
    };
    function drawLeaders(){
      const box=el('div',null,'gc-leaders');
      box.append(el('h3','Game Leaders'));
      const sides=teams.map(c=>{
        const group=groups.find(g=>String(g.team.id)===String(c.team.id));
        const rows=group?gameRows(group,status).filter(r=>!r.dnp):[];
        return {team:c.team,rows,last:lastStats(plays,rows)};
      });
      const top=el('div',null,'gl-row');
      top.append(el('strong',sides[0].team.abbreviation),el('span',''),el('strong',sides[1].team.abbreviation));box.append(top);
      for(const [i,title] of [[1,'Points'],[5,'Rebounds'],[6,'Assists'],[3,'3PT Made'],[9,'Blocks'],[7,'Turnovers'],[8,'Steals']]){
        const line=el('div',null,'gl-row');
        sides.forEach(({team,rows,last},j)=>{
          if(j)line.append(el('b',title));
          const cell=el('div',null,'gl-side'),best=sortedRows(rows,i,false)[0]?.numbers[i];
          const tied=rows.filter(r=>r.numbers[i]===best&&best>0);
          const r=tied.find(x=>last[i]===x.id)||tied[0];
          if(!r)cell.append(el('span',best===0?'None':'—'));
          else{
            const face=el('img');face.alt='';face.src=r.photo?.href||r.photo||'https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/'+r.id+'.png';face.onerror=()=>face.remove();
            const n=el('strong',best);
            if(last[i]===r.id){n.className='gc-last';n.style.setProperty('--stat',inks[i]);n.title='Most recent '+title}
            const row=el('div',null,'gl-value');row.append(face,n);
            const link=playerLink(r,team.id);if(r.jersey!=null)link.append(el('small',' #'+r.jersey));
            const v=k=>showStat(r.numbers[k],k,r.attempts[k]);
            const extra={1:v(2)+' FG · '+v(4)+' FT',5:v(10)+' OFF · '+v(11)+' DEF',6:v(7)+' TO',3:v(3)+' · '+Math.round(best*100/r.attempts[3])+'%',9:v(0)+' MIN',7:v(6)+' AST',8:v(0)+' MIN'};
            cell.append(row,link,el('small',extra[i]));
            if(tied.length>1){
              const ties=el('details');ties.append(el('summary','+'+(tied.length-1)+' tied'));
              for(const p of tied)if(p!==r)ties.append(playerLink(p,team.id));cell.append(ties);
            }
          }
          line.append(cell);
        });box.append(line);
      }
      root.append(box);
    }
    function drawPlayers(group){
      const all=gameRows(group,status),rows=all.filter(r=>!r.dnp),latest=lastStats(plays,rows);
      const labels={starter:['Starters','Bench'],key:['Key players','Other players'],court:['On court','Off court']};
      const sorters=el('div',null,'gc-sort');
      const available={height:rows.some(r=>r.height),pos:rows.some(r=>r.position!=='—'),starter:rows.some(r=>r.starter),key:rows.some(r=>r.key),court:rows.filter(r=>r.court).length===5};
      const field=state.sort??(available.court?'court':available.starter?'starter':1);
      const choose=k=>{state.reverse=field===k?!state.reverse:false;state.sort=k;redraw()};
      for(const [k,label] of [['starter','⭐ Start'],['key','🗝️ Key'],['court','🟢 Court'],['pos','POS'],['height','HT']]){
        const b=button(label+(field===k&&['height','pos'].includes(k)?(state.reverse?' ↑':' ↓'):''),()=>choose(k),field===k);
        b.disabled=!available[k];b.title=b.disabled?'No confirmed group available':k==='height'?'Height':k==='pos'?'Position':labels[k][0]+' first';
        sorters.append(b);
      }
      root.append(sorters);
      const grid=el('table',null,'gc-grid'),head=grid.createTHead().insertRow(),body=grid.createTBody();
      grid.setAttribute('aria-label',group.team.displayName+' box score');
      for(const [idx,label] of ['Player',...statKeys].entries()){
        const k=idx===0?'name':idx-1,th=el('th'),desc=(k!=='name')!==state.reverse;
        const b=button(label,()=>choose(k),field===k);if(inks[k])th.style.setProperty('--stat',inks[k]);
        if(field===k)th.setAttribute('aria-sort',desc?'descending':'ascending');
        b.append(el('small',field===k?(desc?' ▼':' ▲'):' ↕'));th.append(b);head.append(th);
      }
      function line(r){
        const row=body.insertRow(),who=row.insertCell(),wrap=el('div',null,'gc-who'),avatar=el('span',null,'gc-avatar');
        const img=el('img');img.alt='';img.loading='lazy';img.onerror=()=>img.remove();
        if(r.photo||/^\d+$/.test(r.id)){img.src=r.photo?.href||r.photo||'https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/'+r.id+'.png';avatar.append(img)}
        if(r.court){const dot=el('i');dot.title='On court';dot.setAttribute('aria-label','On court');avatar.append(dot)}
        const meta=el('div'),name=playerLink(r,group.team.id);name.title=r.name;
        name.append(el('small',' '+r.year+(r.starter?' ⭐':'')+(r.key?' 🗝️':'')));
        meta.append(name,el('span',[r.jersey!=null?'#'+r.jersey:'',[r.height?stature(r.height):'',r.weight].filter(Boolean).join(', '),r.position].filter(Boolean).join(' ')));
        wrap.append(avatar,meta);who.append(wrap);
        r.numbers.forEach((v,i)=>{
          const cell=row.insertCell(),value=el('b',showStat(v,i,r.attempts[i]));if(inks[i])cell.style.setProperty('--stat',inks[i]);
          if(latest[i]===r.id&&v>0){value.className='gc-last';value.title='Latest '+statKeys[i];value.setAttribute('aria-label',value.textContent+' · '+value.title)}
          cell.append(value);
        });
      }
      function sum(label,subset,foot=false,values=totals(subset)){
        const row=(foot?grid.createTFoot():body).insertRow();row.className=foot?'gc-total':'gc-sub';
        const caption=row.insertCell();caption.textContent=label;
        if(subset.length&&sizes(subset))caption.append(el('small','Avg '+sizes(subset)));
        values.forEach((v,i)=>{
          const tries=subset.reduce((n,r)=>n+(r.attempts[i]||0),0);
          const missing=subset.length&&subset.every(r=>r.numbers[i]==null);
          row.insertCell().textContent=missing?'—':!subset.length&&shot(i)?'—':showStat(v,i,tries);
        });
      }
      if(field==='pos'){
        const bucket=r=>/^(PG|SG|G)/i.test(r.position)?'Guards':/^(PF|SF|F)/i.test(r.position)?'Forwards':/^C/i.test(r.position)?'Centers':'Other';
        const order=['Guards','Forwards','Centers','Other'];
        for(const label of state.reverse?order.reverse():order){
          const subset=rows.filter(r=>bucket(r)===label);
          if(subset.length){subset.forEach(line);sum(label+' ('+subset.length+')',subset)}
        }
      }else if(labels[field]&&available[field]){
        for(const flag of state.reverse?[false,true]:[true,false]){
          const subset=rows.filter(r=>r[field]===flag);
          subset.forEach(line);sum(labels[field][flag?0:1]+' ('+subset.length+')',subset);
        }
      }else sortedRows(rows,labels[field]?1:field,state.reverse).forEach(line);
      const aggregate=totals(rows),stat=group.statistics.find(x=>x.athletes?.length);
      const official=statKeys.map((k,i)=>{const v=stat.totals?.[(stat.labels||stat.names||[]).map(normalize).indexOf(k)];return i&&v!=null&&v!==''&&Number.isFinite(+v)?+v:aggregate[i]});
      if((labels[field]||field==='pos')&&official.some((v,i)=>v!==aggregate[i]))sum('Team adjustment',[],false,official.map((v,i)=>v-aggregate[i]));
      sum('Team total',rows,true,official);const wrap=el('div',null,'gc-slide');wrap.tabIndex=0;wrap.setAttribute('aria-label','Swipe stats left or right. Player names stay fixed.');
      wrap.append(grid);root.append(wrap);
      wrap.onscroll=()=>{if(wrap.isConnected)state.offset=wrap.scrollLeft};
      requestAnimationFrame(()=>{if(wrap.isConnected)wrap.scrollLeft=state.offset||0});
      if(Object.keys(latest).length)root.append(el('small','Swipe for more stats ↔ · Color marks the latest play in each category.'));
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
    try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+id,{signal:AbortSignal.any([local.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Feed unavailable');const data=await response.json();if(own!==generation||!panel.open)return;if(String(data.header?.id)!==id)throw Error('Unexpected game');const render=()=>{if(own!==generation||!panel.open)return;const pos=content.scrollTop||scroll;try{content.replaceChildren(gamecast(data,id,url))}catch(error){console.warn(error);content.replaceChildren(renderGame(data))}content.scrollTop=pos};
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
