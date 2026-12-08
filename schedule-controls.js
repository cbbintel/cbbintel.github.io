/* Global analytical scope, shared across schedule views. */
(() => {
  const U=CBBUI,bar=document.getElementById('global-filters');
  function field(id,label,choices,type){const wrap=U.el('label',label),input=U.el(type?'input':'select');input.id=id;if(type)input.type=type;else choices.forEach(([v,n])=>input.add(new Option(n,v)));wrap.append(input);bar.insertBefore(wrap,document.getElementById('reset-global'));input.addEventListener('input',()=>render());return input;}
  field('schedule-period','Games',[['','Full season'],['played','Played'],['remaining','Remaining']]);
  field('schedule-conference','Conference',[['','All conferences'],...[...new Set(CBB_DATA.teams.map(t=>t.conf))].sort().map(c=>[c,c])]);
  field('schedule-from','From',null,'date');field('schedule-to','Through',null,'date');
  field('schedule-source','Rank source',CBBRanks.src.filter(([k])=>['kp','bt','bpi','em','cbbd_adj','net','ap'].includes(k)));
  window.scheduleRank=g=>document.getElementById('schedule-source').value==='kp'?g[5]:CBBRanks.rank(g[2],document.getElementById('schedule-source').value);
  window.scheduleTeamMatches=t=>!document.getElementById('schedule-conference').value||t.conf===document.getElementById('schedule-conference').value;
  const original=filtered;
  filtered=function(ignoreTeam=false){const period=document.getElementById('schedule-period').value,conf=document.getElementById('schedule-conference').value,from=document.getElementById('schedule-from').value,to=document.getElementById('schedule-to').value;return original(ignoreTeam).filter(g=>(!conf||conferenceOf(g[0])===conf)&&(!from||g[1]>=from)&&(!to||g[1]<=to)&&(!period||(period==='played')===/^[WL]\s+\d/.test(g[6])));};
  window.CBBScheduleFilterIds=['schedule-period','schedule-conference','schedule-from','schedule-to','schedule-source'];
  renderCompare=function(){const names=['compareA','compareB'].map(id=>document.getElementById(id).value),scope=filtered(true),values=names.map(n=>stats(scope.filter(g=>g[0]===n))),host=document.getElementById('scorecards');host.replaceChildren(U.el('p','Compares the two selected schools using the other global filters; the global Team selection does not limit this view.','note'),U.table(['Metric',...names],titles.map((label,i)=>[label,...values.map(v=>v[i])]),{key:'schedule-comparison'}));};
  document.getElementById('tab-overview').textContent='Overview';
})();

