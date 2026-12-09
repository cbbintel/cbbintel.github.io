/* Shared shell; existing page content and data modules remain independent. */
(() => {
  'use strict';
  const body = document.body;
  const main = document.querySelector('main');
  if (!main) return;
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional. */ } };
  window.CBBPreferences = {read, save};
  body.classList.add('cbb-shell');
  main.id ||= 'main-content';
  const current = location.pathname.split('/').pop() || 'index.html';
  body.dataset.page = current;
  const links = [
    ['index.html','Rankings','M4 18V10m8 8V4m8 14v-6'],
    ['schedules.html','Schedules','M4 5h16v15H4zM4 10h16M8 3v4m8-4v4'],
    ['scores.html','Scores','M3 12h4l3-8 4 16 3-8h4'],
    ['teams.html','Teams','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8m7-5h6m-3-3v6'],
    ['players.html','Players','M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m-7 9a7 7 0 0 1 14 0'],
    ['head-to-head.html','Compare','M3 7h15l-4-4m7 14H6l4 4']
  ];
  const icon = path => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${path}"/></svg>`;
  const bar = document.createElement('div');
  bar.className = 'cbb-appbar';
  bar.setAttribute('role','banner');
  document.querySelector('body > header')?.setAttribute('role','group');
  bar.innerHTML = `<a class="skip-link" href="#${main.id}">Skip to content</a><button id="toggle-navigation" type="button" aria-controls="cbb-navigation" aria-label="Toggle navigation">${icon('M4 6h16M4 12h16M4 18h16')}</button><a class="cbb-brand" href="index.html" aria-label="OmniStats AI home"><img class="omnistats-logo" src="omnistats-logo.svg" width="36" height="36" alt=""><span class="omnistats-wordmark">OMNISTATS <strong>AI</strong></span><span class="brand-version">2.0</span></a><span class="cbb-season"></span><span class="cbb-tagline">OMNISTATS AI · BASKETBALL ANALYTICS</span>`;
  const side = document.createElement('nav');
  side.id = 'cbb-navigation';
  side.className = 'cbb-sidebar';
  side.setAttribute('aria-label','Main navigation');
  side.innerHTML = '<span class="nav-caption">THE RESEARCH DESK</span>' + links.map(([href,label,path]) => {
    const active = current===href
      || (['index.html','rankings.html'].includes(current)&&href==='index.html')
      || (['teams.html','team.html'].includes(current)&&href==='teams.html')
      || (['players.html','player.html'].includes(current)&&href==='players.html');
    return `<a href="${href}" title="${label}" ${active?'aria-current="page"':''}>${icon(path)}<span>${label}</span></a>`;
  }).join('') + '<p class="nav-footnote">Men’s Division I<br>Source-driven. Coverage-aware.</p>';
  document.querySelectorAll('.cbb-nav').forEach(nav => { nav.hidden = true; });
  body.prepend(side);
  body.prepend(bar);
  const year = Number(window.CBB_DATA?.meta?.season);
  bar.querySelector('.cbb-season').textContent = year ? `${year-1}–${String(year).slice(-2)} SEASON` : 'MEN’S DIVISION I';
  const toggle = document.getElementById('toggle-navigation');
  const mobile = matchMedia('(max-width: 760px)');
  function update() {
    const expanded = mobile.matches ? body.classList.contains('nav-mobile-open') : !body.classList.contains('nav-collapsed');
    toggle.setAttribute('aria-expanded',String(expanded));
    side.inert = mobile.matches && !expanded;
  }
  body.classList.toggle('nav-collapsed',read('cbb.navigation.collapsed')===true);
  toggle.onclick = () => {
    if (mobile.matches) body.classList.toggle('nav-mobile-open');
    else { body.classList.toggle('nav-collapsed'); save('cbb.navigation.collapsed',body.classList.contains('nav-collapsed')); }
    update();
  };
  document.addEventListener('keydown', event => { if(event.key==='Escape'&&body.classList.contains('nav-mobile-open')) { body.classList.remove('nav-mobile-open'); update(); toggle.focus(); } });
  document.addEventListener('click',event=>{ if(mobile.matches&&!side.contains(event.target)&&!toggle.contains(event.target)){body.classList.remove('nav-mobile-open');update();} });
  mobile.addEventListener('change',update);
  update();
})();