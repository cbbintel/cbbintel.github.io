/* Public ESPN scoreboard; credentials are never sent to the browser. */
(() => {
  const U=CBBUI,section=U.el('section'),title=U.el('h2','Live scoreboard'),tools=U.el('div',null,'directory-tools'),cards=U.el('div',null,'live-score-grid'),status=U.el('p',null,'note'),pause=U.el('button','Pause updates'),refresh=U.el('button','Refresh now');
  const top=U.el('input'),fav=U.el('input');top.type=fav.type='checkbox';top.id='live-top25';fav.id='live-favorites';
  for(const [input,text] of [[top,'Top 25 (ESPN scoreboard rank)'],[fav,'Favorite teams']]){const l=U.el('label',null,'live-checkbox');l.append(input,document.createTextNode(text));tools.append(l);}
  tools.append(pause,refresh);status.setAttribute('role','status');const shared=document.querySelector('#directory .directory-tools');section.append(title,shared,tools,status,cards);document.getElementById('directory').before(section);document.querySelector('#directory h2').textContent='Collected season results';
  let events=[],timer,paused=false,busy=false,updated=null,failed=false,generation=0;
  const search=document.getElementById('directory-search'),conf=document.getElementById('directory-conf'),date=document.getElementById('score-date');
  const teamFor=c=>CBB_DATA.teams.find(t=>String(t.id)===String(c.team.id));
  function draw(){
    cards.replaceChildren();const favorites=new Set(CBBPreferences.read('cbb.favorites')||[]);
    const visible=events.filter(e=>{const competitors=e.competitions?.[0]?.competitors||[];return (!top.checked||competitors.some(c=>c.curatedRank?.current>=1&&c.curatedRank.current<=25))&&(!fav.checked||competitors.some(c=>favorites.has(String(c.team.id))))&&(!conf.value||competitors.some(c=>teamFor(c)?.conf===conf.value))&&competitors.some(c=>(c.team.displayName||'').toLowerCase().includes(search.value.toLowerCase()));});
    visible.sort((a,b)=>(a.status?.type?.state==='in'?-1:0)-(b.status?.type?.state==='in'?-1:0)||a.date.localeCompare(b.date));
    for(const e of visible){const card=U.el('article',null,'live-score-card'),complete=e.status?.type?.completed;card.append(U.el('strong',e.status?.type?.shortDetail||'Status unavailable'));
      for(const c of e.competitions?.[0]?.competitors||[]){const row=U.el('div',null,'live-score-team'),t=teamFor(c),name=t?U.teamLink(t):U.el('span',c.team.displayName);if(Number.isFinite(t?.rank)){const rank=U.el('span','#'+t.rank+' ','live-kenpom');rank.title='KenPom rank · collected snapshot';rank.setAttribute('aria-label','KenPom rank '+t.rank);name.prepend(rank);}row.append(name,U.el('strong',(complete?(c.winner?'W ':'L '):'')+(c.score??'—'),complete?(c.winner?'result-win':'result-loss'):''));card.append(row);}
      const link=e.links?.find(l=>l.rel?.includes(complete?'boxscore':'live')&&/^https:\/\/(www\.)?espn\.com\//.test(l.href));if(link){const a=U.el('a',complete?'Box score':'Gamecast');a.href=link.href;card.append(a);}cards.append(card);
    }
    if(!visible.length)cards.append(U.el('p',events.length?'No games match these filters.':'No games returned for this date.'));
    status.textContent=(failed?'Live feed unavailable; displayed scores may be stale. ':'')+(updated?'Last checked '+updated.toLocaleTimeString()+'. ':'')+visible.length+' games · ESPN · '+(paused?'Updates paused.':'Updates every 30 seconds during games, otherwise every 5 minutes.');
  }
  async function load(){clearTimeout(timer);if(busy||document.hidden)return;busy=true;refresh.disabled=true;const own=++generation,day=date.value.replaceAll('-','');try{const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?groups=50&limit=500'+(day?'&dates='+encodeURIComponent(day):''),{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Feed failed');const data=await response.json();if(!Array.isArray(data.events))throw Error('Invalid feed');if(own!==generation)return;events=data.events;updated=new Date();failed=false;}catch{failed=true;}finally{busy=false;refresh.disabled=false;draw();if(!paused&&!document.hidden)timer=setTimeout(load,events.some(e=>e.status?.type?.state==='in')?30000:300000);}}
  pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Resume updates':'Pause updates';pause.setAttribute('aria-pressed',String(paused));clearTimeout(timer);draw();if(!paused)load();};refresh.onclick=load;
  [search,conf,top,fav].forEach(n=>n.addEventListener('input',draw));date.addEventListener('input',()=>{generation++;events=[];updated=null;clearTimeout(timer);if(busy){const retry=setInterval(()=>{if(!busy){clearInterval(retry);load();}},100);}else load();});
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden&&!paused)load();});
  load();
})();
