const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const fixture=require('./fixtures/scoreboard.json');
function feed(){const d=structuredClone(fixture),c=d.events[0].competitions[0];c.venue={fullName:'Tower Hill Arena',address:{city:'Gainesville',state:'FL'}};c.broadcasts=[{names:['SEC Network']}];c.odds=[{details:'FLA -31.5',overUnder:140.5,provider:{name:'DraftKings'}}];c.competitors.forEach((t,i)=>{t.homeAway=i?'away':'home';t.records=[{type:'total',summary:'7-2'},{type:i?'road':'home',summary:'3-1'}];});const upcoming=structuredClone(d.events[0]);upcoming.id='future';upcoming.date='2026-12-06T20:00:00Z';upcoming.status.type={state:'pre',completed:false,name:'STATUS_SCHEDULED'};d.events.push(upcoming);return d;}
test.beforeEach(async({page})=>{await page.clock.install({time:new Date('2026-12-06T15:00:00Z')});await page.clock.pauseAt(new Date('2026-12-06T15:00:00Z'));await page.route(/^https:\/\//,r=>r.abort());});
test('score cards show supplied context and internal team-tab links',async({page})=>{
 const d=feed();await page.route('**/scoreboard?**',r=>r.fulfill({json:d}));await page.goto('/scores.html');await expect(page.locator('.live-score-card')).toHaveCount(d.events.length);
 const card=page.locator('[data-game-id="401926138"]');await expect(card).toContainText('SEC Network');await expect(card).toContainText('Tower Hill Arena · Gainesville, FL');await expect(card).toContainText('Spread: FLA -31.5 · Total: 140.5 · DraftKings');await expect(card).toContainText('7-2 overall');
 for(const tab of ['roster','stats','schedule'])await expect(card.locator('a[href="team.html?id=26#'+tab+'"]').first()).toBeVisible();
 await expect(page.locator('.score-clock')).toContainText('Sunday, December 6, 2026');await expect(page.locator('#score-date')).toHaveValue('2026-12-06');await expect(page.locator('.score-total').filter({hasText:'Live now'})).toContainText('1');await expect(page.locator('.score-total').filter({hasText:'Upcoming'})).toContainText('1');
 await page.clock.resume();
 expect((await new AxeBuilder({page}).include('#live-scoreboard').analyze()).violations).toEqual([]);
 for(const width of [1920,1366,768,390,320]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
 await card.locator('a[href="team.html?id=26#roster"]').click();await expect(page.getByRole('tab',{name:'Roster',exact:true})).toHaveAttribute('aria-selected','true');
});
test('date strip, countdown, pause and both Top 25 sources work',async({page})=>{
 const d=feed(),requests=[];await page.route('**/scoreboard?**',r=>{requests.push(r.request().url());return r.fulfill({json:d});});await page.goto('/scores.html');await expect(page.locator('.live-score-card')).toHaveCount(d.events.length);
 await expect(page.locator('#score-countdown')).toHaveText('Next refresh in 90s');await page.clock.runFor(5000);await expect(page.locator('#score-countdown')).toHaveText('Next refresh in 85s');await expect(page.locator('.score-clock')).toContainText('10:00:05');
 await page.getByRole('button',{name:'Pause updates',exact:true}).click();const n=requests.length;await page.clock.runFor(120000);expect(requests.length).toBe(n);await expect(page.locator('#score-countdown')).toHaveText('Auto-refresh paused');
 await page.locator('#live-top25').check();const espn=d.events.filter(e=>e.competitions[0].competitors.some(c=>c.curatedRank?.current>=1&&c.curatedRank.current<=25)).length;await expect(page.locator('.live-score-card')).toHaveCount(espn);
 await page.selectOption('#live-rank-source','kenpom');const kp=await page.evaluate(events=>events.filter(e=>e.competitions[0].competitors.some(c=>{const n=CBB_DATA.teams.find(t=>String(t.id)===String(c.team.id))?.rank;return Number.isFinite(n)&&n>=1&&n<=25;})).length,d.events);await expect(page.locator('.live-score-card')).toHaveCount(kp);await expect(page.locator('.score-total').first()).toContainText(String(kp));
 await page.getByRole('button',{name:'Next day',exact:true}).click();await expect(page.locator('#score-date')).toHaveValue('2026-12-07');await expect.poll(()=>requests.at(-1)).toContain('dates=20261207');await page.getByRole('button',{name:'Today',exact:true}).click();await expect(page.locator('#score-date')).toHaveValue('2026-12-06');
 await page.getByRole('button',{name:'Resume updates',exact:true}).click();await expect(page.locator('#score-countdown')).toHaveText('Next refresh in 90s');const resumed=requests.length;await page.clock.runFor(89000);expect(requests.length).toBe(resumed);await page.clock.runFor(1000);await expect.poll(()=>requests.length).toBe(resumed+1);
});
test('date changes discard late responses and failed dates show unavailable totals',async({page})=>{
 let release;await page.route('**/scoreboard?**',async r=>{const day=new URL(r.request().url()).searchParams.get('dates');if(day==='20261207'){await new Promise(resolve=>release=resolve);await r.fulfill({json:{events:[]}}).catch(()=>{});}else if(day==='20261208')await r.abort();else await r.fulfill({json:feed()});});
 await page.goto('/scores.html');await expect(page.locator('.live-score-card')).toHaveCount(feed().events.length);await page.getByRole('button',{name:'Next day',exact:true}).click();await expect.poll(()=>typeof release).toBe('function');await page.getByRole('button',{name:'Today',exact:true}).click();await expect(page.locator('.live-score-card')).toHaveCount(feed().events.length);release();await expect(page.locator('.live-score-card')).toHaveCount(feed().events.length);
 await page.locator('#score-date').fill('2026-12-08');await expect(page.locator('#live-scoreboard')).toContainText('Scores unavailable');await expect(page.locator('.score-total strong').first()).toHaveText('—');
});


test('double-click game card compares its teams and ordinary links stay independent',async({page})=>{
 const d=feed();await page.route('**/scoreboard?**',r=>r.fulfill({json:d}));
 await page.goto('/scores.html');
 const card=page.locator('[data-game-id="401926138"]');
 const ids=d.events[0].competitions[0].competitors.map(c=>String(c.team.id));
 const compare=card.locator('.score-compare-link');
 await expect(compare).toHaveAttribute('href','head-to-head.html?teams='+ids.join(',')+'#comparison');
 await card.locator('.score-card-heading').dblclick();
 await expect(page).toHaveURL(url=>url.pathname.endsWith('/head-to-head.html')&&url.searchParams.get('teams')===ids.join(',')&&url.hash==='#comparison');
 await expect(page.getByRole('tab',{name:'Side by side',exact:true})).toHaveAttribute('aria-selected','true');
 await page.goto('/scores.html');
 await card.locator('a[href="team.html?id=26#roster"]').click();
 await expect(page.getByRole('tab',{name:'Roster',exact:true})).toHaveAttribute('aria-selected','true');
 await page.goto('/scores.html');await compare.click();
 await expect(page.getByRole('tab',{name:'Side by side',exact:true})).toHaveAttribute('aria-selected','true');
});
