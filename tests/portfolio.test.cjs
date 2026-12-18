// Run with Node and playwright-core installed. CHROMIUM_PATH can point to a local browser.
// node --test tests/portfolio.test.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright-core');
const origin = 'https://portfolio.test';
const root = path.resolve(__dirname, '../dist');
let browser;

before(async () => {
    require('node:child_process').execFileSync(process.execPath,[path.resolve(__dirname,'../tools/build.cjs')]);
    browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH,
        args: ['--enable-unsafe-swiftshader']
    });
});
after(async () => browser?.close());

async function visit(t, options = {}, route = '/') {
    const page = await browser.newPage({
        viewport: { width: 1200, height: 800 },
        reducedMotion: 'reduce',
        ...options
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    // Keep the entire run local, including contact-form checks.
    await page.route('**/*', request => {
        const url = new URL(request.request().url());
        if (url.origin !== origin) return request.abort();
        const file = path.resolve(root, '.' + (url.pathname.endsWith('/') ? url.pathname+'index.html' : url.pathname));
        if (!file.startsWith(root+path.sep)) return request.abort();
        return request.fulfill({ path: file });
    });
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    await page.goto(origin + route);
    await page.evaluate(() => document.fonts.ready);
    return page;
}

test('motion, wheel landings, audio toggle and preview selection', async t => {
    const p = await visit(t, {reducedMotion: 'no-preference'});
    await p.locator('#cosmos').waitFor({ state: 'visible' });
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'false');
    await p.click('#sound');
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'true');
    await p.click('#sound');
    await p.mouse.move(600, 300);
    for (const id of ['devbrain-ai','sentinel-ai']) {
        await p.mouse.wheel(0, 120);
        await p.waitForFunction(id => Math.abs(scrollY-document.getElementById(id).offsetTop)<1, id);
    }
    const preview = p.locator('#sentinel-ai .display');
    const position = { x: 255, y: 140 };
    await preview.hover({position});
    const frame = Number(await preview.getAttribute('data-frame'));
    assert.ok(frame>0);
    await preview.click({position});
    assert.equal(await p.locator('.counter').innerText(), (frame+1)+' / 7');
    await p.keyboard.press('Escape');
    await p.click('#motion');
    assert.equal(await p.locator('#motion').getAttribute('aria-label'), 'Play animations');
});

test('the lens slows the probe, respects pause and remains keyboard accessible', async t => {
    const p = await visit(t);
    assert.equal(await p.evaluate(() => state.probeTime), 0);
    await p.click('#motion');
    await p.hover('.portal');
    await p.waitForFunction(() => state.pull > .9);
    const start = await p.evaluate(() => [state.time, state.probeTime]);
    await p.waitForFunction(time => state.time > time+.2, start[0]);
    const end = await p.evaluate(() => [state.time, state.probeTime]);
    assert.ok(end[1]-start[1] < (end[0]-start[0])*.25);
    await p.click('#motion');
    const frozen = await p.evaluate(() => state.probeTime);
    await p.focus('.portal');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.body.dataset.scene === 'devbrain-ai');
    assert.equal(await p.evaluate(() => state.probeTime), frozen);
});

test('project filters, keyboard navigation and all full-resolution images', async t => {
    const p = await visit(t);
    await p.click('header [href="#archive"]');
    for (const [filter, count] of [['live',3], ['ai',4], ['all',10]]) {
        await p.click('[data-filter="'+filter+'"]');
        assert.equal(await p.locator('summary:visible').count(), count);
    }
    let total = 0;
    for (const entry of await p.locator('summary').all()) {
        await entry.focus();
        assert.equal(await p.locator('.index-preview strong').textContent(), await entry.locator('strong').textContent());
        await p.locator('.index-preview img').evaluate(img => img.decode());
        await p.keyboard.press('Enter');
        await p.locator('#viewer[open]').waitFor();
        const count = await p.locator('.thumbs button').count();
        for (let i=0; i<Math.max(1,count); i++) {
            if (i) await p.keyboard.press('ArrowRight');
            await p.locator('.lightbox img').evaluate(img => img.decode());
            total++;
        }
        await p.keyboard.press('Escape');
        assert.ok(await entry.evaluate(el => document.activeElement === el));
    }
    assert.equal(total, 41);
});

