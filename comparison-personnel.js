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
    const roster=rosters.get(String(team.id)),stars={3:0,4:0,5:0},picks=[],watch=[];let rated=0;
    for(const p of roster||[]){const rating=recruiting.get(p.id);if(rating?.stars){rated++;if(rating.stars in stars)stars[rating.stars]++;}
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
    return {total:roster?.length??null,rated,stars,picks:picks.sort(sort),watch:watch.sort(sort),activeSources,recruitingAvailable,draftAvailable};
  }
  function card(team){const s=summary(team),valid=s.total!==null&&s.recruitingAvailable;
    return '<div class="personnel-counts" aria-label="Historical high school recruiting stars">'+[5,4,3].map(n=>'<span>'+n+'-star <b>'+(valid&&s.rated?s.stars[n]:'—')+'</b></span>').join('')+'</div>'
      +'<p class="teamFact personnel-coverage">CBBD HS ratings: '+(valid?s.rated+'/'+s.total+' matched · '+(s.total-s.rated)+' unknown':'unavailable')+'</p>'
      +'<p class="teamFact draft-count">'+esc(draft.year||'Upcoming')+' draft consensus: <b>'+(s.total!==null&&s.draftAvailable?s.picks.length:'—')+'</b> (2+ sources) · '+esc(draft.checked||'no snapshot')+'</p>';
  }
  function details(team){const s=summary(team);
    const list=rows=>'<ul>'+rows.map(p=>'<li><a href="player.html?id='+encodeURIComponent(p.id)+'&amp;team='+encodeURIComponent(team.id)+'">'+esc(p.name)+'</a> · '+p.sourceCount+'/3 sources · mean listed pick '+Number(p.average.toFixed(1))+'<br>'+sources.map((source,i)=>esc(source.name)+': '+(p.positions[i]===null?'not verified'+(source.depth===30?' (R1 only)':''):'#'+p.positions[i])).join(' · ')+'</li>').join('')+'</ul>';
    return '<div class="personnel-method"><p>HS star counts cover matched current roster members, not incoming commits. Historical CBBD composite ratings; unique full name and original school must match. Transfers and unmatched players may be missing. Zeros apply only to matched ratings. Collected '+esc(supp.rosterRecruitsUpdated||'unavailable')+'.</p>'
      +'<p><b>Draft consensus · '+esc(draft.year||'unavailable')+'</b>: players listed in at least two of the three selected mocks. All three count equally; mean pick averages verified positions only. Source agreement is not a probability of becoming a pro. Game Theory covers round 1 only; missing entries never receive a penalty rank. Strict full-name and school matches exclude uncertain identities.</p>'
      +'<p>Reviewed '+esc(draft.checked||'unavailable')+' · '+activeSources+'/3 sources within 60 days. This is a dated snapshot, not a live feed. Sources older than 60 days and future dates are excluded; fewer than two usable sources makes the count unavailable.</p>'
      +(s.draftAvailable&&s.total!==null?'<p><b>2+ source prospects</b></p>'+(s.picks.length?list(s.picks):'<p>No verified multi-source roster matches. This does not mean no future pros.</p>')+(s.watch.length?'<p><b>Single-source watchlist</b> · excluded from the consensus count</p>'+list(s.watch):''):'<p>Draft or current roster coverage unavailable.</p>')
      +'<p>'+sources.map(source=>'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">'+esc(source.name)+' — '+esc(source.author)+'</a> · published '+esc(source.date)+' · '+(source.usable?'verified':'unavailable or outside freshness window')+'<br>'+esc(source.note)).join('<br><br>')+'</p></div>';
  }
  window.CBBPersonnel={summary,card,details};
})();
