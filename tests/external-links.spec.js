const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const scoreboard=require('./fixtures/scoreboard.json');
// Reduced ESPN summary response, game 401926138, checked 2026-12-06.
const summary={header:{id:'401926138',competitions:[{date:'2026-12-06T04:30Z',status:{type:{state:'post',completed:true,detail:'Final/OT'}},competitors:[{team:{displayName:'UCLA Bruins'},score:'89',winner:true},{team:{displayName:'Gonzaga Bulldogs'},score:'81',winner:false}]}]},boxscore:{players:[{team:{displayName:'Gonzaga Bulldogs'},statistics:[{labels:['MIN','PTS','FG','3PT','FT','REB','AST','TO','STL','BLK','OREB','DREB','PF'],athletes:[{athlete:{displayName:'Braden Huff'},starter:true,didNotPlay:false,stats:['35','13','5-11','0-1','3-4','7','4','1','0','2','3','4','3']},{athlete:{displayName:'Parker Jefferson'},starter:false,didNotPlay:true,stats:[]}],totals:['','81','29-70','8-29','15-20','37','14','11','5','5','8','29','16']}]}],teams:[{team:{displayName:'Gonzaga Bulldogs'},statistics:[{name:'fieldGoalPct',displayValue:'41',label:'Field Goal %'}]},{team:{displayName:'UCLA Bruins'},statistics:[{name:'fieldGoalPct',displayValue:'54',label:'Field Goal %'}]}]}};
test.beforeEach(async({page})=>{await page.route(/^https:\/\//,r=>r.abort());await page.route('**/summary?event=*',r=>r.fulfill({json:summary}));});
async function link(page,url,label='External test link'){await page.evaluate(({url,label})=>{const a=document.createElement('a');a.href=url;a.textContent=label;a.id='external-test-link';document.querySelector('main').prepend(a);},{url,label});return page.locator('#external-test-link');}
test('the live scoreboard Gamecast link opens game details in place',async({page})=>{
 await page.route('**/scoreboard?**',r=>r.fulfill({json:scoreboard}));await page.goto('/scores.html');
 await page.locator('.live-score-card a[href*="401926138"]').click();await expect(page.locator('#external-panel')).toBeVisible();await expect(page.getByText('Braden Huff',{exact:true})).toBeVisible();await expect(page).toHaveURL(/scores.html$/);
});
test('box scores open in a drawer and close without losing directory state',async({page})=>{
 await page.goto('/scores.html');await page.fill('#directory-search','Duke');const before=page.url();const a=await link(page,'https://www.espn.com/mens-college-basketball/boxscore/_/gameId/401926138');
 await a.click();const panel=page.getByRole('dialog',{name:'Game details & box score'});await expect(panel).toBeVisible();await expect(panel.getByText('W · 89',{exact:true})).toBeVisible();await expect(panel.getByText('L · 81',{exact:true})).toBeVisible();await expect(panel.getByText('Braden Huff',{exact:true})).toBeVisible();await expect(panel.getByRole('img',{name:'DNP',exact:true})).toBeVisible();expect(page.url()).toBe(before);
 expect((await new AxeBuilder({page}).include('#external-panel').analyze()).violations).toEqual([]);
 for(const width of [1366,768,390,320]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await expect(panel.getByRole('button',{name:'← Back to OmniStats AI'})).toBeInViewport();}
 await panel.getByRole('button',{name:'← Back to OmniStats AI'}).click();await expect(panel).not.toBeVisible();await expect(page.locator('#directory-search')).toHaveValue('Duke');await expect(a).toBeFocused();
 await a.click();await expect(panel).toBeVisible();await page.goBack();await expect(panel).not.toBeVisible();await expect(page.locator('#directory-search')).toHaveValue('Duke');
 await a.click();await expect(panel).toBeVisible();await page.keyboard.press('Escape');await expect(panel).not.toBeVisible();await expect(a).toBeFocused();
});
test('general sources embed with an explicit new-tab fallback, including comparison sources',async({page})=>{
 await page.route('https://example.org/source',r=>r.fulfill({contentType:'text/html',body:'<h1>Embedded source</h1>'}));await page.goto('/teams.html');
 const a=await link(page,'https://example.org/source');await a.click();const panel=page.locator('#external-panel');await expect(panel.locator('iframe')).toHaveAttribute('src','https://example.org/source');await expect(panel.getByText(/Some websites block/)).toBeVisible();await expect(panel.getByRole('link',{name:'Open original website in a new tab'})).toHaveAttribute('target','_blank');
 await panel.getByRole('button',{name:'← Back to OmniStats AI'}).click();await expect(panel).not.toBeVisible();await expect(panel.locator('iframe')).toHaveCount(0);
 await page.goto('/head-to-head.html');await page.locator('.personnel-details summary').first().click();const source=page.locator('.personnel-method a').filter({hasText:'ESPN'}).first();await source.click();await expect(panel).toBeVisible();await page.keyboard.press('Escape');await expect(source).toBeFocused();await expect(page.locator('.personnel-details[open]')).toHaveCount(2);
});
test('external sources return to an already open methodology drawer',async({page})=>{
 await page.goto('/index.html');await page.getByRole('button',{name:'Data & methodology',exact:true}).click();
 await page.evaluate(()=>{const a=document.createElement('a');a.href='https://example.org/method';a.textContent='Method source';a.id='nested-source';document.querySelector('dialog[open]').append(a);});
 await page.locator('#nested-source').click();await expect(page.locator('#external-panel')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#external-panel')).not.toBeVisible();await expect(page.locator('#nested-source')).toBeFocused();await expect(page.locator('dialog[open]')).toHaveCount(1);
});
test('failed game feeds remain recoverable and late responses cannot reopen a closed panel',async({page})=>{
 await page.route('**/summary?event=*',r=>r.abort());await page.goto('/teams.html');const a=await link(page,'https://www.espn.com/mens-college-basketball/game?gameId=401926138');await a.click();await expect(page.getByText(/ESPN game details could not be loaded/)).toBeVisible();
 await page.route('**/summary?event=*',r=>r.fulfill({json:summary}));await page.getByRole('button',{name:'Refresh box score'}).click();await expect(page.getByText('Braden Huff',{exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#external-panel')).not.toBeVisible();
 await page.route('**/summary?event=*',async r=>{await new Promise(resolve=>setTimeout(resolve,250));await r.fulfill({json:summary}).catch(()=>{});});await a.click();await page.keyboard.press('Escape');await expect(page.locator('#external-panel')).not.toBeVisible();await expect(page.locator('#external-panel .external-panel-content')).toBeEmpty();
});
test('internal navigation, downloads and modifier clicks retain their normal behavior',async({page,context})=>{
 await page.goto('/teams.html');const a=await link(page,'https://example.org/source');const popup=context.waitForEvent('page');await a.click({modifiers:['ControlOrMeta']});await (await popup).close();await expect(page.locator('#external-panel')).toHaveCount(0);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Players',exact:true}).click();await expect(page).toHaveURL(/players.html/);await expect(page.locator('#external-panel')).toHaveCount(0);
});