test('phone navigation, skill controls, reduced motion and contact payload', async t => {
    const p = await visit(t, {hasTouch:true, viewport:{width:360,height:740}});
    assert.ok(await p.locator('html.paused').count());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await p.tap('header [href="#about"]');
    await p.tap('.choices button:nth-child(3)');
    assert.match(await p.locator('#skills p:visible').textContent(), /PostgreSQL/);
    await p.tap('header [href="#contact"]');
    assert.equal(await p.locator('form').evaluate(el => el.checkValidity()), false);
    await p.fill('[name=name]', 'Local test');
    await p.fill('[name=email]', 'test@example.com');
    await p.fill('[name=message]', 'Local check');
    await p.evaluate(() => {
        document.querySelector('form').addEventListener('submit', e => {
            e.preventDefault();
            window.payload = Object.fromEntries(new FormData(e.target));
        });
    });
    await p.tap('form button');
    const data = await p.evaluate(() => window.payload);
    assert.equal(data._next, 'https://walidchyboub.com/thankyou.html');
    assert.equal(data.message, 'Local check');
});

test('native project details and return links work without JavaScript', async t => {
    const p = await visit(t, {javaScriptEnabled:false});
    await p.click('header [href="#archive"]');
    await p.click('#autosphere summary');
    assert.ok(await p.locator('#autosphere .report-text').isVisible());
    for (const file of ['404.html', 'thankyou.html']) {
        await p.goto(origin + '/' + file);
        assert.equal(await p.locator('a.pill').getAttribute('href'), '/');
    }
});

test('keyboard map flight, screenshot inspection and return to the same planet', async t => {
    const p = await visit(t, {reducedMotion:'no-preference'});
    await p.keyboard.press('m');
    await p.locator('#atlas[open]').waitFor();
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.locator('.coordinates h3').innerText(), 'Sentinel AI');
    await p.click('.launch');
    await p.locator('#viewer[open]').waitFor();
    assert.equal(await p.locator('#viewer-title').innerText(), 'Sentinel AI');
    await p.click('[data-screen="2"]');
    assert.equal(await p.locator('.counter').innerText(), '3 / 7');
    await p.click('.thumbnails-toggle');
    await p.click('.plus');
    assert.equal(await p.locator('.scale').textContent(), '150%');
    assert.ok(await p.locator('.lightbox').evaluate(el => el.scrollWidth > el.clientWidth));
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#viewer.inspecting').count(), 0);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.world[aria-pressed=true]').getAttribute('aria-label'), 'Sentinel AI');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(), 0);
});

test('mobile map selects every planet, including after rotation and resize', async t => {
    const p = await visit(t, {hasTouch:true,viewport:{width:390,height:844}});
    await p.tap('.launchers [data-map]');
    const planets = p.locator('.world');
    assert.equal(await planets.count(), 10);
    const first = planets.first();
    const old = await first.boundingBox();
    await p.mouse.move(164,300);
    await p.mouse.down();
    await p.mouse.move(273,326,{steps:8});
    await p.mouse.up();
    await p.waitForFunction(left => Math.abs(document.querySelector('.world').getBoundingClientRect().x-left)>10,old.x);
    await p.setViewportSize({width:360,height:735});
    for (const button of await planets.all()) {
        await button.tap();
        assert.equal(await p.locator('.coordinates h3').innerText(),await button.getAttribute('aria-label'));
    }
    await p.tap('.launch');
    assert.equal(await p.locator('#viewer-title').innerText(), 'Daleel');
    await p.tap('.dismiss');
    await p.tap('.map-close');
    await p.tap('header [href="#contact"]');
    await p.focus('input[name=name]');
    await p.keyboard.type('m');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('shared screenshot opens the intended workflow and can be copied', async t => {
    const path = '/#food-relay/screen/3';
    const p = await visit(t,{},path);
    assert.equal(await p.locator('#viewer-title').innerText(), 'Food Relay');
    assert.equal(await p.locator('.counter').textContent(), '3 / 10');
    await p.evaluate(() => { navigator.clipboard.writeText = async value => window.link = value; });
    await p.click('.share-frame');
    assert.equal(await p.evaluate(() => window.link), 'https://walidchyboub.com/projects/food-relay/#screen/3');
});

test('all ten case studies have canonical URLs, structured data, readable HTML and working screenshots', async t => {
    const fs = require('node:fs');
    const sitemap = fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
    const routes = [...sitemap.matchAll(/<loc>https:\/\/walidchyboub.com(\/projects\/[^/]+\/)<\/loc>/g)];
    assert.equal(routes.length,10);
    const p = await visit(t);
    for (const [,route] of routes) {
        const html = fs.readFileSync(path.join(root,route,'index.html'),'utf8');
        assert.ok(html.includes('<h1 id="viewer-title">'));
        await p.goto(origin+route);
        const title = await p.locator('h1').textContent();
        const meta = JSON.parse(await p.locator('[type="application/ld+json"]').textContent());
        assert.equal(meta.name,title);
        const setup = await p.locator('.setup-link').getAttribute('href');
        assert.ok(setup.startsWith(meta.codeRepository+'#'));
        assert.match(setup, /#[a-z-]+$/);
        assert.equal(meta.url,'https://walidchyboub.com'+route);
        assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),meta.url);
        await p.locator('.lightbox img').evaluate(img=>img.decode());
        assert.ok(await p.locator('.case-next').getAttribute('href'));
    }
    await p.goto(origin+'/projects/sentinel-ai/#screen/3');
    assert.equal(await p.locator('.counter').textContent(),'3 / 7');
    await p.locator('.lightbox img').evaluate(img=>img.decode());
    await p.locator('.case-next').click();
    assert.equal(await p.locator('h1').textContent(),'LifeOS');
});

test('Daleel case study opens a working bilingual demo', async t => {
    const p = await visit(t, {viewport:{width:375,height:812}}, '/projects/daleel/');
    assert.match(await p.innerText('.case-head .eyebrow'), /^10 /);
    await p.click('.tour button[data-screen="2"]');
    await p.locator('.lightbox img').evaluate(img=>img.decode());
    assert.equal(await p.textContent('.counter'), '3 / 4');
    await p.click('.case-head [href="/demos/daleel/"]');
    await p.selectOption('#kind','renew');
    await p.locator('#items input').first().check();
    await p.click('#language');
    await p.reload();
    assert.equal(await p.getAttribute('html','dir'), 'rtl');
    assert.equal(await p.textContent('#count'), '1 / 4');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 375);
});

