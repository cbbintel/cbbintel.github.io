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
  function tick(){clock.textContent='Today · '+new Date().toLocaleString('en-US',{timeZone:zone,dateStyle:'full',timeStyle:'medium'})+' ET';countdown.textContent=busy?'Refreshing…':paused?'Auto-refresh paused':document.hidden?'Updates paused while tab is hidden':nextAt?'Next refresh in '+Math.max(0,Math.ceil((nextAt-Date.now())/1000))+'s':'Refresh not scheduled';}
  function dates(){days.replaceChildren();for(let i=-3;i<=3;i++){const value=shift(date.value,i),b=U.el('button');b.type='button';b.append(U.el('span',dateLabel(value,{weekday:'short'})),U.el('strong',dateLabel(value,{month:'short',day:'numeric'})));b.title=dateLabel(value,{weekday:'long',month:'long',day:'numeric',year:'numeric'});if(i===0)b.setAttribute('aria-current','date');b.onclick=()=>choose(value);days.append(b);}selected.textContent=dateLabel(date.value,{weekday:'long',month:'long',day:'numeric',year:'numeric'})+' · Eastern time';}
  function choose(value){const restore=days.contains(document.activeElement);date.value=value;date.dispatchEvent(new Event('input',{bubbles:true}));if(restore)days.querySelector('[aria-current=date]')?.focus({preventScroll:true});}
  prev.onclick=()=>choose(shift(date.value,-1));next.onclick=()=>choose(shift(date.value,1));today.onclick=()=>choose(dayOf(new Date()));
  function draw(){
    cards.replaceChildren();const favorites=new Set(CBBPreferences.read('cbb.favorites')||[]);
    const visible=events.filter(e=>{const competitors=e.competitions?.[0]?.competitors||[];return (!top.checked||competitors.some(c=>{const n=source.value==='kenpom'?teamFor(c)?.rank:c.curatedRank?.current;return Number.isFinite(n)&&n>=1&&n<=25;}))&&(!fav.checked||competitors.some(c=>favorites.has(String(c.team.id))))&&(!conf.value||competitors.some(c=>teamFor(c)?.conf===conf.value))&&competitors.some(c=>(c.team.displayName||'').toLowerCase().includes(search.value.toLowerCase()));});
    const counts={live:0,final:0,upcoming:0,other:0};visible.forEach(e=>counts[state(e)]++);totals.replaceChildren();
    for(const [label,count] of [['Games',visible.length],['Live now',counts.live],['Final',counts.final],['Upcoming',counts.upcoming],...(counts.other?[['Delayed / other',counts.other]]:[])]){const box=U.el('div',null,'score-total');box.append(U.el('span',label),U.el('strong',updated?String(count):'—'));totals.append(box);}
    visible.sort((a,b)=>({live:0,upcoming:1,final:2,other:3}[state(a)]-{live:0,upcoming:1,final:2,other:3}[state(b)])||(a.date||'').localeCompare(b.date||''));
    for(const e of visible){
      const competition=e.competitions?.[0]||{},card=U.el('article',null,'live-score-card'),complete=type(e).completed,header=U.el('div',null,'score-card-heading');card.dataset.gameId=e.id;
      const start=Number.isFinite(Date.parse(e.date))?new Date(e.date).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'})+' ET':null;
      header.append(U.el('strong',state(e)==='upcoming'?(start||'Scheduled'):type(e).shortDetail||type(e).description||'Status unavailable'));
      const channels=[...new Set((competition.broadcasts||[]).flatMap(b=>b.names||[]).concat((competition.geoBroadcasts||[]).map(b=>b.media?.shortName).filter(Boolean)))];if(channels.length)header.append(U.el('span',channels.join(' · ')));card.append(header);
      const teams=U.el('div',null,'score-card-teams');
      for(const c of [...(competition.competitors||[])].sort((a,b)=>(a.homeAway==='home'?1:0)-(b.homeAway==='home'?1:0))){
        const row=U.el('div',null,'live-score-team'),t=teamFor(c),info=U.el('div',null,'score-team-info'),name=t?U.teamLink(t):U.el('span',c.team.displayName);name.classList.add('score-team-name');
        const logo=safeURL(c.team.logo);if(logo){const img=U.el('img');img.src=logo;img.alt='';img.width=img.height=28;img.loading='lazy';img.onerror=()=>img.remove();row.append(img);}
        if(Number.isFinite(t?.rank)){const rank=U.el('span','#'+t.rank+' ','live-kenpom');rank.title='KenPom rank · collected snapshot';rank.setAttribute('aria-label','KenPom rank '+t.rank);name.prepend(rank);}info.append(name);
        const records=c.records||[],overall=records.find(r=>r.type==='total'||r.name==='overall'),place=competition.neutralSite?'Neutral':c.homeAway==='home'?'Home':c.homeAway==='away'?'Away':null,split=records.find(r=>r.type===(c.homeAway==='home'?'home':'road'));const facts=[];if(overall?.summary)facts.push(overall.summary+' overall');if(place)facts.push((!competition.neutralSite&&split?.summary?split.summary+' ':'')+place);if(c.curatedRank?.current>=1&&c.curatedRank.current<=25)facts.push('ESPN #'+c.curatedRank.current);if(facts.length)info.append(U.el('p',facts.join(' · '),'score-team-record'));
        if(t){const links=U.el('div',null,'score-team-links');for(const [label,tab] of [['Roster','roster'],['Stats','stats'],['Schedule','schedule']]){const a=U.el('a',label);a.href='team.html?id='+encodeURIComponent(t.id)+'#'+tab;a.setAttribute('aria-label',t.name+' '+label);links.append(a);}info.append(links);}
        const outcome=complete&&typeof c.winner==='boolean'?(c.winner?'W':'L'):'';row.append(info,U.el('strong',(outcome?outcome+' ':'')+(state(e)==='upcoming'?'—':c.score??'—'),outcome==='W'?'result-win':outcome==='L'?'result-loss':''));teams.append(row);
      }card.append(teams);
      const venue=competition.venue;if(venue?.fullName){const location=[venue.address?.city,venue.address?.state||venue.address?.country].filter(Boolean).join(', ');card.append(U.el('p',venue.fullName+(location?' · '+location:''),'score-venue'));}
      const odds=competition.odds?.[0];if(odds&&(odds.details||Number.isFinite(odds.overUnder))){card.append(U.el('p',[odds.details?'Spread: '+odds.details:null,Number.isFinite(odds.overUnder)?'Total: '+odds.overUnder:null,odds.provider?.displayName||odds.provider?.name].filter(Boolean).join(' · '),'score-odds'));}
      const link=e.links?.find(l=>l.rel?.includes(complete?'boxscore':'live')&&/^https:\/\/(www\.)?espn\.com\//.test(l.href));if(link){const a=U.el('a',complete?'Box score':'Gamecast');a.href=link.href;card.append(a);}const pair=(competition.competitors||[]).map(teamFor);
      if(pair.length===2&&pair.every(t=>t?.id!=null)&&String(pair[0].id)!==String(pair[1].id)){
        const href='head-to-head.html?teams='+pair.map(t=>encodeURIComponent(t.id)).join(',')+'#comparison';
        const compare=U.el('a','Compare teams','score-compare-link');compare.href=href;compare.setAttribute('aria-label','Compare teams: '+pair.map(t=>t.name).join(' and '));card.append(compare);
        card.title='Double-click this card to compare both teams';
        card.addEventListener('dblclick',event=>{if(event.target.closest('a,button,input,select,textarea,summary'))return;event.preventDefault();location.assign(href);});
      }cards.append(card);
    }
    if(!visible.length)cards.append(U.el('p',busy?'Loading games…':failed&&!updated?'Scores unavailable. Try Refresh now.':events.length?'No games match these filters.':'No games returned for this date.'));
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
  [search,conf,top,fav,source].forEach(n=>n.addEventListener('input',draw));date.addEventListener('input',()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date.value)){choose(dayOf(new Date()));return;}events=[];updated=null;failed=false;dates();draw();load();});
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);nextAt=null;if(!document.hidden&&!paused)load();else tick();});
  date.value=dayOf(new Date());date.dispatchEvent(new Event('input',{bubbles:true}));setInterval(tick,1000);
})();

