/* Publication dates and retrieval times are deliberately separate. */
(() => {
  'use strict';
  const raw=window.CBB_RANKINGS||{}, zone='America/New_York';
  const format=value=>{
    if(!value)return 'Not available';
    if(/^\d{4}-\d{2}-\d{2}$/.test(value))return new Date(value+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
    const date=new Date(value);
    return Number.isFinite(+date)?date.toLocaleString('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'Not available';
  };
  function info(key,now=Date.now()){
    const source=raw.sources?.[key]||{},manual=key.startsWith('massey'),weekly=['ap','coaches'].includes(key);
    const asof=source.dataAsOf,legacy=raw.dates?.[key];
    const stamp=asof||legacy;
    const age=stamp?(now-Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(stamp)?stamp+'T00:00:00Z':stamp))/3600000:NaN;
    const stale=Number.isFinite(age)&&age>(weekly?192:48);
    const missing=window.CBBRanks.coverage(key)===0;
    const status=missing?'Unavailable':stale?'Stale':source.status==='error'?'Check failed':manual?'Manual':asof?'Current':'';
    return {status,warning:missing||stale||source.status==='error',asof,legacy,source,manual,
      dateLine:asof?'As of '+format(asof):legacy?'Snapshot '+format(legacy):'As of unavailable',
      checkedLine:manual?'Manual import':source.lastChecked?'Checked '+format(source.lastChecked):'Not checked yet'};
  }
  function header(key){
    if(!key)return '';
    const d=info(key),node=document.createElement('span');
    node.className='rank-freshness'+(d.warning?' rank-freshness-warning':'');
    node.title=(d.asof?'Source publication / data-through date. ':'Source publication time is not verified. ')+d.checkedLine+(d.source.error?' · '+d.source.error:'');
    for(const text of [d.dateLine,d.status].filter(Boolean)){const line=document.createElement('span');line.textContent=text;node.append(line);}
    return node.outerHTML;
  }
  function details(){
    const host=document.getElementById('source-health');if(!host)return;
    host.replaceChildren();
    const warnings=[];
    for(const [key,label] of CBBRanks.src){
      const d=info(key),row=document.createElement('div');row.className='source-health-row';
      for(const text of [label,d.dateLine,d.checkedLine,d.status]){const n=document.createElement('span');n.textContent=text;row.append(n);}
      host.append(row);if(d.warning)warnings.push(label+': '+d.status.toLowerCase());
    }
    const summary=document.getElementById('freshness-summary');
    if(summary)summary.textContent=warnings.length?'Source attention — '+warnings.join(' · '):'Source checks complete. Publication dates shown beneath each ranking.';
  }
  window.CBBFreshness={info,header,details};
})();