test('project search handles technologies, empty matches and keyboard selection', async t => {
    const p = await visit(t);
    await p.keyboard.press('Control+k');
    await p.fill('#finder input','no-such-tool');
    assert.ok(await p.locator('.no-results').isVisible());
    await p.fill('#finder input','AI');
    assert.equal(await p.locator('.result:visible').count(),3);
    await p.fill('#finder input','Python');
    assert.equal(await p.locator('.result:visible').count(),3);
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#viewer-title').innerText(),'Sentinel AI');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('Last Light accepts mobile aim, pauses, loses a ship and retries', async t => {
    const p=await visit(t,{hasTouch:true,viewport:{width:390,height:844}});
    await p.tap('#fly');
    await p.tap('.fly');
    await p.touchscreen.tap(195,417);
    assert.match(await p.textContent('.course'),/Black hole/);
    await p.tap('.burn');
    await p.keyboard.press('p');
    assert.equal(await p.getAttribute('#flight','data-state'),'paused');
    await p.keyboard.press('p');
    await p.waitForSelector('.restart');
    assert.equal(await p.textContent('.flight-end h2'),'Signal lost');
    await p.tap('.restart');
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('Space');
    await p.waitForSelector('#flight[data-state=aim]');
    assert.equal(await p.textContent('.crew'),'1 / 1');
    await p.tap('.flight-pause');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('rescue all four crew by aiming on the chart and replay from mission one', async t => {
    const p=await visit(t,{viewport:{width:1000,height:820}},'/#rescue');
    await p.click('.fly');
    const routes=[
        [[.19,.26],[.78,.08]],
        [[.63,.03],[.96,.68],[.23,1]],
        [[.82,.98],[.99,.13],[.18,.04],[.84,.03]]
    ];
    for(const [i,route] of routes.entries()) {
        for(const [x,y] of route) {
            await p.mouse.click(200+x*600,105+y*600);
            assert.equal(await p.locator('.course.danger').count(),0);
            await p.click('.burn');
            await p.waitForSelector('#flight:not([data-state=moving])');
        }
        assert.equal(await p.innerText('.flight-end h2'),i===2?'Everyone is home':'Crew safe');
        await p.click('.restart');
    }
    assert.match(await p.textContent('.mission-name'),/First contact/);
    assert.equal(await p.textContent('.crew'),'0 / 1');
});

test('the same burn runs out of time near a deadline and cannot cross the chart boundary', async t => {
    const p=await visit(t);
    const events=await p.evaluate(()=>{
        const r=new Rescue(0);
        r.aim=[-.08,1];
        const outside=r.plot().at(-1).event;
        r.time=r.route.hours-.1;
        return [outside,r.plot().at(-1).event];
    });
    assert.deepEqual(events,['adrift','late']);
});
