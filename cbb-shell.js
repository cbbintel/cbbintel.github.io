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

  // GA4 is dormant until the OmniStats AI web stream is configured.
  const measurementId = '';
  if (/^G-[A-Z0-9]{6,}$/.test(measurementId) && location.origin === 'https://cbbintel.github.io'
      && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
    const key = 'osa.analytics.consent.v1';
    let started = false;
    function startAnalytics() {
      if (started) return;
      started = true;
      window.dataLayer ||= [];
      function gtag() { window.dataLayer.push(arguments); }
      gtag('js', new Date());
      gtag('config', measurementId, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: location.origin + location.pathname,
        page_referrer: document.referrer.split(/[?#]/)[0]
      });
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      document.head.append(tag);
    }
    const settings = document.createElement('button');
    settings.type = 'button';
    settings.textContent = 'Analytics settings';
    settings.style.cssText = 'color:inherit;background:transparent;border:0;text-decoration:underline;cursor:pointer;padding:10px';
    side.append(settings);
    const prompt = document.createElement('section');
    prompt.setAttribute('aria-label', 'Analytics preferences');
    prompt.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:9999;max-width:min(360px,calc(100vw - 32px));box-sizing:border-box;background:#10213b;color:white;padding:16px;border-radius:12px;box-shadow:0 3px 20px #0004;font:14px/1.5 system-ui';
    prompt.innerHTML = 'Allow Google Analytics cookies to measure visits and see which basketball pages people use? You can change this in Analytics settings. <a style="color:#a5dafa" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses data</a><br>';
    function choose(allowed) {
      save(key, allowed);
      prompt.hidden = true;
      if (allowed) startAnalytics();
      else if (started) {
        window['ga-disable-' + measurementId] = true;
        location.reload();
      }
    }
    for (const allowed of [true, false]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = allowed ? 'Allow' : 'Decline';
      button.style.cssText = 'margin:12px 8px 0 0;padding:8px 16px;border:0;border-radius:6px;background:white;color:#10213b;cursor:pointer';
      button.onclick = () => choose(allowed);
      prompt.append(button);
    }
    settings.onclick = () => { prompt.hidden = false; prompt.querySelector('button').focus(); };
    prompt.hidden = typeof read(key) === 'boolean';
    body.append(prompt);
    if (read(key) === true) startAnalytics();
  }
})();
