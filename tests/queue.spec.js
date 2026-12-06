const {test,expect}=require('@playwright/test');
const scoreboard=require('./fixtures/scoreboard.json');
test.beforeEach(async({page})=>page.route(/^https:\/\//,r=>r.abort()));
test('sort all filtered players before paging and combine roster filters',async({page})=>{
  await page.goto('/players.html');await expect(page.locator('#directory-table tbody tr')).toHaveCount(100);
  await page.selectOption('#directory-conf','ACC');
  const expected=await page.evaluate(()=>CBBUI.playerRows().filter(p=>p.team.conf==='ACC').map(p=>p.stats?.avgPoints).filter(Number.isFinite).map(n=>Number(n.toFixed(1))).sort((a,b)=>b-a));
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.locator('#directory-table th').nth(6).getByRole('button').click();await page.locator('#directory-table th').nth(6).getByRole('button').click();
  await expect(page.locator('#directory-status')).toContainText('1–100 shown');
  const values=()=>page.locator('#directory-table tbody tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[6].textContent)));
  expect(await values()).toEqual(expected.slice(0,100));await page.getByRole('button',{name:'Next',exact:true}).click();expect(await values()).toEqual(expected.slice(100,200));
  await page.selectOption('#player-position','G');await page.selectOption('#player-class','Freshman');
  const count=await page.evaluate(()=>CBBUI.playerRows().filter(p=>p.team.conf==='ACC'&&p.position==='G'&&p.className==='Freshman').length);
  await expect(page.locator('#directory-table tbody tr')).toHaveCount(count);
  const stat=await page.evaluate(()=>{const row=document.querySelector('#directory-table tbody tr'),name=row.cells[0].querySelector('a').textContent,p=CBBUI.playerRows().find(p=>p.name===name);return {actual:row.cells[8].textContent,expected:String(p.stats.minutes??'—')};});expect(stat.actual).toBe(stat.expected);
  for(const width of [1366,768,390,320]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
});
test('conference selection reverses records and preserves totals',async({page})=>{
  await page.goto('/conferences.html');await page.selectOption('#directory-conf','SEC');
  const result=await page.evaluate(()=>{const source=CBBAnalytics.conferenceMatchups(CBB_DATA.data).filter(p=>p.a==='SEC'||p.b==='SEC');const rows=[...document.querySelectorAll('#directory-results table:last-of-type tbody tr')];return {expected:source.map(p=>['SEC',p.a==='SEC'?p.b:p.a,p.a==='SEC'?p.wins:p.losses,p.a==='SEC'?p.losses:p.wins]),actual:rows.map(r=>[r.cells[0].textContent,r.cells[1].textContent,+r.cells[2].textContent,+r.cells[3].textContent])};});
  // The matchup table is inside its scroll wrapper, after the summary table.
  const actual=await page.locator('#directory-results table').last().locator('tbody tr').evaluateAll(rows=>rows.map(r=>[r.cells[0].textContent,r.cells[1].textContent,+r.cells[2].textContent,+r.cells[3].textContent]));expect(actual).toEqual(result.expected);
  const wins=actual.reduce((n,r)=>n+r[2],0),losses=actual.reduce((n,r)=>n+r[3],0);await expect(page.locator('.conference-summary')).toContainText(`${wins}–${losses}`);
});
test('HS recruiting excludes ambiguous names and transfers, keeps numeric sorting',async({page})=>{
  await page.goto('/players.html');await expect(page.locator('#directory-table')).toBeVisible();
  const result=await page.evaluate(()=>{window.CBB_SUPPLEMENTS={rosterRecruits:[{name:'One Player',committedTo:{name:'Duke'},ranking:10,stars:5,year:2025},{name:'Transfer Player',committedTo:{name:'Other'},ranking:20,stars:4,year:2024},{name:'Duplicate Player',committedTo:{name:'Duke'},ranking:30,stars:4,year:2023},{name:'Duplicate Player',committedTo:{name:'Duke'},ranking:40,stars:3,year:2024}]};return [...CBBRecruiting.match(['One Player','Transfer Player','Duplicate Player'].map((name,i)=>({id:String(i),name,team:{name:'Duke'}})))];});
  expect(result).toEqual([['0',{rank:10,stars:5,year:2025}]]);
});
test('live ranks and compact checkbox labels',async({page})=>{
  await page.route('**/scoreboard?**',r=>r.fulfill({json:scoreboard}));await page.goto('/scores.html');await expect(page.locator('.live-score-card')).toHaveCount(scoreboard.events.length);
  const ranks=await page.evaluate(()=>[...document.querySelectorAll('.live-score-team .score-team-name')].map(a=>({actual:a.querySelector('.live-kenpom')?.textContent.trim(),rank:CBB_DATA.teams.find(t=>String(t.id)===new URL(a.href).searchParams.get('id'))?.rank})));expect(ranks.length).toBeGreaterThan(0);for(const r of ranks)if(Number.isFinite(r.rank))expect(r.actual).toBe('#'+r.rank);
  const box=await page.locator('#live-top25').boundingBox(),label=await page.locator('.live-checkbox').first().boundingBox();expect(box.width).toBe(16);expect(box.height).toBe(16);expect(label.height).toBeGreaterThanOrEqual(44);
});
