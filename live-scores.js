/* ESPN scoreboard snapshots. All clocks and date navigation use Eastern time. */
(() => {
  'use strict';
  const U=CBBUI,zone='America/New_York',section=U.el('section'),title=U.el('h2','Live scoreboard'),tools=U.el('div',null,'directory-tools'),cards=U.el('div',null,'live-score-grid'),status=U.el('p',null,'note'),pause=U.el('button','Pause updates'),refresh=U.el('button','Refresh now');
  section.id='live-scoreboard';
  const search=document.getElementById('directory-search'),conf=document.getElementById('directory-conf'),date=document.getElementById('score-date');
  const dayOf=now=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const shift=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  const dateLabel=(day,options)=>new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...options});
  const clock=U.el('p',null,'score-clock'),countdown=U.el('span'),dateNav=U.el('nav',null,'score-date-nav'),days=U.el('div',null,'score-days'),prev=U.el('button','‹'),next=U.el('button','›'),today=U.el('button','Today'),selected=U.el('h3'),totals=U.el('div',null,'score-totals');
  dateNav.setAttribute('aria-label','Scoreboard dates');prev.setAttribute('aria-label','Previous day');next.setAttribute('aria-label','Next day');dateNav.append(prev,days,next,today,date.closest('label'));date.setAttribute('aria-label','Choose scoreboard date');
  const top=U.el('input'),fav=U.el('input'),source=U.el('select');top.type=fav.type='checkbox';top.id='live-top25';fav.id='live-favorites';source.id='live-rank-source';source.add(new Option('ESPN Top 25','espn'));source.add(new Option('KenPom Top 25','kenpom'));
  for(const [input,text] of [[top,'Top 25 only'],[fav,'Favorite teams']]){const l=U.el('label',null,'live-checkbox');l.append(input,document.createTextNode(text));tools.append(l);}
  const sourceLabel=U.el('label','Top 25 source');sourceLabel.append(source);tools.insertBefore(sourceLabel,tools.children[1]);tools.append(pause,refresh,countdown);countdown.id='score-countdown';
  status.setAttribute('role','status');const shared=document.querySelector('#directory .directory-tools');section.append(title,clock,dateNav,shared,tools,selected,totals,status,cards);document.getElementById('directory').before(section);document.querySelector('#directory h2').textContent='Collected season results';
  let events=[],timer,paused=false,busy=false,updated=null,failed=false,generation=0,nextAt=null,controller;
  const teamFor=c=>CBB_DATA.teams.find(t=>String(t.id)===String(c.team.id));
  const type=e=>e.status?.type||e.competitions?.[0]?.status?.type||{};
  const state=e=>{const t=type(e);if(/postpon|cancel|suspend|delay/i.test(t.name||''))return 'other';return t.completed?'final':t.state==='in'?'live':t.state==='pre'?'upcoming':'other';};
  const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null;}catch{return null;}};
  const nav=document.querySelector('.cbb-global'),side=document.querySelector('#cbb-navigation');
  if(nav&&side){
    const mobile=matchMedia('(max-width:760px)'),marker=document.createComment('scores navigation');
    nav.before(marker);
    const placeNav=()=>mobile.matches?side.prepend(nav):marker.after(nav);
    mobile.addEventListener('change',placeNav);placeNav();
  }
  title.textContent='Scores';
  section.classList.add('osa-board');
  const prefs=CBBPreferences, settings=prefs.read('osa-view')||{};
  top.checked=!!settings.top;fav.checked=!!settings.fav;source.value=settings.source||'espn';
  top.setAttribute('role','switch');
  const modes=U.el('div',null,'osa-modes'),filters=U.el('button','Filters'),more=U.el('div',null,'osa-more'),updates=U.el('div',null,'osa-updates');
  const view=U.el('div',null,'osa-view');
  for(const mode of ['Compact','Expanded']){
    const b=U.el('button',mode);
    b.onclick=()=>{section.dataset.view=mode;for(const n of view.children)n.setAttribute('aria-pressed',String(n===b));save()};
    view.append(b);
  }
  function save(){prefs.save('osa-view',{mode:section.dataset.view,top:top.checked,fav:fav.checked,source:source.value})}
  const initial=settings.mode||(matchMedia('(max-width:700px)').matches?'Compact':'Expanded');
  view.children[initial==='Expanded'?1:0].click();
  for(const n of [fav,top,source])n.addEventListener('change',save);
  more.append(conf.closest('label'),sourceLabel,fav.closest('label'));
  modes.append(top.closest('label'),view);updates.append(pause,refresh,countdown);
  shared.append(filters,more);tools.append(modes,updates);section.insertBefore(selected,dateNav);section.append(status);
  filters.setAttribute('aria-expanded','false');
  filters.onclick=()=>filters.setAttribute('aria-expanded',String(more.classList.toggle('open')));
  let sx;
  days.addEventListener('touchstart',e=>sx=e.touches[0].clientX,{passive:true});
  days.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>60)choose(shift(date.value,dx>0?-7:7))});
  let calculate,prior,priorDay,phaseFilter='';
  function estimate(game,day){
    if(day!==priorDay){
      prior=OSA.model({...CBB_DATA,data:CBB_DATA.data.filter(row=>row[1]<day)},null);
      priorDay=day;
    }
    return prior(game);
  }
  const cache=new Map(),pending=new Set(),queue=[];
  let running=0;
  function pump(){
    while(running<3&&queue.length){
      const [e,g,p,slot]=queue.shift();
      if(!slot.isConnected){pending.delete(e.id);continue}
      running++;
      fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event='+encodeURIComponent(e.id),{signal:AbortSignal.timeout(8000)})
        .then(r=>r.json()).then(d=>{
          if(Date.now()>=Date.parse(e.date)||(d.header?.competitions?.[0]?.status?.type?.state||'pre')!=='pre')return;
          const a=OSA.analytics(g,d.predictor);
          if(a){p.espn=a;p.at=Date.now();prefs.save('osa-'+e.id,p);bar(slot,g,a)}
        }).catch(()=>{}).finally(()=>{running--;pump()});
    }
  }
  function bar(slot,g,a){
    const [x,y]=[...g.competitors].sort((a,b)=>Number(a.homeAway==='home')-Number(b.homeAway==='home'));
    if(!x||!y||a.pct[x.team.id]==null||a.pct[y.team.id]==null)return;
    const label=c=>c.team.abbreviation+' '+a.pct[c.team.id].toFixed(1)+'%';
    const strip=U.el('i'),color=(c,f)=>/^[a-f0-9]{6}$/i.test(c.team.color)?'#'+c.team.color:f;
    strip.style.background='linear-gradient(to right,'+color(x,'#097868')+' '+a.pct[x.team.id]+'%,'+color(y,'#142c49')+' 0)';
    slot.replaceChildren(label(x),strip,label(y),U.el('small','ESPN Analytics'));
  }
  const expandedPicks=new Set();
  function historyPanel(e,g,p,archive){
    const panel=U.el('details',null,'pick-history');
    panel.append(U.el('summary','Pregame picks'));
    panel.open=expandedPicks.has(e.id);
    panel.ontoggle=()=>{if(panel.isConnected)panel.open?expandedPicks.add(e.id):expandedPicks.delete(e.id)};
    const teams=[...g.competitors].sort((a,b)=>Number(a.homeAway==='home')-Number(b.homeAway==='home'));
    const abbr=c=>c.team.abbreviation||c.team.displayName;
    for(const [k,label] of [['dk','DraftKings'],['osa','OSA'],['espn','ESPN Analytics']]){
      const pick=p[k],team=teams.find(c=>String(c.team.id)===pick?.pick);
      const row=U.el('div');row.append(U.el('strong',label));
      let line='Unavailable';
      if(pick){
        const n=OSA.grade(g,pick);
        const parts=[];
        if(k==='osa')parts.push(teams.map(c=>abbr(c)+' '+pick.scores[c.team.id]).join(' – '));
        if(k==='espn')parts.push(teams.map(c=>abbr(c)+' '+pick.pct[c.team.id].toFixed(1)+'%').join(' / '));
        if(k!=='espn'&&team)parts.push(abbr(team)+' −'+pick.line.toFixed(1));
        if(k==='dk'&&Number.isFinite(pick.total))parts.push('Total '+pick.total);
        if(pick===archive?.replay||k==='osa'&&p.rebuilt)parts.push('Reconstructed estimate · excluded from accuracy');
        else if(team){
          if(pick===archive?.closing)parts.push('Closing line');
          parts.push(n?'Winner correct':'Winner missed');
          if(k!=='espn'){
            const diff=Number(team.score)-Number(teams.find(c=>c!==team).score);
            parts.push(diff===pick.line?'Push':n===2?'Covered':'Did not cover');
          }
        }else parts.push('No favorite');
        line=parts.join(' · ');
      }
      row.append(U.el('span',line));panel.append(row);
    }
    if(p.at)panel.append(U.el('small','Last pregame snapshot · '+new Date(p.at).toLocaleString('en-US',{timeZone:zone})+' ET'));
    return panel;
  }
  function predictions(e,g,card,header){
    const key='osa-'+e.id,tip=Date.parse(e.date),saved=[window.OSABook?.[e.id],cache.get(e.id),prefs.read(key)].filter(p=>p?.at<tip).sort((a,b)=>a.at-b.at);
    const p=Object.assign({},...saved);
    const official=window.OSABook?.[e.id];
    if(official?.at<tip&&state(e)!=='upcoming')Object.assign(p,official);
    if(state(e)==='upcoming'&&Date.now()<tip){
      try{calculate??=OSA.model(CBB_DATA,window.CBB_PROFILES);p.osa=calculate(g)||p.osa}catch{}
      p.dk=OSA.draft(g)||p.dk;p.at=Date.now();cache.set(e.id,p);prefs.save(key,p);
    }
    const archive=window.OSABook?.[e.id];
    if(state(e)==='final'){
      const replay=!p.osa&&archive?.replay;
      p.osa??=archive?.replay;
      p.dk??=archive?.closing;
      p.espn??=archive?.predictor;
      const details=[];
      const awards=U.el('div',null,'result-awards');header.append(awards);
      for(const [k,icon,name] of [['dk','👑','DraftKings'],['osa','🏀','OSA'],['espn','ESPN','ESPN Analytics']]){
        const n=OSA.grade(g,p[k]);
        const label=k==='espn'?'ESPN':name;
        if(!p[k]?.pick){details.push(label+' unavailable');continue}
        if(!n){details.push(label+' missed');continue}
        const b=U.el('button',icon.repeat(n)+(k==='osa'&&replay?'*':''),'award '+k);
        const winner=g.competitors.find(c=>String(c.team.id)===p[k].pick);
        b.title=name+(k==='osa'&&replay?' replay from 8:16 AM ET':k==='dk'&&p.dk===archive?.closing?' closing line':'')+' · '+winner.team.displayName+(k==='espn'?' '+p[k].pct[p[k].pick].toFixed(1)+'%':' −'+p[k].line.toFixed(1))+' · '+(n===2?'Winner and cover':'Winner');
        b.setAttribute('aria-label',b.title);b.onclick=()=>{const info=card.querySelector('.award-info');if(info)info.remove();if(info?.textContent!==b.title)header.after(U.el('small',b.title,'award-info'))};
        awards.append(b);
      }
      if(replay)details.unshift('* OSA replay · Dec 23, 8:16 AM ET data');
      if(details.length)card.dataset.awardDetails=details.join(' · ');
    }
    if(state(e)==='live'&&!p.osa&&archive?.replay){p.osa=archive.replay;p.rebuilt=true}
    if(['live','final'].includes(state(e))&&!p.osa){
      try{p.osa=estimate(g,dayOf(new Date(e.date)));p.rebuilt=!!p.osa}catch{}
    }
    return p;
  }
  function pregame(e,g,p,card){
    const slot=U.el('div',null,'osa-bar');card.append(slot);
    if(p.espn)bar(slot,g,p.espn);
    else if(!pending.has(e.id)&&Date.now()<Date.parse(e.date)){pending.add(e.id);queue.push([e,g,p,slot]);queueMicrotask(pump)}
    const o=g.odds?.find(o=>/draftkings/i.test(o.provider?.name||o.provider?.displayName))||g.odds?.[0];
    const footer=U.el('div',null,'score-odds');
    if(o?.details||Number.isFinite(o?.overUnder))footer.append(U.el('span',[o.provider?.displayName||o.provider?.name,o.details,Number.isFinite(o.overUnder)?'Total '+o.overUnder:null].filter(Boolean).join(' · ')));
    const pick=g.competitors.find(c=>String(c.team.id)===p.osa?.pick);
    if(pick)footer.append(U.el('strong','OSA '+pick.team.abbreviation+' −'+p.osa.line.toFixed(1)));
    if(footer.children.length)card.append(footer);
  }

  function tick(){clock.textContent=updated?'Updated '+updated.toLocaleTimeString('en-US',{timeZone:zone})+' ET':'Checking scores…';countdown.textContent=busy?'Refreshing…':paused?'Auto-refresh paused':document.hidden?'Updates paused while tab is hidden':nextAt?'Refresh in '+Math.max(0,Math.ceil((nextAt-Date.now())/1000))+'s':'Refresh not scheduled';}
  function dates(){days.replaceChildren();for(let i=-3;i<=3;i++){const value=shift(date.value,i),b=U.el('button');b.type='button';b.append(U.el('span',dateLabel(value,{weekday:'short'})),U.el('strong',dateLabel(value,{day:'numeric'})));b.title=dateLabel(value,{weekday:'long',month:'long',day:'numeric',year:'numeric'});if(i===0)b.setAttribute('aria-current','date');b.onclick=()=>choose(value);days.append(b);}selected.textContent=dateLabel(date.value,{weekday:'long',month:'short',day:'numeric',year:'numeric'})+' · ET';}
  function choose(value){const restore=days.contains(document.activeElement);date.value=value;date.dispatchEvent(new Event('input',{bubbles:true}));if(restore)days.querySelector('[aria-current=date]')?.focus({preventScroll:true});}
  prev.onclick=()=>choose(shift(date.value,-1));next.onclick=()=>choose(shift(date.value,1));today.onclick=()=>choose(dayOf(new Date()));
  function draw(){
    cards.replaceChildren();const favorites=new Set(CBBPreferences.read('cbb.favorites')||[]);
    const visible=events.filter(e=>{const competitors=e.competitions?.[0]?.competitors||[];return (!top.checked||competitors.some(c=>{const n=source.value==='kenpom'?teamFor(c)?.rank:c.curatedRank?.current;return Number.isFinite(n)&&n>=1&&n<=25;}))&&(!fav.checked||competitors.some(c=>favorites.has(String(c.team.id))))&&(!conf.value||competitors.some(c=>teamFor(c)?.conf===conf.value))&&competitors.some(c=>(c.team.displayName||'').toLowerCase().includes(search.value.toLowerCase()));});
    const counts={live:0,final:0,upcoming:0,other:0};visible.forEach(e=>counts[state(e)]++);totals.replaceChildren();
    for(const [label,count] of [['Games',visible.length],['Live now',counts.live],['Final',counts.final],['Upcoming',counts.upcoming],...(counts.other?[['Delayed / other',counts.other]]:[])]){const box=U.el('button',null,'score-total');
      const phase=({'Live now':'live',Final:'final',Upcoming:'upcoming','Delayed / other':'other'})[label]||'';
      box.setAttribute('aria-pressed',String(phaseFilter===phase));box.onclick=()=>{phaseFilter=phaseFilter===phase?'':phase;draw()};box.append(U.el('span',label),U.el('strong',updated?String(count):'—'));totals.append(box);}
    visible.sort((a,b)=>({live:0,upcoming:1,final:2,other:3}[state(a)]-{live:0,upcoming:1,final:2,other:3}[state(b)])||(a.date||'').localeCompare(b.date||''));
    for(const e of visible){
      if(phaseFilter&&state(e)!==phaseFilter)continue;
      const competition=e.competitions?.[0]||{},card=U.el('article',null,'live-score-card'),complete=type(e).completed,header=U.el('div',null,'score-card-heading');card.dataset.gameId=e.id;
      const start=Number.isFinite(Date.parse(e.date))?new Date(e.date).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'})+' ET':null;
      if(state(e)==='live')header.append(U.el('b','LIVE','live-tag'));
      header.append(U.el('strong',state(e)==='upcoming'?(start||'Scheduled'):type(e).shortDetail||type(e).description||'Status unavailable'));
      const p=predictions(e,competition,card,header);card.dataset.phase=state(e);
      if(state(e)==='live'){
        const slot=U.el('div',null,'osa-slot');header.append(slot);
        setTimeout(()=>window.osaLiveChance?.(slot,e.id),0);
      }
      const channels=[...new Set((competition.broadcasts||[]).flatMap(b=>b.names||[]).concat((competition.geoBroadcasts||[]).map(b=>b.media?.shortName).filter(Boolean)))];if(channels.length)header.append(U.el('span',channels.join(' · ')));card.append(header);
      const teams=U.el('div',null,'score-card-teams');
      for(const c of [...(competition.competitors||[])].sort((a,b)=>(a.homeAway==='home'?1:0)-(b.homeAway==='home'?1:0))){
        const row=U.el('div',null,'live-score-team'),t=teamFor(c),info=U.el('div',null,'score-team-info'),name=t?U.teamLink(t):U.el('span',c.team.displayName);name.classList.add('score-team-name');
        const logo=safeURL(c.team.logo);if(logo){const img=U.el('img');img.src=logo;img.alt='';img.width=img.height=28;img.loading='lazy';img.onerror=()=>img.remove();row.append(img);}
        if(Number.isFinite(t?.rank)){const rank=U.el('span','#'+t.rank+' ','live-kenpom');rank.title='KenPom rank · collected snapshot';rank.setAttribute('aria-label','KenPom rank '+t.rank);name.prepend(rank);}info.append(name);
        const records=c.records||[],overall=records.find(r=>r.type==='total'||r.name==='overall'),place=competition.neutralSite?'Neutral':c.homeAway==='home'?'Home':c.homeAway==='away'?'Away':null,split=records.find(r=>r.type===(c.homeAway==='home'?'home':'road'));const facts=[];if(overall?.summary)facts.push(overall.summary+' overall');if(place)facts.push((!competition.neutralSite&&split?.summary?split.summary+' ':'')+place);if(c.curatedRank?.current>=1&&c.curatedRank.current<=25)facts.push('ESPN #'+c.curatedRank.current);if(facts.length)info.append(U.el('p',facts.join(' · '),'score-team-record'));
        if(t){const links=U.el('div',null,'score-team-links');for(const [label,tab] of [['Roster','roster'],['Stats','stats'],['Schedule','schedule']]){const a=U.el('a',label);a.href='team.html?id='+encodeURIComponent(t.id)+'#'+tab;a.setAttribute('aria-label',t.name+' '+label);links.append(a);}info.append(links);}
        const outcome=complete&&typeof c.winner==='boolean'?(c.winner?'W':'L'):'';row.append(info);
        if(state(e)!=='upcoming'){
          const actual=U.el('strong',(outcome?outcome+' ':'')+(c.score??'—'),outcome==='W'?'result-win':outcome==='L'?'result-loss':'');
          if(['live','final'].includes(state(e))&&!teams.children.length)actual.prepend(U.el('small',complete?'Final':'Live'));
          row.append(actual);
        }
        if(['upcoming','live','final'].includes(state(e))&&p.osa?.scores?.[c.team.id]!=null){
          const forecast=U.el('strong',String(p.osa.scores[c.team.id]),'osa-points');
          if(!teams.children.length)forecast.prepend(U.el('small',p.rebuilt?'OSA est.':'OSA forecast'));
          row.append(forecast);
        }
        teams.append(row);
      }card.append(teams);
      if(p.rebuilt)card.append(U.el('small','OSA estimate · Prior games only. No saved pregame pick.','osa-note'));
      else if(['live','final','upcoming'].includes(state(e))&&!p.osa)card.append(U.el('small','OSA forecast unavailable · Insufficient team data','osa-note'));
      if(card.dataset.awardDetails)card.append(U.el('small',card.dataset.awardDetails,'osa-note'));
      const venue=competition.venue;if(venue?.fullName){const location=[venue.address?.city,venue.address?.state||venue.address?.country].filter(Boolean).join(', ');card.append(U.el('p',venue.fullName+(location?' · '+location:''),'score-venue'));}
      if(state(e)==='upcoming')pregame(e,competition,p,card);
      const link=e.links?.find(l=>l.rel?.includes(complete?'boxscore':'live')&&/^https:\/\/(www\.)?espn\.com\//.test(l.href));if(link||/^\d+$/.test(String(e.id))){const a=U.el('a',complete?'Box score':'Gamecast','gc-open');a.href=link?.href||'https://www.espn.com/mens-college-basketball/game/_/gameId/'+e.id;card.append(a);}const pair=(competition.competitors||[]).map(teamFor);
      if(pair.length===2&&pair.every(t=>t?.id!=null)&&String(pair[0].id)!==String(pair[1].id)){
        const home=competition.neutralSite?null:competition.competitors.find(c=>c.homeAway==='home');
        const href='head-to-head.html?teams='+pair.map(t=>encodeURIComponent(t.id)).join(',')+(home?'&home='+encodeURIComponent(home.team.id):'')+'#comparison';
        const compare=U.el('a','Compare teams','score-compare-link');compare.href=href;compare.setAttribute('aria-label','Compare teams: '+pair.map(t=>t.name).join(' and '));card.append(compare);
        card.title='Double-click this card to compare both teams';
        card.addEventListener('dblclick',event=>{if(event.target.closest('a,button,input,select,textarea,summary'))return;event.preventDefault();location.assign(href);});
      }
      if(state(e)==='final')card.append(historyPanel(e,competition,p,window.OSABook?.[e.id]));
      cards.append(card);
    }
    if(phaseFilter&&!cards.children.length)cards.append(U.el("p","No matching games. Select Games to see all."));else if(!cards.children.length)cards.append(U.el('p',busy?'Loading games…':failed&&!updated?'Scores unavailable. Try Refresh now.':events.length?'No games match these filters.':'No games returned for this date.'));
    status.textContent=(failed?'Live feed unavailable; displayed scores may be stale. ':'')+(updated?'Last checked '+updated.toLocaleTimeString('en-US',{timeZone:zone})+' ET. ':'')+visible.length+' games matching filters · ESPN feed · KenPom ranks from collected snapshot · '+(paused?'Updates paused.':'Updates every 90 seconds during games, otherwise every 5 minutes.');tick();
  }
  function schedule(){clearTimeout(timer);nextAt=null;if(!paused&&!document.hidden){const delay=events.some(e=>state(e)==='live')?90000:300000;nextAt=Date.now()+delay;timer=setTimeout(load,delay);}tick();}
  async function load(){
    clearTimeout(timer);nextAt=null;if(document.hidden){tick();return;}controller?.abort();controller=new AbortController();const own=++generation;busy=true;refresh.disabled=true;tick();
    try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?groups=50&limit=500&dates='+date.value.replaceAll('-',''),{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Feed failed');const data=await response.json();if(!Array.isArray(data.events))throw Error('Invalid feed');if(own!==generation)return;events=data.events;updated=new Date();failed=false;}
    catch{if(own===generation)failed=true;}
    finally{if(own===generation){busy=false;refresh.disabled=false;draw();schedule();}}
  }
  pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Resume updates':'Pause updates';pause.setAttribute('aria-pressed',String(paused));clearTimeout(timer);nextAt=null;draw();if(!paused)load();};refresh.onclick=load;
  [search,conf,top,fav,source].forEach(n=>n.addEventListener('input',draw));date.addEventListener('input',()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date.value)){choose(dayOf(new Date()));return;}phaseFilter="";events=[];updated=null;failed=false;dates();draw();load();});
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);nextAt=null;if(!document.hidden&&!paused)load();else tick();});
  date.value=dayOf(new Date());date.dispatchEvent(new Event('input',{bubbles:true}));setInterval(tick,1000);
})();

