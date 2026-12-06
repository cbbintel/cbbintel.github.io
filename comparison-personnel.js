/* Current roster joins and dated, coverage-aware draft outlook. */
(() => {
  'use strict';
  const esc=window.PlayerMetrics.esc,normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const school=s=>({connecticut:'uconn',miami:'miamifl'}[normalize(s)]||normalize(s));
  const D=window.CBB_DATA||{},profiles=window.CBB_PROFILES||{},supp=window.CBB_SUPPLEMENTS||{},draft=window.CBB_DRAFT_PROJECTIONS||{};
  const rosters=new Map(),players=[];
  if(Number(profiles.season)===Number(D.meta?.season))for(const team of D.teams||[]){
    const raw=profiles.teams?.[team.id]?.roster?.data;
    if(Number(raw?.season?.year)!==Number(D.meta?.season)||!Array.isArray(raw.athletes))continue;
    const athletes=raw.athletes.flatMap(a=>a.items||[a]);
    const roster=[...new Map(athletes.filter(a=>a.id&&(a.displayName||a.fullName)).map(a=>[String(a.id),{id:String(a.id),name:a.displayName||a.fullName,team}])).values()];
    if(roster.length){rosters.set(String(team.id),roster);players.push(...roster);}
  }
  const recruitingAvailable=Number(supp.rosterRecruitsSeason)===Number(D.meta?.season)&&Array.isArray(supp.rosterRecruits)&&supp.rosterRecruits.length>0;
  const recruiting=recruitingAvailable?window.CBBRecruiting.match(players):new Map();
  const today=Date.now(),checked=Date.parse(draft.checked),maxAge=60*86400000;
  const sources=(draft.sources||[]).map(s=>{const date=Date.parse(s.date),age=today-date;return {...s,usable:s.status==='verified'&&Number.isFinite(date)&&date<=checked&&age>=0&&age<=maxAge&&[30,60].includes(s.depth)};});
  const activeSources=sources.filter(s=>s.usable).length;
  const draftAvailable=Number(draft.year)===Number(D.meta?.season)&&Number.isFinite(checked)&&checked<=today&&sources.length===3&&new Set(sources.map(s=>s.id)).size===3&&activeSources>=2&&Array.isArray(draft.players);
  function summary(team){
    const roster=rosters.get(String(team.id)),stars={3:0,4:0,5:0},starPlayers={3:[],4:[],5:[]},picks=[],watch=[];let rated=0;
    for(const p of roster||[]){const rating=recruiting.get(p.id);if(rating?.stars){rated++;if(rating.stars in stars){stars[rating.stars]++;starPlayers[rating.stars].push({...p,...rating});}}
      if(!draftAvailable)continue;
      const sameName=(roster||[]).filter(x=>normalize(x.name)===normalize(p.name));
      const matches=draft.players.filter(x=>Array.isArray(x)&&x.length===5&&normalize(x[0])===normalize(p.name)&&[team.name,team.kenpomName].filter(Boolean).some(n=>school(n)===school(x[1])));
      if(sameName.length!==1||matches.length!==1)continue;
      const positions=sources.map((s,i)=>s.usable&&Number.isInteger(matches[0][i+2])&&matches[0][i+2]>=1&&matches[0][i+2]<=s.depth?matches[0][i+2]:null);
      const valid=positions.filter(n=>n!==null);if(!valid.length)continue;
      const entry={...p,positions,sourceCount:valid.length,average:valid.reduce((a,b)=>a+b,0)/valid.length};
      (valid.length>=2?picks:watch).push(entry);
    }
    const sort=(a,b)=>b.sourceCount-a.sourceCount||a.average-b.average||a.name.localeCompare(b.name);
    return {total:roster?.length??null,rated,stars,starPlayers,rounds:{1:picks.filter(p=>p.average<=30),2:picks.filter(p=>p.average>30)},picks:picks.sort(sort),watch:watch.sort(sort),activeSources,recruitingAvailable,draftAvailable};
  }
  function card(team){const s=summary(team),valid=s.total!==null&&s.recruitingAvailable;
    const button=(kind,value,label,count)=>'<button type="button" class="personnel-pill" data-personnel-team="'+esc(team.id)+'" data-personnel-kind="'+kind+'" data-personnel-group="'+value+'" aria-haspopup="dialog" aria-label="'+esc(team.name)+' '+label+': '+count+'; view team players">'+label+' <b>'+count+'</b></button>';
    return '<div class="personnel-counts" aria-label="Historical high school recruiting stars">'+[5,4,3].map(n=>button('stars',n,n+'-star',valid&&s.rated?s.stars[n]:'—')).join('')+'</div>'
      +'<p class="teamFact personnel-coverage">CBBD HS ratings: '+(valid?s.rated+'/'+s.total+' matched · '+(s.total-s.rated)+' unknown':'unavailable')+'</p>'
      +'<div class="personnel-counts draft-rounds">'+[1,2].map(n=>button('draft',n,'Round '+n,s.total!==null&&s.draftAvailable?s.rounds[n].length:'—')).join('')+'</div>'
      +'<p class="teamFact draft-count">'+esc(draft.year||'Upcoming')+' draft consensus · 2+ sources · '+esc(draft.checked||'no snapshot')+'</p>';
  }
  function details(team){const s=summary(team);
    const list=rows=>'<ul>'+rows.map(p=>'<li><a href="player.html?id='+encodeURIComponent(p.id)+'&amp;team='+encodeURIComponent(team.id)+'">'+esc(p.name)+'</a> · '+p.sourceCount+'/3 sources · mean listed pick '+Number(p.average.toFixed(1))+'<br>'+sources.map((source,i)=>esc(source.name)+': '+(p.positions[i]===null?'not verified'+(source.depth===30?' (R1 only)':''):'#'+p.positions[i])).join(' · ')+'</li>').join('')+'</ul>';
    return '<div class="personnel-method"><p>HS star counts cover matched current roster members, not incoming commits. Historical CBBD composite ratings; unique full name and original school must match. Transfers and unmatched players may be missing. Zeros apply only to matched ratings. Collected '+esc(supp.rosterRecruitsUpdated||'unavailable')+'.</p>'
      +'<p><b>Draft consensus · '+esc(draft.year||'unavailable')+'</b>: players listed in at least two of the three selected mocks. All three count equally; mean pick averages verified positions only. Source agreement is not a probability of becoming a pro. Game Theory covers round 1 only; missing entries never receive a penalty rank. Strict full-name and school matches exclude uncertain identities.</p>'
      +'<p>Reviewed '+esc(draft.checked||'unavailable')+' · '+activeSources+'/3 sources within 60 days. This is a dated snapshot, not a live feed. Sources older than 60 days and future dates are excluded; fewer than two usable sources makes the count unavailable.</p>'
      +(s.draftAvailable&&s.total!==null?'<p><b>2+ source prospects</b></p>'+(s.picks.length?list(s.picks):'<p>No verified multi-source roster matches. This does not mean no future pros.</p>')+(s.watch.length?'<p><b>Single-source watchlist</b> · excluded from the consensus count</p>'+list(s.watch):''):'<p>Draft or current roster coverage unavailable.</p>')
      +'<p>'+sources.map(source=>'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">'+esc(source.name)+' — '+esc(source.author)+'</a> · published '+esc(source.date)+' · '+(source.usable?'verified':'unavailable or outside freshness window')+'<br>'+esc(source.note)).join('<br><br>')+'</p></div>';
  }
  let panel,trigger,previousOverflow;
  const playerLink=(p,team)=>'<a href="player.html?id='+encodeURIComponent(p.id)+'&amp;team='+encodeURIComponent(team.id)+'">'+esc(p.name)+'</a>';
  function open(teamId,kind,group,button){
    const team=(D.teams||[]).find(t=>String(t.id)===String(teamId));if(!team)return;
    if(!panel){
      panel=document.createElement('dialog');panel.id='personnel-panel';panel.className='external-panel';panel.setAttribute('aria-labelledby','personnel-panel-title');document.body.append(panel);
      const close=()=>{panel.close();document.body.style.overflow=previousOverflow;if(trigger?.isConnected)trigger.focus({preventScroll:true});};
      panel.addEventListener('cancel',e=>{e.preventDefault();close();});
      panel.addEventListener('click',e=>{if(e.target.closest('[data-personnel-close]'))close();});
    }
    const s=summary(team),available=s.total!==null&&(kind==='stars'?s.recruitingAvailable&&s.rated>0:s.draftAvailable);
    let content='';
    if(kind==='stars'){
      content='<p>Historical CBBD composite high-school ratings for the current roster. '+s.rated+'/'+(s.total??'—')+' matched; '+(s.total===null?'unknown':s.total-s.rated)+' without verified ratings. Unmatched players are not treated as zero-star recruits.</p>';
      content+=[5,4,3].map(n=>'<section class="personnel-group"><h3 id="personnel-group-'+n+'" tabindex="-1">'+n+'-star players ('+(available?s.stars[n]:'—')+')</h3>'+(available?(s.starPlayers[n].length?'<ul>'+s.starPlayers[n].slice().sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.name.localeCompare(b.name)).map(p=>'<li>'+playerLink(p,team)+' · HS rank '+(p.rank?'#'+p.rank:'unavailable')+(p.year?' · class of '+esc(p.year):'')+'</li>').join('')+'</ul>':'<p>No verified '+n+'-star matches.</p>'):'<p>Verified recruiting coverage unavailable.</p>')+'</section>').join('');
    }else{
      content='<p>'+esc(draft.year)+' draft · reviewed '+esc(draft.checked)+'. Counts require at least two sources. Consensus pick is the equal-weight mean of verified picks: 1–30 = Round 1; above 30 = Round 2. Fractional averages are retained; these are projections, not guaranteed selections.</p>';
      content+=[1,2].map(n=>'<section class="personnel-group"><h3 id="personnel-group-'+n+'" tabindex="-1">Round '+n+' ('+(available?s.rounds[n].length:'—')+')</h3>'+(available?(s.rounds[n].length?'<ul>'+s.rounds[n].slice().sort((a,b)=>a.average-b.average).map(p=>'<li>'+playerLink(p,team)+' · <strong>Consensus pick #'+Number(p.average.toFixed(1))+'</strong> · '+p.sourceCount+'/3 sources<br>'+sources.map((source,i)=>esc(source.name)+': '+(p.positions[i]===null?'not verified'+(source.depth===30?' (R1 only)':''):'#'+p.positions[i])).join(' · ')+'</li>').join('')+'</ul>':'<p>No verified Round '+n+' consensus prospects.</p>'):'<p>Current draft coverage unavailable.</p>')+'</section>').join('');
      if(available&&s.watch.length)content+='<section class="personnel-group"><h3>Single-source watchlist</h3><p>Not included in either round count.</p><ul>'+s.watch.map(p=>'<li>'+playerLink(p,team)+' · '+esc(sources[p.positions.findIndex(n=>n!==null)].name)+' #'+p.positions.find(n=>n!==null)+'</li>').join('')+'</ul></section>';
      content+='<details><summary>Sources, dates and methodology</summary>'+details(team)+'</details>';
    }
    panel.innerHTML='<div class="external-panel-header"><button type="button" data-personnel-close>← Back to comparison</button><h2 id="personnel-panel-title">'+esc(team.name)+' · '+(kind==='stars'?'High-school stars':'NBA draft outlook')+'</h2></div><div class="external-panel-content personnel-player-list">'+content+'</div>';
    trigger=button;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.showModal();
    panel.querySelector('#personnel-group-'+group)?.focus();
  }
  window.CBBPersonnel={summary,card,details,open};
  if(!window.cbbPersonnelClickBound){document.addEventListener('click',e=>{const button=e.target.closest?.('[data-personnel-team]');if(button)window.CBBPersonnel.open(button.dataset.personnelTeam,button.dataset.personnelKind,button.dataset.personnelGroup,button);});window.cbbPersonnelClickBound=true;}

})();
