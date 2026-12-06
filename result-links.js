/* Decorate explicit W/L scores; link only to event IDs verified by the collector. */
(() => {
  const D=window.CBB_DATA;if(!D)return;
  const teamId=new URLSearchParams(location.search).get('id'),own=D.teams.find(t=>String(t.id)===teamId)?.name;
  function decorate(root){
    for(const cell of root.querySelectorAll('td')){if(cell.children.length||cell.dataset.resultDecorated)continue;const text=cell.textContent.trim();if(!/^[WL]\s+\d+\s*[–—-]\s*\d+$/.test(text))continue;
      cell.dataset.resultDecorated='true';cell.classList.add(text[0]==='W'?'result-win':'result-loss');
      const row=cell.closest('tr'),date=row.textContent.match(/\d{4}-\d{2}-\d{2}/)?.[0];if(!date)continue;
      const rowLinks=[...row.querySelectorAll('a[href*="team.html"]')].map(a=>a.textContent.trim()),candidates=D.data.filter(g=>g[1]===date&&g[6]===text&&(g[0]===own||rowLinks.includes(g[0]))&&rowLinks.includes(g[2]));
      if(candidates.length!==1)continue;const event=D.eventIds?.[JSON.stringify(candidates[0].slice(0,3))];if(!/^\d+$/.test(event||''))continue;
      const a=document.createElement('a');a.href='https://www.espn.com/mens-college-basketball/boxscore/_/gameId/'+event;a.textContent=text;a.className=cell.className;a.setAttribute('aria-label',text+'; open box score');cell.replaceChildren(a);
    }
  }
  decorate(document);let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;decorate(document);});}).observe(document.querySelector('main'),{childList:true,subtree:true});
})();
