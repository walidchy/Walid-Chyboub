// Run with Node and playwright-core installed. CHROMIUM_PATH can point to a local browser.
// node --test tests/portfolio.test.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright-core');
const origin = 'https://portfolio.test';
const fs = require('node:fs');
const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'orbit-test-'));
let browser;

before(async () => {
    // Exercise the same first build as CI, even after a previous local preview.
    const build = path.resolve(__dirname,'../tools/build.cjs');
    require('node:child_process').execFileSync(process.execPath,[build, '--test-output'], {
        cwd: root
    });
    browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH,
        args: ['--enable-unsafe-swiftshader']
    });
});
after(async () => {
    await browser?.close();
    fs.rmSync(root,{recursive:true,force:true});
});

// Keep the entire run local, including contact-form checks.
function serve(page) {
    return page.route('**/*', request => {
        const url = new URL(request.request().url());
        if (url.origin !== origin) return request.abort();
        const file = path.resolve(root, '.' + (url.pathname.endsWith('/') ? url.pathname+'index.html' : url.pathname));
        if (!file.startsWith(root+path.sep)) return request.abort();
        return request.fulfill({ path: file });
    });
}

async function visit(t, options = {}, route = '/') {
    const page = await browser.newPage({
        viewport: { width: 1200, height: 800 },
        reducedMotion: 'reduce',
        ...options
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await serve(page);
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    await page.goto(origin + route);
    await page.evaluate(() => document.fonts.ready);
    return page;
}

test('current social artwork, navigation and hero clearance across breakpoints', async t => {
    const p = await visit(t);
    const card = await p.locator('meta[property="og:image"]').getAttribute('content');
    assert.equal(card, 'https://walidchyboub.com/images/event-horizon.jpg');
    assert.equal(await p.locator('meta[name="twitter:image"]').getAttribute('content'),card);
    assert.deepEqual(await p.evaluate(async src => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [img.naturalWidth,img.naturalHeight];
    },new URL(card).pathname),[1200,630]);
    assert.deepEqual(await p.evaluate(() => Array.from(document.querySelectorAll('a[href^="#"]'))
        .filter(a => !document.getElementById(a.hash.slice(1))).map(a => a.href)),[]);
    for (const [width,height] of [[320,568],[375,812],[667,375],[768,1024],[1366,768]]) {
        await p.setViewportSize({width,height});
        await p.waitForFunction(w => state.width === w,width);
        assert.ok(await p.evaluate(() => {
            const button = document.querySelector('.hero .enter').getBoundingClientRect();
            return headline.offsetTop > state.cy + state.radius && button.bottom < innerHeight &&
                document.documentElement.scrollWidth === innerWidth;
        }),String(width));
    }
});

test('motion, native scrolling, silent homepage and preview selection', async t => {
    const p = await visit(t, {reducedMotion: 'no-preference'});
    await p.locator('#cosmos').waitFor({ state: 'visible' });
    await p.mouse.move(600, 300);
    await p.mouse.wheel(0,120);
    await p.waitForFunction(() => scrollY > 0);
    await p.waitForTimeout(650);
    assert.ok(await p.evaluate(() => scrollY < innerHeight/2));
    for (const id of ['devbrain-ai','sentinel-ai']) {
        await p.evaluate(id => document.getElementById(id).scrollIntoView(), id);
        await p.waitForFunction(id => Math.abs(scrollY-document.getElementById(id).offsetTop)<1, id);
    }
    const preview = p.locator('#sentinel-ai .display');
    const position = { x: 255, y: 140 };
    await preview.hover({position});
    const frame = Number(await preview.getAttribute('data-frame'));
    assert.ok(frame>0);
    await preview.click({position});
    assert.equal(await p.locator('.counter').innerText(), (frame+1)+' / 8');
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
    await p.waitForFunction(() => {
        const portal = document.querySelector('.portal');
        const rect = portal.getBoundingClientRect();
        const offset = new DOMMatrix(getComputedStyle(portal,'::after').transform);
        return Math.abs(rect.left + rect.width/2 + offset.e - state.cx) < 1 &&
            Math.abs(rect.top + rect.height/2 + offset.f - state.cy) < 1;
    });
    const frozen = await p.evaluate(() => state.probeTime);
    await p.focus('.portal');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.body.dataset.scene === 'nexus');
    assert.equal(await p.evaluate(() => state.probeTime), frozen);
});

test('a project is marked as new for its first sixty days', async t => {
    const p = await visit(t);
    for (const [day, signs] of [['2027-01-20',['card-assas']], ['2027-04-01',[]]]) {
        await p.clock.setFixedTime(day);
        await p.reload();
        assert.deepEqual(await p.$$eval('.project-card:has([data-sign=New])', cards => cards.map(card => card.id)), signs, day);
    }
});

test('project filters, keyboard navigation and all full-resolution images', async t => {
    const p = await visit(t);
    await p.click('header [href="#archive"]');
    for (const [filter, count] of [['live',6], ['ai',5], ['security',3], ['full-stack',11], ['frontend',3], ['all',15]]) {
        await p.click('[data-filter="'+filter+'"]');
        assert.equal(await p.locator('summary:visible').count(), count);
        // The number that the filter shows, and its name for a screen reader, which is without it.
        assert.equal(await p.getAttribute('[data-filter="'+filter+'"]','data-count'), String(count));
    }
    assert.equal(await p.getByRole('button',{name:'Live demos',exact:true}).count(), 1);
    let total = 0;
    for (const entry of await p.locator('summary').all()) {
        await entry.focus();
        await entry.locator('.window img').evaluate(img => img.decode());
        await p.keyboard.press('Enter');
        await p.locator('#viewer[open]').waitFor();
        const count = await p.locator('.thumbs button').count();
        assert.ok(count >= 5 && count <= 10);
        const seen = new Set();
        for (let i=0; i<count; i++) {
            if (i) await p.keyboard.press('ArrowRight');
            await p.locator('.lightbox img').evaluate(img => img.decode());
            const selected = p.locator('.thumbs [aria-pressed=true] img');
            await selected.evaluate(img => img.decode());
            assert.equal(await p.locator('.counter').textContent(), (i+1)+' / '+count);
            const src = await p.locator('.lightbox img').getAttribute('src');
            assert.ok(!seen.has(src));
            seen.add(src);
            const description = await p.locator('figcaption').textContent();
            assert.equal(await p.locator('.lightbox img').getAttribute('alt'),description);
            assert.equal(await selected.evaluate(img=>img.parentElement.getAttribute('aria-label')),
                (i+1)+' of '+count+' — '+description);
            total++;
        }
        await p.keyboard.press('Escape');
        assert.ok(await entry.evaluate(el => document.activeElement === el));
    }
    assert.equal(total, 115);
});

test('About shows the workshop still and puts each project on its big screen', async t => {
    const p = await visit(t, {}, '/#about');
    const picture = p.locator('.workshop img');
    assert.match(await picture.getAttribute('alt'),/astronaut/);
    assert.equal(await p.locator('.workshop canvas').count(),0);
    for (const [name,project] of [['Sentinel AI','sentinel-ai'],['LifeOS','lifeos'],['DevBrain AI','devbrain-ai']]) {
        await p.locator('#skills button').getByText(name,{exact:true}).click();
        assert.equal(await p.locator('#skills a:visible').getAttribute('href'), '/projects/'+project+'/');
        await p.waitForFunction(slug => { const img = document.querySelector('.workshop img'); return img.src.endsWith('/workshop/'+slug+'.webp') && img.complete && img.naturalWidth; },project);
    }
    // He answers a click with a line of his own.
    const box = await p.locator('.workshop').boundingBox();
    await p.mouse.click(box.x+box.width*.36,box.y+box.height*.36);
    await p.locator('.bubble.out').waitFor();
    assert.ok((await p.textContent('.bubble')).length > 5);
    const files = await p.locator('.bio [download]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
    assert.deepEqual(files,['Walid-Chyboub-fr.pdf']);
    for (const name of files) assert.ok(fs.readFileSync(path.join(root,name)).toString('latin1').startsWith('%PDF-'));
});

test('the live workshop opens on the same pose, turns with a drag and picks projects from its monitors', async t => {
    const p = await visit(t, {}, '/?workshopRenderer=webgl#about');
    await p.locator('.workshop.live canvas').waitFor({timeout:40000});
    const frame = () => p.evaluate(() => document.querySelector('.workshop canvas').getBoundingClientRect().toJSON());
    const box = await frame();
    // The monitor at the right shows LifeOS until it is picked.
    await p.mouse.click(box.x+box.width*.7,box.y+box.height*.27);
    assert.equal(await p.locator('#skills [aria-pressed=true]').textContent(),'LifeOS');
    await p.mouse.move(box.x+box.width*.5,box.y+box.height*.8);
    await p.mouse.down();
    await p.mouse.move(box.x+box.width*.2,box.y+box.height*.8,{steps:4});
    await p.mouse.up();
    // The turned scene has nothing where that monitor was.
    await p.locator('#skills button').getByText('DevBrain AI',{exact:true}).click();
    await p.mouse.click(box.x+box.width*.7,box.y+box.height*.2);
    assert.equal(await p.locator('#skills [aria-pressed=true]').textContent(),'DevBrain AI');
});

test('the live workshop starts on a page that opens at About, where it is reported out of sight and in sight at once', async t => {
    const p = await visit(t, {}, '/?workshopRenderer=webgl#about');
    // Now and then a browser delivers both reports together. Here it always does.
    await p.addInitScript(() => {
        const Real = window.IntersectionObserver;
        window.IntersectionObserver = class extends Real {
            constructor(run,options) {
                super((seen,self) => {
                    const now = seen.at(-1), desk = now.target.matches('.workshop') && now.isIntersecting;
                    run(desk ? [{target:now.target,isIntersecting:false},...seen] : seen,self);
                },options);
            }
        };
    });
    await p.reload();
    await p.locator('.workshop.live canvas').waitFor({timeout:30000});
});

test('phone navigation, project links, reduced motion and contact payload', async t => {
    const p = await visit(t, {hasTouch:true, viewport:{width:360,height:740}});
    assert.ok(await p.locator('html.paused').count());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    assert.equal(await p.locator('#fly, #flight').count(),0);
    assert.equal(await p.locator('.hero .enter').getAttribute('href'),'#projects');
    await p.tap('header [href="#about"]');
    await p.tap('#skills button:nth-of-type(3)');
    assert.match(await p.locator('#skills a:last-child').textContent(), /PostgreSQL/);
    await p.tap('header [href="#contact"]');
    assert.equal(await p.locator('form').evaluate(el => el.checkValidity()), false);
    await p.fill('[name=name]', '   ');
    assert.equal(await p.locator('[name=name]').evaluate(el=>el.checkValidity()),false);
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
    assert.equal(await p.locator('.coordinates h3').innerText(), 'ATHAR');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.locator('.coordinates h3').innerText(), 'DevBrain AI');
    await p.click('.launch');
    await p.locator('#viewer[open]').waitFor();
    assert.equal(await p.locator('#viewer-title').innerText(), 'DevBrain AI');
    await p.click('[data-screen="2"]');
    assert.equal(await p.locator('.counter').innerText(), '3 / 8');
    await p.click('.thumbnails-toggle');
    await p.click('.plus');
    assert.equal(await p.locator('.scale').textContent(), '150%');
    assert.ok(await p.locator('.lightbox').evaluate(el => el.scrollWidth > el.clientWidth));
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#viewer.inspecting').count(), 0);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.world[aria-pressed=true]').getAttribute('aria-label'), 'DevBrain AI');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(), 0);
});

test('the headline parts around the pointer and heals, and the clock shows the time in Morocco', async t => {
    const p = await visit(t, {reducedMotion:'no-preference'});
    await p.locator('.starname').waitFor({state:'attached'});
    assert.equal(await p.locator('.hero h1').innerText(), 'WALID CHYBOUB');
    const box = await p.locator('.hero h1').boundingBox();
    const mask = () => p.evaluate(() => document.querySelector('.hero h1').style.maskImage);
    await p.mouse.move(box.x+box.width/2, box.y+box.height/2);
    await p.mouse.move(box.x+box.width/2+20, box.y+box.height/2, {steps:4});
    await p.waitForFunction(() => document.querySelector('.hero h1').style.maskImage.includes('radial-gradient'));
    await p.mouse.move(5, 5);
    await p.waitForFunction(() => !document.querySelector('.hero h1').style.maskImage);
    assert.equal(await mask(), '');
    const shown = await p.locator('.clocks b').first().innerText();
    const hour = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Casablanca',hour:'2-digit',minute:'2-digit'});
    assert.ok([0,-60000].map(ago => hour.format(Date.now()+ago)).includes(shown.slice(0,5)), shown);
});

test('mobile map selects every planet, including after rotation and resize', async t => {
    const p = await visit(t, {hasTouch:true,viewport:{width:390,height:844}});
    await p.tap('.launchers [data-map]');
    const planets = p.locator('.world');
    assert.equal(await planets.count(), 15);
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
    assert.equal(await p.locator('#viewer-title').innerText(), 'Books Library');
    await p.tap('.dismiss');
    await p.tap('.map-close');
    await p.tap('header [href="#contact"]');
    await p.focus('input[name=name]');
    await p.keyboard.type('m');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('moving hero stays within the mobile viewport after entering work', async t => {
    const p = await visit(t, {
        viewport:{width:375,height:812}, isMobile:true, hasTouch:true,
        deviceScaleFactor:2, reducedMotion:'no-preference'
    });
    await p.locator('.hero .enter').tap();
    await p.waitForFunction(() => state.journey > .98);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),375);
    assert.ok(await p.evaluate(() => {
        const canvas = document.querySelector('#cosmos');
        return canvas.width*canvas.height < 612000 && canvas.getContext('webgl2').getError() === 0;
    }));
});

test('reactor restores its WebGL resources and remains still after pause', async t => {
    const p = await visit(t, {reducedMotion:'no-preference'});
    await p.locator('#cosmos').waitFor({state:'visible'});
    await p.waitForFunction(() => state.activation === 1);
    await p.click('#motion');
    const spin = await p.evaluate(() => state.spin);
    await p.evaluate(() => {
        const canvas = document.querySelector('#cosmos');
        const gl = canvas.getContext('webgl2');
        if (gl.getError() !== gl.NO_ERROR) throw Error('Reactor draw failed');
        const extension = gl.getExtension('WEBGL_lose_context');
        canvas.addEventListener('webglcontextlost', () => {
            setTimeout(() => extension.restoreContext(), 150);
        }, {once:true});
        extension.loseContext();
    });
    await p.locator('#cosmos').waitFor({state:'hidden'});
    await p.locator('#cosmos').waitFor({state:'visible'});
    assert.equal(await p.evaluate(() => state.spin),spin);
    assert.equal(await p.locator('html.static-sky').count(),0);
});

test('touch case studies work with WebGL disabled and reduced motion', async t => {
    const p = await visit(t, {viewport:{width:360,height:740},hasTouch:true});
    await p.addInitScript(() => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...args) {
            return type.startsWith('webgl') ? null : context.call(this,type,...args);
        };
    });
    await p.reload();
    assert.ok(await p.locator('.portal').evaluate(portal => {
        const backdrop = getComputedStyle(portal,'::before');
        const mark = getComputedStyle(portal,'::after');
        const {x,y,width,height} = portal.getBoundingClientRect();
        return backdrop.backgroundImage.includes('reactor.webp') && mark.backgroundImage.includes('wc.svg') &&
            getComputedStyle(portal).isolation === 'isolate' && Number(backdrop.zIndex) < 0 &&
            mark.opacity === '1' && document.elementFromPoint(x+width/2,y+height/2).closest('.portal') === portal;
    }));
    await p.locator('.hero .enter').tap();
    assert.equal(await p.evaluate(() => typeof window.drawCosmos),'undefined');
    for (const [index,name] of ['NEXUS','ATHAR','DevBrain AI','Sentinel AI','LifeOS'].entries()) {
        await p.locator('.modules a').nth(index).tap();
        await p.locator('#viewer[open]').waitFor();
        assert.equal(await p.locator('#viewer-title').innerText(),name);
        await p.keyboard.press('Escape');
    }
    for (const width of [320,390,768,900,1366]) {
        await p.setViewportSize({width,height:768});
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
});

test('shared screenshot opens the intended workflow and can be copied', async t => {
    const path = '/#food-relay/screen/3';
    const p = await visit(t,{},path);
    assert.equal(await p.locator('#viewer-title').innerText(), 'Food Relay');
    assert.equal(await p.locator('.counter').textContent(), '3 / 8');
    await p.evaluate(() => { navigator.clipboard.writeText = async value => window.link = value; });
    await p.click('.share-frame');
    assert.equal(await p.evaluate(() => window.link), 'https://walidchyboub.com/projects/food-relay/#screen/3');
});

test('all fifteen case studies have canonical URLs, structured data, readable HTML and working screenshots', async t => {
    const fs = require('node:fs');
    const sitemap = fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
    const routes = [...sitemap.matchAll(/<loc>https:\/\/walidchyboub.com(\/projects\/[^/]+\/)<\/loc>/g)];
    assert.equal(routes.length,15);
    const p = await visit(t);
    const entries = await p.locator('.directory details').evaluateAll(rows => rows.map(row => ({
        slug:row.querySelector('.report').dataset.gallery, cover:row.querySelector('img[data-full]').dataset.full,
        repo:row.querySelector('a[href^="https://github.com/"]').href
    })));
    assert.equal(new Set(entries.map(e=>e.repo)).size,15);
    for (const [,route] of routes) {
        const html = fs.readFileSync(path.join(root,route,'index.html'),'utf8');
        assert.ok(html.includes('<h1 id="viewer-title">'));
        await p.goto(origin+route);
        const title = await p.locator('h1').textContent();
        const schemas = (await p.locator('[type="application/ld+json"]').allTextContents()).map(text => JSON.parse(text));
        const meta = schemas.find(data => data['@type'] === 'SoftwareSourceCode');
        const crumbs = schemas.find(data => data['@type'] === 'BreadcrumbList');
        assert.deepEqual(crumbs.itemListElement.map(item => item.name), ['Home', 'Projects', title]);
        assert.equal(meta.name,title);
        const entry = entries.find(e=>route === '/projects/'+e.slug+'/');
        assert.equal(meta.codeRepository,entry.repo);
        assert.equal(meta.image,'https://walidchyboub.com/'+entry.cover);
        assert.equal(await p.locator('.thumbs button').count(),meta.associatedMedia.length);
        assert.equal(await p.locator('.lightbox img').getAttribute('src'),entry.cover);
        assert.ok(!html.includes(String.fromCodePoint(0x2197)));
        const setup = await p.locator('.setup-link').getAttribute('href');
        assert.ok(setup.startsWith(meta.codeRepository+'#'));
        assert.match(setup, /#[a-z-]+$/);
        assert.equal(meta.url,'https://walidchyboub.com'+route);
        assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),meta.url);
        await p.locator('.lightbox img').evaluate(img=>img.decode());
        assert.ok(await p.locator('.case-next').getAttribute('href'));
    }
    await p.goto(origin+'/projects/sentinel-ai/#screen/3');
    assert.equal(await p.locator('.counter').textContent(),'3 / 8');
    await p.locator('.lightbox img').evaluate(img=>img.decode());
    await p.locator('.case-next').click();
    assert.equal(await p.locator('h1').textContent(),'LifeOS');
});

test('featured cards show the whole picture behind their name at every width', async t => {
    for (const width of [900,1366,1671]) {
        const p = await visit(t,{viewport:{width,height:900}});
        const cards = p.locator('.modules a');
        assert.equal(await cards.count(),5);
        for (const card of await cards.all()) {
            const [box,picture] = [await card.boundingBox(),await card.locator('img').boundingBox()];
            assert.ok(Math.abs(picture.width-box.width) < 4 && Math.abs(picture.height-box.height) < 4,`${width}: ${JSON.stringify({box,picture})}`);
            assert.ok(box.height < box.width*.62);
        }
        await p.close();
    }
});

test('Daleel case study opens a working bilingual demo', async t => {
    const p = await visit(t, {viewport:{width:375,height:812}}, '/projects/daleel/');
    assert.match(await p.innerText('.case-head .eyebrow'), /^11 /);
    await p.click('.tour button[data-screen="2"]');
    await p.locator('.lightbox img').evaluate(img=>img.decode());
    assert.equal(await p.textContent('.counter'), '3 / 8');
    await p.click('.case-head [href="/demos/daleel/"]');
    await p.waitForSelector('#cards .tile');
    assert.equal(await p.locator('#cards .tile').count(),50);
    await p.click('#unlock');
    await p.click('#key-list [value=lost]');
    await p.check('#key-list [value=perte]');
    await p.click('#key-next');
    await p.click('#key-next');
    await p.click('#send-plan');
    assert.match(await p.inputValue('#transfer-link'), /\/demos\/daleel\/#liste1=h$/);
    assert.ok(await p.isVisible('#transfer-code'));
    await p.click('#transfer-close');
    await p.click('#close');
    await p.click('#expand');
    await p.click('#paths [data-path=lost]');
    assert.equal(await p.locator('#plan-items input').count(),4);
    await p.click('#close');
    await p.fill('#query','قطار');
    await p.click('a[href="#train"]');
    await p.click('#show-counter');
    assert.match(await p.innerText('#phrase-ary'), /التران/);
    await p.click('#counter-close');
    await p.locator('#items input').first().check();
    await p.click('#back');
    await p.fill('#query','');
    await p.click('a[href="#passport"]');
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
    assert.equal(await p.locator('.result:visible').count(),5);
    // The field of a project finds it too, and stands under its name.
    await p.fill('#finder input','productivity');
    assert.deepEqual(await p.locator('.result:visible').evaluateAll(all=>all.map(r=>[r.querySelector('strong').textContent,r.querySelector('small').textContent])),[['LifeOS','Productivity']]);
    await p.fill('#finder input','Python');
    assert.equal(await p.locator('.result:visible').count(),6);
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#viewer-title').innerText(),'ATHAR');
    assert.match(await p.textContent('.case-head .eyebrow'),/^02 +\/ +Moroccan crafts/);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('standalone keyboard navigation works before a click and tracks focus', async t => {
    const p = await visit(t,{},'/projects/devbrain-ai/#screen/99');
    const counter = () => p.locator('.counter').textContent();
    assert.equal(await counter(),'1 / 8');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await counter(),'8 / 8');
    await p.locator('.thumbs button').nth(1).click();
    assert.equal(await counter(),'2 / 8');
    for (const [key,n] of [['ArrowRight',3],['End',8],['Home',1]]) {
        await p.keyboard.press(key);
        assert.equal(await counter(),n+' / 8');
        assert.ok(await p.locator('.thumbs [aria-pressed=true]').evaluate(el=>el===document.activeElement));
    }
});

test('swipe changes slides only at normal scale', async t => {
    const p = await visit(t,{hasTouch:true,viewport:{width:375,height:812}},'/projects/notebookcw/');
    const swipe = () => p.locator('.lightbox').evaluate(el => {
        const finger = x => new Touch({identifier:1,target:el,clientX:x,clientY:90});
        el.dispatchEvent(new TouchEvent('touchstart',{touches:[finger(240)]}));
        el.dispatchEvent(new TouchEvent('touchend',{changedTouches:[finger(35)],cancelable:true}));
    });
    await swipe();
    assert.equal(await p.textContent('.counter'),'2 / 7');
    await p.tap('.previous');
    await p.tap('.previous');
    assert.equal(await p.textContent('.counter'),'7 / 7');
    await p.tap('.thumbnails-toggle');
    await p.tap('.plus');
    await swipe();
    assert.equal(await p.textContent('.counter'),'7 / 7');
});

test('without scripts the intro stays hidden and gallery links resolve', async t => {
    const p = await visit(t,{javaScriptEnabled:false});
    assert.ok(await p.locator('#startup').isHidden());
    await p.goto(origin+'/projects/security-lab/');
    const links = p.locator('.screen-links a');
    assert.equal(await links.count(),10);
    assert.match(await links.first().getAttribute('href'), /review\.webp/);
    assert.match(await links.nth(1).getAttribute('href'), /finding\.webp/);
    assert.match(await links.nth(2).getAttribute('href'), /portal\.webp/);
    assert.match(await links.nth(3).getAttribute('href'), /payload\.webp/);
    const [reply] = await Promise.all([p.waitForResponse(r=>r.url().endsWith('angular.webp')),links.nth(7).click()]);
    assert.equal(reply.status(),200);
});

test('startup is bypassed for reduced motion and returning visitors', async t => {
    const p = await visit(t);
    assert.ok(await p.locator('#startup').isHidden());
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.reload();
    await p.locator('#startup').waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('orbit:visited')),'1');
    await p.reload({waitUntil:'domcontentloaded'});
    assert.ok(await p.locator('#startup').isHidden());
});

test('a slow brand image cannot trap the visitor', async t => {
    const p = await visit(t,{reducedMotion:'no-preference'});
    for (const skip of ['button','escape',false]) {
        await p.evaluate(()=>sessionStorage.clear());
        let resume;
        const held = new Promise(resolve=>{resume=resolve;});
        await p.route('**/brand/wc.svg',async r=>{await held; await r.fallback();},{times:1});
        await p.reload({waitUntil:'commit'});
        try {
            await p.locator('#startup').waitFor({state:'visible'});
            if (skip === 'button') await p.click('#startup button');
            if (skip === 'escape') await p.keyboard.press('Escape');
            await p.locator('#startup').waitFor({state:'hidden',timeout:skip?1200:3600});
            assert.ok(await p.locator('h1').isVisible());
        } finally { resume(); }
        await p.waitForLoadState();
    }
});

test('project pages share the home icon and serve the SVG', async t => {
    const p = await visit(t);
    const icon = () => p.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href');
    const home = await icon();
    assert.ok(home.startsWith('/favicon.svg'));
    await p.goto(origin+'/projects/books-library/');
    assert.equal(await icon(), home);
    assert.ok(await p.evaluate(async url => (await (await fetch(url)).text()).includes('<svg'), home));
});

test('all cards keep working links, readable stacks and single-row actions', async t => {
    const p = await visit(t, {}, '/#archive');
    const cards = p.locator('.project-card');
    assert.equal(await cards.count(), 15);
    assert.equal(await cards.locator(':scope > .actions a:text-is("Live demo")').count(), 6);
    for (const card of await cards.all()) {
        const slug = await card.locator('.report').getAttribute('data-gallery');
        const actions = card.locator(':scope > .actions');
        assert.equal(await actions.locator('a').first().getAttribute('href'), '/projects/'+slug+'/');
        assert.equal(await actions.locator('a').last().getAttribute('href'),
            await card.locator('.report .actions a').last().getAttribute('href'));
        assert.equal(await card.locator('.stack span').count(), 4);
        assert.equal(await card.locator(':scope > p').textContent(), await card.locator('details').getAttribute('data-summary'));
        await card.scrollIntoViewIfNeeded();
        for (const img of await card.locator('summary img').all()) await img.evaluate(el => el.decode());
    }
    for (const [width,height] of [[320,640],[375,812],[390,844],[768,1024],[844,390],[1366,850],[1440,900]]) {
        await p.setViewportSize({width, height});
        assert.ok(await p.evaluate(() => {
            const controls = [...document.querySelectorAll('header a, header button')].filter(el => el.offsetWidth);
            const bounds = controls.map(el => el.getBoundingClientRect());
            const readable = ['header nav a','.stack span','.filters button'].every(selector =>
                parseFloat(getComputedStyle(document.querySelector(selector)).fontSize) >= 12);
            return readable && bounds.every((box,i) => box.left >= 0 && box.right <= innerWidth &&
                (!i || bounds[i-1].right <= box.left + 1));
        }), 'Navigation at '+width);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
        assert.ok(await cards.evaluateAll(items => items.every(card => {
            const links = Array.from(card.querySelectorAll(':scope > .actions a'));
            return card.scrollWidth <= card.clientWidth && links.every(a =>
                a.offsetHeight >= 44 && a.offsetTop === links[0].offsetTop);
        })), 'Card actions at '+width);
    }
    await p.keyboard.press('Control+k');
    await p.fill('#finder input', 'full stack security');
    assert.equal(await p.locator('.result:visible strong').textContent(), 'Sentinel AI');
    await p.fill('#finder input', 'ML');
    assert.equal(await p.locator('.result:visible').count(), 5);
});

test('case studies expose architecture and stable galleries at narrow widths', async t => {
    const p = await visit(t, {hasTouch:true}, '/#archive');
    const paths = await p.locator('.project-card > .actions a:first-child').evaluateAll(links => links.map(a => a.href));
    assert.equal(paths.length, 15);
    for (const url of paths) {
        await p.goto(url);
        assert.equal(await p.locator('.story li').count(), 3);
        assert.equal(await p.locator('.story h2').first().textContent(), 'Overview');
        assert.equal(await p.locator('.report-copy h3, .report-copy h4').count(), 0);
        assert.deepEqual((await p.locator('.build h2.topic').allTextContents()).slice(0,3),
            ['Built with','Architecture','Technical challenge']);
        for (const width of [320,768]) {
            await p.setViewportSize({width,height:812});
            await p.locator('.lightbox img').evaluate(img => img.decode());
            const box = await p.locator('.showroom').boundingBox();
            await p.locator('.thumbs button').last().click();
            await p.locator('.lightbox img').evaluate(img => img.decode());
            await p.locator('.lightbox:not([aria-busy])').waitFor();
            const portrait = await p.locator('.lightbox img').evaluate(i => i.naturalHeight > i.naturalWidth);
            const height = (await p.locator('.showroom').boundingBox()).height;
            if (portrait) assert.ok(height > box.height && (await p.locator('.lightbox img').boundingBox()).height > 300);
            else assert.equal(height, box.height);
            assert.ok(await p.locator('.viewer-body').evaluate(el => el.scrollWidth <= el.clientWidth), url);
            await p.click('.next');
            assert.match(await p.locator('.counter').textContent(), /^1 /);
        }
    }
    await p.setViewportSize({width:320,height:700});
    await p.tap('.thumbnails-toggle');
    await p.tap('.plus');
    assert.equal(await p.locator('.scale').textContent(),'150%');
    assert.ok(await p.locator('.viewer-bar').evaluate(el => el.scrollWidth <= el.clientWidth));
    await p.tap('.fit');
    assert.ok(await p.locator('.case-head').isVisible());
});

test('slow project changes hide the old screenshot and ignore late responses', async t => {
    const p = await visit(t,{},'/#archive');
    const gate = Promise.withResolvers();
    const pending = Promise.withResolvers();
    await p.route('**/security-lab/*/review.webp', async route => {
        pending.resolve();
        await gate.promise;
        await route.fallback();
    });
    await p.click('#notebookcw summary');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    await p.click('.case-next');
    try {
        await pending.promise;
        assert.equal(await p.textContent('#viewer-title'),'Security Lab');
        assert.equal(await p.locator('.lightbox img').isVisible(),false);
        assert.match(await p.textContent('figcaption'),/Loading/);
        await p.click('.case-next');
        await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    } finally {
        gate.resolve();
    }
    await p.waitForLoadState('networkidle');
    assert.equal(await p.textContent('#viewer-title'),'Books Library');
    assert.match(await p.getAttribute('.lightbox img','src'),/books-library/);
    assert.equal(await p.textContent('figcaption'),await p.getAttribute('.lightbox img','alt'));
});

test('slide history survives refresh and avoids repeated selections', async t => {
    const p = await visit(t,{},'/projects/sentinel-ai/#screen/3');
    await p.click('.next');
    assert.equal(p.url(),origin+'/projects/sentinel-ai/#screen/4');
    await p.reload();
    await p.locator('.thumbs button').first().waitFor();
    assert.equal(await p.textContent('.counter'),'4 / 8');
    await p.locator('.thumbs button').nth(3).click();
    await p.goBack();
    await p.waitForFunction(() => document.querySelector('.counter').textContent === '3 / 8');
    await p.goForward();
    await p.waitForFunction(() => document.querySelector('.counter').textContent === '4 / 8');
});

test('collection navigation and return to the originating card', async t => {
    const p = await visit(t,{},'/#archive');
    await p.click('[data-filter=live]');
    await p.click('#moviesports summary');
    await p.click('.case-next');
    assert.equal(await p.textContent('#viewer-title'),'Daleel');
    await p.click('.case-prev');
    await p.click('.case-prev');
    assert.equal(await p.textContent('#viewer-title'),'AMAN');
    await p.click('.case-prev');
    await p.click('.case-prev');
    assert.equal(await p.textContent('#viewer-title'),'Books Library');
    await p.keyboard.press('Escape');
    await p.click('[data-filter=security]');
    await p.click('#card-security-lab > .actions a:first-child');
    await p.click('.case-next');
    assert.equal(await p.textContent('h1'),'Sentinel AI');
    await p.click('.dismiss');
    await p.locator('#card-security-lab').waitFor();
    assert.equal(await p.locator('.project-card:visible').count(),3);
    await p.waitForFunction(() => document.activeElement.closest('#card-security-lab'));
    assert.ok(await p.locator('#card-security-lab').evaluate(el => el.getBoundingClientRect().top < innerHeight));
});

test('a cover can frame one part of its screen', async t => {
    const p = await visit(t, {viewport:{width:1366,height:850}}, '/#archive');
    // Left, top, width and height of the part, then the full width of the frame.
    for (const [slug,left,top,width,height,full] of [['genesis',300,90,560,350,1440],['nexus',190,0,1250,710,1440]]) {
        const shown = await p.locator('#card-'+slug+' .crop').evaluate(crop => {
            const img = crop.firstElementChild;
            return [-img.offsetLeft/img.offsetWidth, (crop.offsetTop-img.offsetTop)/img.offsetWidth, crop.offsetWidth/img.offsetWidth, crop.offsetWidth/crop.offsetHeight];
        });
        [left/full,top/full,width/full,width/height].forEach((part,i) => assert.ok(Math.abs(shown[i]-part) < .012, slug+' '+i+': '+shown[i]+' for '+part));
    }
    assert.equal(await p.locator('.project-card .crop').count(),2);
    // A phone gets the smaller preview, framed the same way.
    const phone = await visit(t, {viewport:{width:390,height:844},isMobile:true,hasTouch:true}, '/#archive');
    const preview = phone.locator('#card-genesis .crop img');
    assert.match(await preview.getAttribute('src'),/\/preview\.webp$/);
    assert.ok(Math.abs(await preview.evaluate(img => img.parentElement.offsetWidth/img.offsetWidth) - 560/1440) < .012);
});

test('Security Lab opens on its review', async t => {
    const p = await visit(t, {viewport:{width:1440,height:900}}, '/projects/security-lab/');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    assert.equal(await p.textContent('figcaption'),'Twelve findings, placed on the way of a request');
    assert.equal((await p.locator('.tour button').first().textContent()).trim(),'See where each check belongs');
    assert.equal(await p.locator('.tour button').first().getAttribute('aria-pressed'),'true');
});

test('a frame much wider than the others stands as tall as them', async t => {
    const p = await visit(t, {viewport:{width:1440,height:900}}, '/projects/genesis/');
    const frame = p.locator('.lightbox:not([aria-busy]) img');
    await frame.waitFor();
    const size = async () => { const box = await frame.boundingBox(); return [box.width,box.height,(await p.locator('.lightbox').boundingBox()).height]; };
    // The simulation frames have no empty band: they are wide, and take the width they need.
    let [width,height,stage] = await size();
    assert.ok(await p.locator('.lightbox.wide').count() && width > height*2 && height > stage-2, width+'x'+height+' in '+stage);
    for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => /^5/.test(document.querySelector('.counter').textContent.trim()) && !document.querySelector('.lightbox[aria-busy]'));
    [width,height,stage] = await size();
    assert.ok(!await p.locator('.lightbox.wide').count() && height > stage-2 && Math.abs(width/height-1.6) < .02, width+'x'+height);
});

test('verified covers and technical evidence remain accessible', async t => {
    const p = await visit(t, {viewport:{width:1366,height:850}}, '/#archive');
    const {cards} = require('../tools/cards.cjs'), cut = new Map(cards().map(({name,source}) => [name,source]));
    for (const [slug, screen, phone] of [['lifeos','dashboard','phone'],['notebookcw','answer','phone'],['security-lab','review','phone']]) {
        const src = await p.locator('#card-'+slug+' .window img').getAttribute('src');
        if (slug === 'security-lab') {
            assert.match(src,/^images\/galleries\/security-lab\/v[0-9a-f]{12}\//);
            assert.ok(src.endsWith('/'+screen+'.webp'));
        } else {
            assert.equal(src,'images/galleries/'+slug+'/'+screen+'.webp');
        }
        assert.equal(await p.locator('#card-'+slug+' .phone img').getAttribute('src'),'/images/cards/'+slug+'-phone.webp');
        assert.equal(cut.get(slug+'-phone'),'images/galleries/'+slug+'/'+phone+'.webp');
    }
    await p.goto(origin+'/projects/sentinel-ai/');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    assert.ok((await p.locator('.lightbox img').boundingBox()).width > 700);
    assert.ok((await p.locator('.report-copy').boundingBox()).y < 895);
    await p.getByRole('button',{name:/91.35% F1/}).click();
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Results');
    await p.goto(origin+'/projects/books-library/#screen/5');
    await p.setViewportSize({width:375,height:812});
    await p.locator('.lightbox.portrait img').waitFor();
    assert.ok((await p.locator('.lightbox img').boundingBox()).width > 180);
});

test('filtered search respects the selected collection', async t => {
    const p = await visit(t,{},'/#archive');
    await p.click('[data-filter=live]');
    await p.click('#search');
    assert.equal(await p.locator('.result:visible').count(),6);
    await p.fill('#finder input','Sentinel');
    assert.match(await p.innerText('.no-results'),/Live demos/);
    await p.fill('#finder input','moviesports');
    await p.keyboard.press('Enter');
    assert.equal(await p.textContent('.viewer-name'),'Project 3 / 6');
    await p.click('.case-next');
    assert.equal(await p.textContent('#viewer-title'),'Daleel');
});

test('filter history restores the selected category and count', async t => {
    const p = await visit(t,{},'/#archive');
    await p.click('[data-filter=security]');
    await p.click('[data-filter=frontend]');
    await p.goBack();
    await p.locator('[data-filter=security][aria-pressed=true]').waitFor();
    assert.equal(await p.textContent('#total'),'03');
    await p.goForward();
    await p.locator('[data-filter=frontend][aria-pressed=true]').waitFor();
    assert.ok(await p.locator('#card-daleel').isVisible());
});

test('a deep-linked preview returns keyboard focus to its card', async t => {
    const p = await visit(t,{},'/?filter=live#moviesports/screen/2');
    assert.equal(await p.innerText('.counter'),'2 / 8');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.activeElement.matches('#moviesports summary'));
    assert.equal(new URL(p.url()).hash,'#card-moviesports');
    assert.equal(await p.locator('.project-card:visible').count(),6);
});

test('conflicting card and filter URLs resolve to a visible card', async t => {
    const p = await visit(t,{},'/?filter=security#card-daleel');
    await p.locator('#card-daleel').waitFor();
    assert.equal(await p.getAttribute('[data-filter=all]','aria-pressed'),'true');
    assert.equal(new URL(p.url()).search,'');
});

test('failed downloads can be retried without changing slides', async t => {
    const p = await visit(t,{},'/projects/sentinel-ai/');
    await p.route('**/sentinel-ai/live-events.webp',r=>r.abort(),{times:1});
    await p.click('.next');
    await p.locator('.retry-frame').waitFor();
    assert.ok(await p.locator('.thumbnails-toggle').isDisabled());
    const url = p.url();
    await p.click('.retry-frame');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    assert.equal(p.url(),url);
    assert.equal(await p.textContent('.counter'),'2 / 8');
    assert.ok(await p.locator('.thumbnails-toggle').isEnabled());
});

test('rapid slide changes keep only the newest decoded frame', async t => {
    const p = await visit(t,{},'/projects/lifeos/');
    await p.evaluate(() => {
        const buttons = document.querySelectorAll('.thumbs button');
        for (const n of [4,2,0,5,1,3]) buttons[n].click();
    });
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    assert.match(await p.getAttribute('.lightbox img','src'),/timetable\.webp$/);
    assert.equal(await p.innerText('figcaption'),await p.getAttribute('.lightbox img','alt'));
    assert.equal(new URL(p.url()).hash,'#screen/4');
});

test('reselecting the current frame preserves the decoded image', async t => {
    const p = await visit(t,{},'/projects/devbrain-ai/');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    const same = await p.evaluate(() => {
        const before = document.querySelector('.lightbox img');
        document.querySelector('.thumbs button').click();
        return before === document.querySelector('.lightbox img');
    });
    assert.ok(same);
});

test('magnified arrow keys pan and Escape restores the expand control', async t => {
    const p = await visit(t,{},'/projects/food-relay/');
    await p.click('.thumbnails-toggle');
    await p.click('.plus');
    const x = await p.locator('.lightbox').evaluate(el=>el.scrollLeft);
    await p.keyboard.press('ArrowRight');
    assert.ok(await p.locator('.lightbox').evaluate(el=>el.scrollLeft)>x);
    assert.equal(await p.textContent('.counter'),'1 / 8');
    await p.keyboard.press('Escape');
    assert.ok(await p.locator('.thumbnails-toggle').evaluate(el=>document.activeElement===el));
});

test('invalid slide links normalize without losing case or filter', async t => {
    const p = await visit(t,{},'/projects/sentinel-ai/?filter=security#screen/-1');
    for (const hash of ['#screen/0','#screen/03','#screen/1e2','#screen/99999999999999999999']) {
        await p.evaluate(value => { location.hash = value; },hash);
        await p.waitForFunction(()=>location.hash === '#screen/1');
        assert.equal(await p.textContent('.counter'),'1 / 8');
        assert.equal(new URL(p.url()).search,'?filter=security');
    }
});

test('every workflow button and image caption matches its case metadata', async t => {
    const p = await visit(t,{},'/#archive');
    const paths = await p.locator('.project-card > .actions a:first-child').evaluateAll(a=>a.map(link=>link.href));
    assert.equal(paths.length,15);
    for (const path of paths) {
        await p.goto(path);
        const media = (await p.locator('[type="application/ld+json"]').allTextContents()).map(text => JSON.parse(text)).find(data => data['@type'] === 'SoftwareSourceCode').associatedMedia;
        const tour = p.locator('.tour button');
        assert.equal(await tour.count(),media.length);
        for (const [i,frame] of media.entries()) {
            await tour.nth(i).click();
            await p.locator('.lightbox:not([aria-busy]) img').waitFor();
            assert.equal(await p.textContent('figcaption'),frame.caption);
            assert.equal('/'+await p.getAttribute('.lightbox img','src'),new URL(frame.contentUrl).pathname);
        }
    }
});

test('phone portrait navigation stays reachable after a thumbnail jump', async t => {
    const p = await visit(t,{hasTouch:true,viewport:{width:375,height:812}},'/projects/books-library/');
    await p.locator('.thumbs button').last().tap();
    await p.locator('.lightbox.portrait img').waitFor();
    const control = await p.locator('.next').boundingBox();
    assert.ok(control.y >= 60 && control.y + control.height <= 812);
    await p.tap('.next');
    assert.equal(await p.innerText('.counter'),'1 / 5');
    assert.match(await p.textContent('.case-stack'),/Tailwind\u00a0CSS/);
});

test('WC icons preserve native sizes and simplify the smallest frame', async t => {
    const ico = fs.readFileSync(path.join(root, 'favicon.ico'));
    assert.equal(ico.readUInt16LE(4), 3);
    for (const [index, size] of [16,32,48].entries()) {
        const pos = 6 + 16 * index;
        const png = fs.readFileSync(path.join(root, 'brand', 'favicon-'+size+'.png'));
        assert.deepEqual([ico[pos],ico[pos+1],png.readUInt32BE(16),png.readUInt32BE(20)],Array(4).fill(size));
        const start = ico.readUInt32LE(pos+12);
        assert.ok(ico.subarray(start,start+ico.readUInt32LE(pos+8)).equals(png));
    }
    const p = await visit(t, {}, '/favicon.svg');
    for (const size of [16,20,21,32,48]) {
        await p.setViewportSize({width:size,height:size});
        assert.equal(await p.locator('circle').isVisible(),size >= 28);
        assert.equal(await p.locator('.small').isVisible(),size <= 20);
        assert.equal(await p.locator('.regular').isVisible(),size > 20);
        assert.equal(await p.locator('path:visible').count(),2);
    }
});

test('WC stays visible across mobile and project navigation', async t => {
    const p = await visit(t);
    assert.equal(await p.locator('#sound, audio, script[src*=sound]').count(),0);
    for (const width of [320,355,356,375,480]) {
        await p.setViewportSize({width,height:720});
        assert.ok(await p.locator('header .brand img').isVisible());
        assert.ok(await p.evaluate(() => {
            const boxes = Array.from(document.querySelectorAll('header a,header button'), el => el.getBoundingClientRect());
            return boxes.every((box,i) => box.width && box.right <= innerWidth && (!i || box.left >= boxes[i-1].right));
        }), 'Mobile navigation at '+width);
    }
    await p.locator('.signature').scrollIntoViewIfNeeded();
    await p.waitForFunction(() => ['.brand img','.startup-mark img','.startup-name','.signature']
        .every(selector => document.querySelector(selector)?.naturalWidth > 0));
    assert.ok(await p.locator('.portal').evaluate(el =>
        getComputedStyle(el,'::after').backgroundImage.includes('/brand/wc.svg')));
    await p.goto(origin+'/projects/security-lab/');
    for (const [width,file] of [[320,'wc.svg'],[960,'horizontal.svg']]) {
        await p.setViewportSize({width,height:720});
        await p.waitForFunction(src => {
            const img = document.querySelector('.viewer-name img');
            return img.currentSrc === src && img.complete && img.naturalWidth > 0;
        }, origin+'/brand/'+file);
    }
});

test('studies with results link directly to the reported evidence', async t => {
    const p = await visit(t,{viewport:{width:375,height:812}});
    for (const [slug,label] of [['nexus','55 checked tasks'],['devbrain-ai','Citation check'],['sentinel-ai','91.35% F1'],['lifeos','Browser and API checks'],['athar','49 questions']]) {
        await p.goto(origin+'/projects/'+slug+'/');
        await p.locator('.case-facts button').filter({hasText:label}).click();
        assert.equal(await p.evaluate(() => document.activeElement.textContent),'Results');
        const report = p.locator('.build [data-jump] + p a.evidence');
        assert.match(await report.getAttribute('href'), /^https:\/\/github\.com\/walidchy\//);
        assert.equal(await p.evaluate(() => document.querySelector('.viewer-body').scrollWidth <= innerWidth),true);
    }
});

test('every card stands its first screen in a window and opens the complete gallery', async t => {
    const p = await visit(t,{viewport:{width:390,height:844}},'/#archive');
    const covers = p.locator('summary .window img');
    assert.equal(await covers.count(),15);
    assert.equal(await p.locator('summary .phone img').count(),15);
    for (const cover of await covers.all()) {
        await cover.scrollIntoViewIfNeeded();
        await cover.evaluate(img => img.decode());
        assert.ok(await cover.evaluate(img => {
            const card = img.closest('.cover').getBoundingClientRect();
            return [...img.closest('.cover').children].every(frame => {
                const box = frame.getBoundingClientRect();
                return box.width > 40 && box.left >= card.left && box.right <= card.right;
            });
        }));
        const src = await cover.getAttribute('data-full');
        const count = await cover.evaluate(img => img.closest('summary').dataset.screens);
        await cover.click();
        await p.locator('#viewer .lightbox:not([aria-busy]) img').waitFor();
        assert.equal(await p.locator('#viewer .lightbox img').getAttribute('src'),src);
        assert.equal(await p.locator('.counter').innerText(),'1 / '+count);
        await p.click('#viewer .dismiss');
    }
});

test('DevTools discovery works across the index, viewer and standalone studies', async t => {
    const p = await visit(t);
    const messages = [];
    p.on('console', message => {
        if (['log','info'].includes(message.type())) messages.push(message.text());
    });
    await p.reload();
    assert.equal(messages.length, 1);
    assert.match(messages[0], /SIMULATION[\s\S]+SESSION WC-07 TAKEN/);
    assert.doesNotMatch(messages[0], /03:17|wc\.|knocks|hatch/i);
    await p.evaluate(() => wc.find());
    const index = messages.at(-1);
    assert.equal(index.split('\n').length, 15);
    await p.evaluate(() => wc.find('Spring Boot'));
    assert.match(messages.at(-1), /DevBrain AI/);
    await p.evaluate(() => wc.find('no_such_stack'));
    assert.match(messages.at(-1), /No matches/);
    const before = p.url();
    await p.evaluate(() => { wc.signal(); wc.signal(' orbit '); });
    assert.match(messages.at(-2), /Morse/);
    assert.match(messages.at(-1), /reactor\.js/);
    assert.equal(p.url(), before);
    assert.equal(await p.locator('dialog[open]').count(),0);
    await p.click('header [href="#archive"]');
    await p.click('#card-lifeos summary');
    await p.evaluate(() => wc.source());
    assert.equal(messages.at(-1),'https://github.com/walidchy/lifeos');
    await p.goto(origin+'/projects/sentinel-ai/');
    await p.evaluate(() => { wc.find(); wc.find('Spring Boot'); wc.source(); });
    assert.equal(messages.at(-3),index);
    assert.match(messages.at(-2), /DevBrain AI/);
    assert.equal(messages.at(-1),'https://github.com/walidchy/Sentinel-AI');
});

test('the console takeover simulation runs once without input and ends at the skull', async t => {
    const p = await visit(t);
    const logs = [];
    p.on('console', message => {
        if (message.type() === 'log') logs.push(message.text());
    });
    await p.emulateMedia({reducedMotion:'no-preference'});
    const finished = p.waitForEvent('console', message => message.text().includes('SESSION WC-07 TAKEN'));
    await p.goto(origin+'/projects/lifeos/');
    await finished;
    assert.equal(logs.length, 9);
    assert.match(logs[0], /SIMULATION/);
    assert.match(logs[1], /airlock-07/);
    assert.deepEqual(logs.slice(2,7).map(line => line.match(/\d+%/)[0]),
        ['20%', '40%', '60%', '80%', '100%']);
    assert.match(logs[6], /voice clone ready/);
    assert.match(logs[7], /session owner.*UNKNOWN/);
    assert.match(logs[8], /██[\s\S]+IT SPEAKS WITH YOUR VOICE/);
    assert.doesNotMatch(logs.join('\n'), /03:17|wc\.|knocks|hatch/i);
    assert.equal(p.url(), origin+'/projects/lifeos/');
    assert.equal(await p.locator('dialog[open]').count(),0);
});

test('the home route defers map rendering and keeps About links static', async t => {
    const p = await visit(t);
    assert.equal(await p.locator('.world, #skills canvas').count(),0);
    for (let i=0;i<2;i++) {
        await p.click('.hero [data-map]');
        assert.equal(await p.locator('.world').count(),15);
        await p.keyboard.press('Escape');
    }
    await p.click('header [href="#about"]');
    await p.locator('#skills a:first-of-type').waitFor();
    await p.click('header [href="#projects"]');
    await p.click('header [href="#about"]');
    assert.equal(await p.locator('#skills a').count(),3);
});

test('the WC hero is usable before the first WebGL frame', async t => {
    const p = await visit(t);
    await p.emulateMedia({reducedMotion:'no-preference'});
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await p.route('**/js/reactor.js',async route => { await gate; await route.fallback(); });
    await p.reload({waitUntil:'commit'});
    try {
        await p.waitForSelector('#startup[hidden]',{state:'attached'});
        assert.ok(await p.locator('html.static-sky .hero h1').isVisible());
        assert.ok(await p.locator('#cosmos').isHidden());
        await p.click('.hero .enter');
        assert.equal(new URL(p.url()).hash,'#projects');
    } finally { release(); }
    await p.waitForLoadState();
});

test('the intro fades before the hidden attribute takes effect', async t => {
    const p = await visit(t);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.addInitScript(() => {
        window.fade = [];
        for (const type of ['transitionstart','transitionend']) {
            document.addEventListener(type, e => {
                if (e.target.id === 'startup' && e.propertyName === 'opacity') window.fade.push(type);
            }, true);
        }
    });
    await p.reload();
    await p.waitForFunction(() => document.querySelector('#startup').hidden);
    assert.deepEqual(await p.evaluate(() => window.fade),['transitionstart','transitionend']);
    assert.equal(await p.locator('#startup').evaluate(el => getComputedStyle(el).display),'none');
});

async function expandedDaleel(t, width=390, height=844) {
    const p = await visit(t,{hasTouch:true,viewport:{width,height}},'/projects/daleel/#screen/4');
    await p.tap('.thumbnails-toggle');
    await p.locator('.lightbox.fit-width img').waitFor();
    return p;
}

test('Daleel screen four fills 390px and scrolls to the final pixel', async t => {
    const p = await expandedDaleel(t);
    const box = p.locator('.lightbox');
    assert.deepEqual(await box.evaluate(el => {
        const img = el.querySelector('img');
        return [img.naturalWidth,img.naturalHeight,img.width,img.height,el.scrollTop,el.scrollWidth];
    }),[780,5056,390,2528,0,390]);
    await p.keyboard.press('PageDown');
    assert.ok(await box.evaluate(el => el.scrollTop > 0));
    await p.keyboard.press('End');
    assert.ok(await box.evaluate(el => el.scrollTop + el.clientHeight === el.scrollHeight));
    assert.equal(await p.textContent('.counter'),'4 / 8');
});

test('portrait fit choices reset zoom and stay out of landscape slides', async t => {
    const p = await expandedDaleel(t);
    await p.tap('.plus');
    await p.tap('.whole-mode');
    assert.equal(await p.textContent('.scale'),'100%');
    assert.equal(await p.getAttribute('.whole-mode','aria-pressed'),'true');
    assert.ok(await p.locator('.lightbox').evaluate(el => el.scrollHeight === el.clientHeight));
    await p.tap('.width-mode');
    await p.keyboard.press('End');
    await p.tap('.next');
    await p.locator('.lightbox:not([aria-busy]) img').waitFor();
    assert.ok(await p.locator('.portrait-fit').isHidden());
    assert.ok(await p.locator('.lightbox').evaluate(el => !el.scrollTop && el.scrollHeight === el.clientHeight));
    await p.tap('.previous');
    await p.locator('.lightbox.fit-width').waitFor();
    assert.equal(await p.locator('.lightbox').evaluate(el => el.scrollTop),0);
});

test('expanded portrait navigation survives small screens and rotation', async t => {
    const p = await expandedDaleel(t,320,568);
    for (const [width,height] of [[320,568],[844,390],[390,844]]) {
        await p.setViewportSize({width,height});
        await p.waitForFunction(compact => document.querySelector('.portrait-fit').hidden !== compact,width <= 600);
        const controls = p.locator('.gallery-controls button:visible');
        const boxes = await controls.evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().toJSON()));
        assert.equal(boxes.length,width > 600 ? 2 : 4);
        assert.ok(boxes.every((b,i) => b.x>=0 && b.right<=width && b.bottom<=height && b.height>=44 &&
            (!i || b.left >= boxes[i-1].right)));
    }
    await p.keyboard.press('Escape');
    assert.ok(await p.locator('.thumbnails-toggle:focus').count());
});

test('NotebookCW opens its seven full screenshots from the phone in its cover', async t => {
    const p = await visit(t,{viewport:{width:390,height:844}},'/#archive');
    const cover = p.locator('#card-notebookcw .phone img');
    await cover.scrollIntoViewIfNeeded();
    await cover.evaluate(img => img.decode());
    // Cut to the size of a phone on a card (tools/cards.cjs), from the capture that closes the gallery.
    assert.equal(await cover.evaluate(img => img.naturalWidth),288);
    await cover.click();
    for (const key of ['answer','briefing','quiz','result','compare','welcome','phone']) {
        await p.locator('.lightbox:not([aria-busy]) img').waitFor();
        assert.equal(await p.getAttribute('.lightbox img','src'),'images/galleries/notebookcw/'+key+'.webp');
        if (key !== 'phone') await p.click('.next');
    }
});

test('the NotebookCW demo answers a question and marks the sentence it cites', async t => {
    const p = await visit(t,{},'/projects/notebookcw/');
    await p.click('.case-head [href="/demos/notebookcw/"]');
    await p.getByRole('button',{name:'Should I reread my notes or test myself?'}).click();
    await p.locator('article .cite').first().click();
    await p.locator('.reader mark').nth(3).waitFor();
    assert.match(await p.textContent('.reader nav'),/Page 2 of 4/);
});

test('every featured scene has its number, its place in the sky and its world on the map', async t => {
    const p = await visit(t);
    const featured = await p.locator('.feature').evaluateAll(all => all.map(scene => [scene.id, scene.dataset.name]));
    assert.deepEqual(featured.map(([id]) => id),['nexus','athar','devbrain-ai','sentinel-ai','lifeos']);
    // The scenes, the cards and the first entries of the index go in the same order.
    const slugs = selector => p.locator(selector).evaluateAll(all => all.map(link => link.getAttribute('href').match(/projects\/([^/]+)/)[1]));
    assert.deepEqual(await slugs('.modules a'),featured.map(([id]) => id));
    assert.deepEqual((await slugs('.project-card > .actions a:first-child')).slice(0,5),featured.map(([id]) => id));
    // The index starts where the painted worlds end, however many projects come before it.
    assert.deepEqual(await p.evaluate(() => [ROAD.length === scenes.length, skyAt(0), skyAt(1), skyAt(.5), skyAt(scenes.findIndex(scene => scene.id === 'archive')), skyAt(scenes.length-1)]),[true,0,1,.5,4,6]);
    for (const [index,[id,name]] of featured.entries()) {
        await p.evaluate(id => document.getElementById(id).scrollIntoView({behavior:'instant'}),id);
        await p.waitForFunction(id => document.body.dataset.scene === id,id);
        assert.match(await p.textContent('#'+id+' .eyebrow'),new RegExp('^0'+(index+1)+' '));
        assert.equal(await p.textContent('.modules a:nth-child('+(index+1)+') small'),'0'+(index+1));
        await p.keyboard.press('m');
        await p.locator('#atlas[open]').waitFor();
        await p.waitForFunction(name => document.querySelector('.coordinates h3').textContent === name,name);
        await p.keyboard.press('Escape');
        await p.locator('#atlas').waitFor({state:'hidden'});
    }
});

test('names and actions of the featured scenes stay on one line on small phones', async t => {
    const p = await visit(t,{viewport:{width:320,height:640},hasTouch:true});
    for (const [width,height] of [[320,640],[360,740],[390,844],[667,375],[844,390]]) {
        await p.setViewportSize({width,height});
        assert.deepEqual(await p.evaluate(() => {
            const wrong = [];
            // A card may break its name between two words, never inside one, and stays big enough for a finger.
            for (const card of document.querySelectorAll('.modules a')) {
                if (!card.offsetWidth) continue;
                if (card.scrollWidth > card.clientWidth || card.offsetWidth < 44 || card.offsetHeight < 44) wrong.push(card.textContent.trim());
            }
            for (const actions of document.querySelectorAll('.feature .actions')) {
                const tops = [...actions.children].map(link => { const box = link.getBoundingClientRect(); return Math.round(box.top+box.height/2); });
                if (Math.max(...tops)-Math.min(...tops) > 2 || [...actions.children].some(link => link.offsetHeight > 60)) wrong.push(actions.closest('.feature').id);
            }
            return wrong;
        }),[],width+' by '+height);
    }
});

test('the DevBrain feature opens the full repository map', async t => {
    const p = await visit(t,{viewport:{width:390,height:844}},'/#projects');
    const poster = p.locator('#devbrain-ai .display img');
    await poster.evaluate(img => img.decode());
    const src = await poster.getAttribute('src');
    assert.match(src,/devbrain-ai\/overview.webp$/);
    await poster.click();
    const img = p.locator('.lightbox:not([aria-busy]) img');
    await img.waitFor();
    assert.equal(await img.getAttribute('src'),src);
    assert.deepEqual(await img.evaluate(el => [el.naturalWidth,el.naturalHeight,
        getComputedStyle(el).objectViewBox]),[1440,900,'none']);
});

test('the first project actions are fully reachable on arrival at 320px', async t => {
    const p = await visit(t,{viewport:{width:320,height:640},hasTouch:true});
    for (const [width,height] of [[320,640],[320,568],[375,667]]) {
        await p.setViewportSize({width,height});
        await p.locator('.brand').tap();
        await p.locator('.hero .enter').tap();
        await p.waitForFunction(() => document.body.dataset.scene === 'nexus');
        assert.ok(await p.locator('#nexus .actions a').evaluateAll(links => links.every(el => {
            const box = el.getBoundingClientRect();
            return box.height >= 44 && box.bottom <= innerHeight-6 &&
                document.elementFromPoint(box.x+box.width/2, box.y+box.height/2).closest('a') === el;
        })),width+' by '+height);
    }
    await p.tap('#nexus .actions .pill');
    assert.equal(await p.innerText('#viewer-title'),'NEXUS');
});

test('narrow navigation and badge labels fit their targets at 320px', async t => {
    const p = await visit(t,{viewport:{width:320,height:640}},'/#archive');
    assert.ok(await p.evaluate(() => {
        const text = document.querySelectorAll('header nav a, .stack span, .filters button');
        const targets = document.querySelectorAll('header a, header button, .filters button');
        return Array.from(text).every(el => parseFloat(getComputedStyle(el).fontSize) >= 13 &&
            el.scrollWidth <= el.clientWidth+1) &&
            Array.from(targets).filter(el => el.offsetWidth).every(el => el.offsetHeight >= 44) &&
            document.querySelector('#search').offsetWidth >= 40 &&
            document.querySelector('header .brand').offsetWidth >= 44;
    }));
    assert.ok(await p.locator('.project-card summary').evaluateAll(items => items.every(el =>
        parseFloat(getComputedStyle(el,'::after').fontSize) >= 13 && el.scrollWidth <= el.clientWidth)));
});

test('synchronous WebGL status checks leave the intro free to fade', async t => {
    const p = await visit(t);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.addInitScript(() => {
        const api = WebGL2RenderingContext.prototype;
        const extension = api.getExtension;
        api.getExtension = function (name) {
            return name === 'KHR_parallel_shader_compile' ? null : extension.call(this,name);
        };
        const read = api.getProgramParameter;
        window.linkChecks = [];
        api.getProgramParameter = function (program, key) {
            if (key === this.LINK_STATUS) window.linkChecks.push(document.querySelector('#startup').hidden);
            return read.call(this,program,key);
        };
    });
    await p.reload();
    await p.locator('#cosmos').waitFor({state:'visible'});
    assert.deepEqual(await p.evaluate(() => window.linkChecks),[true,true,true,true]);
});

test('retired demo is absent from the build and redirects to DevBrain',()=>{
    const from='/demos/trace/';
    assert.equal(fs.existsSync(path.join(root,from)),false);
    for(const file of ['sitemap.xml','index.html','projects/devbrain-ai/index.html']){
        assert.equal(fs.readFileSync(path.join(root,file),'utf8').includes(from),false);
    }
    const redirects=require('../vercel.json').redirects;
    const route=redirects.find(r=>r.source===from);
    assert.ok(redirects.some(r=>r.source===from+':path*' && r.destination===route.destination));
    assert.equal(route.destination,'/projects/devbrain-ai/');
    assert.ok(fs.existsSync(path.join(root,route.destination,'index.html')));
});

test('every page names the scripts it may run and the host sends the security headers',()=>{
    const {createHash}=require('node:crypto');
    const pages=['index.html','404.html','thankyou.html','demos/orbit/index.html','projects/security-lab/index.html'];
    for(const file of pages){
        const html=fs.readFileSync(path.join(root,file),'utf8');
        const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
        assert.doesNotMatch(policy.match(/script-src[^;]+/)[0],/unsafe/,file);
        const script=html.indexOf('<script');
        assert.ok(script<0 || html.indexOf('Content-Security-Policy')<script,file+' declares its policy too late');
        for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
            assert.ok(policy.includes(createHash('sha256').update(code).digest('base64')),file);
    }
    const everywhere=require('../vercel.json').headers.find(rule=>rule.source==='/(.*)').headers.map(({key})=>key);
    for(const key of ['X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy']) assert.ok(everywhere.includes(key),key);
});

test('offline contact keeps the draft and explains how to retry', async t => {
    const p = await visit(t,{},'/#contact');
    await p.fill('[name=name]','Local tester');
    await p.fill('[name=email]','tester@example.com');
    await p.fill('[name=message]','Keep this message');
    await p.context().setOffline(true);
    await p.click('form button');
    assert.match(await p.innerText('.sending'), /offline/);
    assert.equal(await p.inputValue('[name=message]'),'Keep this message');
    assert.equal(await p.isEnabled('form button'),true);
});

// Orbit's topics rest inside the core until they are called out of it. There is
// no menu: a question, a touch on the core or this keyboard button calls them.
async function callTopics(scope){
    await scope.locator('#everything').evaluate(button=>button.click());
    await scope.locator('#sky.spread nav button').last().waitFor();
    await scope.locator('#sky').evaluate(async()=>{while(+getComputedStyle(document.querySelector('nav button:last-child')).opacity<1)await new Promise(requestAnimationFrame)});
}
const askOrbit=async(scope,question)=>{await scope.locator('#ask').fill(question);await scope.locator('#ask').press('Enter')};
test('AI Mode opens from home, plays the briefing and exits to the same portfolio', async t=>{
    const p=await visit(t);
    assert.equal(await p.locator('#card-orbit').count(),0);
    await p.click('#open-orbit');
    const f=p.frameLocator('#assistant iframe');
    await f.locator('#ask').waitFor();
    // AI Mode occupies the whole viewport immediately, without an intermediate step.
    assert.deepEqual(await p.evaluate(()=>{
        const box=document.getElementById('assistant').getBoundingClientRect();
        return [box.x,box.y,box.width,box.height];
    }),await p.evaluate(()=>[0,0,innerWidth,innerHeight]));
    await f.locator('#view').click();
    assert.equal(await f.locator('#view').getAttribute('aria-label'),'Stop briefing');
    assert.match(await f.locator('#cards').innerText(),/Internships/);
    await f.locator('#view').click();
    assert.equal(await f.locator('#cards article').count(),0);
    assert.equal(await f.locator('#overview, #dashboard').count(),0);
    await f.locator('#ask').fill('Tell me about Sentinel');
    await f.locator('#ask').press('Enter');
    assert.equal(await f.locator('#content h2').innerText(),'Sentinel AI');
    await f.locator('#exit').click();
    await p.locator('#assistant').waitFor({state:'hidden'});
    assert.equal(p.url(),origin+'/');
    assert.equal(await p.locator('#assistant iframe').count(),0);
    assert.equal(await p.evaluate(()=>document.activeElement.id),'open-orbit');
    // Escape inside Orbit closes AI Mode, and the star map cannot open over it.
    await p.click('#open-orbit');
    await f.locator('#ask').waitFor();
    await f.locator('#ask').press('m');
    assert.equal(await p.locator('#atlas').evaluate(d=>d.open),false);
    await f.locator('#ask').press('Escape');
    await p.locator('#assistant').waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('ai-mode')),false);
});
test('Orbit matches questions and offers direct evidence', async t=>{
    const p=await visit(t,{},'/demos/orbit/');
    await p.locator('#ask').waitFor();
    assert.equal(await p.locator('nav button').count(),5);
    for (const [question,heading] of [
        ['Show me his AI projects','AI projects'],['What technologies does he master?','Skills'],
        ['Where did he study?', 'Education'],['Was he an intern?', 'Experience'],
        ['Open DevBrain AI','DevBrain AI'],['How can I hire him?', 'Contact'],
        ['Download his CV','CV'],['Show projects','Projects'],['bananas', 'Try another question']
    ]) {
        await p.fill('#ask',question);
        await p.press('#ask','Enter');
        assert.equal(await p.innerText('#content h2'),heading);
        assert.ok(await p.locator('#content a').count());
    }
    await p.keyboard.press('Escape');
    assert.ok(await p.locator('#panel').isHidden());
    await p.click('#stats');
    await p.getByText(/Live stats unavailable/).waitFor();
    assert.equal(await p.locator('#content a').getAttribute('href'),'https://github.com/walidchy');
});

test('Orbit supports small touchscreens, rotation and pausing',async t=>{
    const p=await visit(t,{hasTouch:true,viewport:{width:320,height:640}},'/demos/orbit/');
    const view=p.locator('#sky canvas');
    await p.locator('#ask').waitFor();
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    await p.waitForTimeout(150);
    // The scene alone, as the screen shows it (a WebGL canvas cannot be read
    // back once presented); everything over it is hidden while it is taken.
    const grab=async()=>require('node:crypto').createHash('sha1').update(await view.screenshot({
        animations:'disabled',style:'*{visibility:hidden!important}#sky canvas{visibility:visible!important}'})).digest('hex');
    const before=await grab();
    await p.mouse.move(150,290);
    await p.mouse.down();
    await p.mouse.move(230,290);
    await p.mouse.up();
    assert.notEqual(before,await grab());
    await p.tap('#motion');
    await p.waitForTimeout(200);
    await p.tap('#motion');
    const still=await grab();
    await p.waitForTimeout(150);
    assert.equal(still,await grab());
    for(const button of await p.locator('nav button').all()){
        await callTopics(p);
        await button.tap();
        assert.equal(await p.innerText('#content h2'),await button.textContent());
        await p.tap('#close');
        assert.equal(await p.locator('nav button:visible').count(),0,'the topics fold back into the core');
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
});

test('Everything Orbit says is recorded, timed and leads to pages that exist',async()=>{
    const {index,overview,greetings,briefing,projects,windows}=await import('../demos/orbit/knowledge.mjs');
    const {default:levels}=await import('../demos/orbit/levels.mjs');
    const {default:cues}=await import('../demos/orbit/cues.mjs');
    const clips=path.join(root,'demos/orbit/voice'),spoken=new Set();
    for(const item of [...index,overview,...greetings,...briefing]){
        assert.ok(item.answer);
        assert.doesNotMatch(item.answer,/marrakech|laâyoune|essaouira/i);
        const slug=(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-'),length=levels[slug]?.length/20;
        spoken.add(slug);
        // "Yes?" takes less than a second, and nothing is empty.
        assert.ok(fs.statSync(path.join(clips,slug+'.mp3')).size>3000,slug);
        assert.ok(levels[slug].some(n=>n>0));
        // Every sentence starts in order, and every window, label and figure comes
        // while its answer is being spoken.
        const {sentences,pieces=[],figures=[]}=cues[slug],count=(item.project>=0?2:item.list?.length||0)+(item.labels?.length||0);
        assert.equal(sentences.length,item.answer.split(/(?<=[.!?])\s+(?=[A-Z0-9“])/).length,slug);
        assert.deepEqual(sentences,[...sentences].sort((a,b)=>a-b));
        assert.equal(pieces.length,count,slug);
        assert.equal(figures.length,item.figures?.length||0,slug);
        for(const at of [...sentences,...pieces,...figures])assert.ok(at>=0&&at<length,slug+' '+at+' of '+length);
        for(const [,href] of item.links||[]){
            if(href.startsWith('/projects/')) assert.ok(fs.existsSync(path.join(root,href,'index.html')),href);
        }
        for(const question of item.ask||[])assert.ok(question.length<34,question);
    }
    // No recording is left over from an answer that was rewritten.
    const {lines}=await import('../demos/orbit/expedition.mjs');
    for(const file of fs.readdirSync(clips).filter(file=>file!=='bits'))assert.ok(spoken.has(file.slice(0,-4))||file.slice(0,-4) in lines,file);
    // Each project's windows show screens that the site has.
    assert.deepEqual(windows.map(w=>w.title),projects.map(p=>p.title));
    for(const {screens} of windows)for(const src of screens)assert.ok(fs.existsSync(path.join(root,src)),src);
});

test('Orbit understands names, wishes and follow-up questions, also when they are misheard',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    const reply=(question,context)=>{const {action,item}=understand(question,context);return action?'!'+action:item.clip==='Listed skill'?item.title:item.clip||item.title};
    for(const [question,answer] of Object.entries({
        'Tell me about Sentinel':'Sentinel AI','how is devbrain built':'DevBrain AI build','What was hard in Food Relay?':'Food Relay lesson','Open DevBrain AI':'DevBrain AI',
        'What are his skills':'Skills','What technologies does he master?':'Skills','What is his master about':'Education','Where does he study':'Education','Where did he work?':'Experience',
        'what about Canzi':'Canzi Tech','And at OGEC?':'OGEC','How can I reach him':'Contact','I want to hire him':'Contact','is he available for a job':'Contact',
        'Which projects use AI':'AI projects','anything about security?':'Security projects','Which ones can I try online':'Live demos',
        'who is Walid':'About Walid','Where should I start?':'Where to start','why should we hire him':'Why Walid','does he speak french':'Languages','can he work remotely':'Location','how old is he':'Ask Walid','download his cv':'CV',
        'projects built with laravel':'Laravel','what about java':'Spring Boot','next js':'Next.js','has he used vue js':'Vue.js','which database does he use':'PostgreSQL','How does he test?':'Playwright',
        'something about cars':'AutoSphere','what helps students with pdfs':'NotebookCW','donations to kitchens':'Food Relay','what about films':'MovieSports',
        // As speech recognition may write them.
        'What is AMAN?':'AMAN','what is athar':'ATHAR','How is Athar built?':'ATHAR build','أثر':'ATHAR','moroccan crafts':'ATHAR','something about zellige':'ATHAR','dev brain':'DevBrain AI','life o s':'LifeOS','auto sphere':'AutoSphere','food really':'Food Relay','note book c w':'NotebookCW','the sentinal project':'Sentinel AI','psychic learn':'scikit-learn','laravell':'Laravel',
        // French, Darija and Arabic.
        'montre moi ses projets':'Projects','quelle est sa formation':'Education','chkoun walid':'About Walid','machari3':'Projects','مشاريع':'Projects','شكرا':'Thank you',
        hello:'Hello','hi, show me the projects':'Projects','how are you':'How are you','are you jarvis?':'Jarvis','are you a robot':'How I work','what can I ask':'What to ask',thanks:'Thank you',bye:'Goodbye','wow this is cool':'Kind words','tell me a joke':'A joke',
        'show me everything':'!everything','give me a recap':'!briefing','what is the weather today':'Weather',bananas:'Try another question'
    }))assert.equal(reply(question),answer,question);
    // With DevBrain under discussion.
    for(const [question,answer] of Object.entries({
        'How is it built?':'DevBrain AI build','What was hard?':'DevBrain AI lesson','What does it do?':'DevBrain AI','tell me more':'DevBrain AI','which technologies':'DevBrain AI build',
        'Next project':'!next','show me another one':'!next','previous':'!previous','open it':'!open','open devbrain':'!open','open sentinel':'Sentinel AI','repeat':'!repeat','stop':'!stop','close':'!close',
        Skills:'Skills','what about lifeos':'LifeOS','who are you':'Orbit'
    }))assert.equal(reply(question,{project:0}),answer,question);
    // Every follow-up that Orbit suggests has an answer of its own.
    const {index}=await import('../demos/orbit/knowledge.mjs');
    const {requestsFlight}=await import('../demos/orbit/expedition.mjs');
    for(const item of index)for(const question of item.ask||[]){
        // A flight has its own commands, and a game its own moves.
        if(requestsFlight(question)||/^(Guess|Quiz|Riddle|Hands|Guard|Who)/.test(item.title)&&/^(Higher|Lower|Yes|Skip|Stop|I give up|Rock|Paper|Scissors)$/.test(question))continue;
        const found=understand(question,{project:item.project??-1,current:item});
        // "Another joke" is the same subject, said another way.
        assert.ok(found.sure&&(found.item!==item||item.again),item.title+': '+question);
    }
});

test('Orbit understands French and Moroccan Darija, in Latin letters and in Arabic script',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    const reply=(question,context)=>{const {action,item}=understand(question,context);return action?'!'+action:item.clip==='Listed skill'?item.title:item.clip||item.title};
    for(const [question,answer] of Object.entries({
        // A question that names Walid still asks for what it asks.
        'What has Walid built?':'Projects','what did walid build':'Projects','les projets de Walid':'Projects','chno dar walid':'Projects','who is Walid':'About Walid',
        // French.
        'Quels sont ses projets ?':'Projects','Qu\'est-ce qu\'il a construit ?':'Projects','Montre-moi ses réalisations':'Projects','Quelles sont ses compétences ?':'Skills','Il sait faire quoi ?':'Skills','Quels langages maîtrise-t-il ?':'Skills',
        'Où a-t-il étudié ?':'Education','Quel est son diplôme ?':'Education','Où a-t-il fait ses stages ?':'Experience','Dans quelle entreprise a-t-il travaillé ?':'Experience',
        'Comment le contacter ?':'Contact','Je veux le recruter':'Contact','Est-il disponible ?':'Contact','Qui est Walid ?':'About Walid','C\'est qui ?':'About Walid','Pourquoi Walid ?':'Why Walid','Quels sont ses points forts ?':'Why Walid',
        'Par où commencer ?':'Where to start','Quel est son meilleur projet ?':'Where to start','Parle-t-il anglais ?':'Languages','Dans quelle ville habite-t-il ?':'Location','Télécharger son CV':'CV',
        'Des projets avec de l\'intelligence artificielle ?':'AI projects','Et la sécurité ?':'Security projects','Lesquels sont en ligne ?':'Live demos',
        'Parle-moi de Sentinel AI':'Sentinel AI','Comment est construit DevBrain ?':'DevBrain AI build','Qu\'est-ce qui était difficile dans Food Relay ?':'Food Relay lesson',
        Bonsoir:'!greet',Coucou:'Hello','Comment vas-tu ?':'How are you','Tu es qui ?':'Orbit','Comment tu t\'appelles ?':'Orbit','Es-tu un robot ?':'How I work','Que puis-je demander ?':'What to ask','Aide-moi':'What to ask',
        'Merci beaucoup':'Thank you','À bientôt':'Goodbye','C\'est génial':'Kind words','Raconte une blague':'A joke','Montre-moi tout':'!everything','Arrête':'!stop','Répète':'!repeat','Le suivant':'!next','Le précédent':'!previous',Ferme:'!close',
        // Darija in Latin letters.
        'ach sawb':'Projects','wrini lmachari3':'Projects','chno kay3ref':'Skills','fin 9ra':'Education','l9raya dyalo':'Education','fin khdem':'Experience','fin dar stage':'Experience',
        'kifach ntwasl m3ah':'Contact','bghit nkhdem m3ah':'Contact','chkoun howa':'About Walid','3lach walid':'Why Walid','mnin nbda':'Where to start','a7san machro3':'Where to start','wach kay3ref l anglais':'Languages','fin sakn':'Location',
        'salam alaykoum':'Salam',labas:'How are you','ki dayr':'How are you','chkoun nta':'Orbit','chno smitek':'Orbit','wach nta robot':'How I work','chno n9der nsowlek':'What to ask','3awni':'What to ask',
        'choukran bzaf':'Thank you','lah y7fdek':'Thank you',bslama:'Goodbye',thalla:'Goodbye','wa3r':'Kind words','tbarkllah 3lik':'Kind words',mzyan:'Kind words','da7kni':'A joke',
        kolchi:'!everything',safi:'!stop',sket:'!stop','3awd':'!repeat','ma fhemtch':'!repeat','li moraha':'!next','li 9bel':'!previous',sedd:'!close',
        'hder liya 3la sentinel':'Sentinel AI','kifach tsawb devbrain':'DevBrain AI build','chno s3ib f food relay':'Food Relay lesson',
        // Darija in Arabic script.
        'شنو دار وليد':'Projects','شنو كيعرف':'Skills','فين قرا':'Education','فين خدم':'Experience','كيفاش نتواصل معاه':'Contact','شكون وليد':'About Walid','علاش وليد':'Why Walid',
        'السلام عليكم':'Salam','لاباس':'How are you','شكون نتا':'Orbit','بارك الله فيك':'Thank you','بسلامة':'Goodbye','واعر':'Kind words','كلشي':'!everything','سكت':'!stop','عاود':'!repeat',
        // The weather is not in its window, and the clock is.
        'quel temps fait il':'Weather','chhal f sa3a':'!time'
    }))assert.equal(reply(question),answer,question);
    // With DevBrain under discussion.
    for(const [question,answer] of Object.entries({
        'Comment est-il construit ?':'DevBrain AI build','Qu\'est-ce qui était difficile ?':'DevBrain AI lesson','C\'est quoi ce projet ?':'DevBrain AI',
        'kifach tsawb':'DevBrain AI build','chno s3ib fih':'DevBrain AI lesson','chno hada':'DevBrain AI',zidni:'DevBrain AI','ouvre le':'!open','7el':'!open','le suivant':'!next',zid:'!next'
    }))assert.equal(reply(question,{project:0}),answer,question);
    // Every reading ends at an answer that is already recorded: understanding adds no clip and no fact.
    const {index}=await import('../demos/orbit/knowledge.mjs'),cues=(await import('../demos/orbit/cues.mjs')).default;
    for(const question of ['Quels sont ses projets ?','chno kay3ref','فين قرا','Pourquoi Walid ?','wa3r','شكون نتا']){
        const {item}=understand(question);
        assert.ok(index.includes(item),question);
        assert.ok(cues[(item.clip||item.title).toLowerCase().replace(/[^a-z0-9]+/g,'-')],question+' has a recorded clip');
    }
});

test('Orbit never shows a line twice: it waits veiled, appears with the voice, and a new question cuts it off at once',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(()=>{
        sessionStorage.setItem('orbit:awake','1');
        // Every clip Orbit starts, so that the test can see which are playing.
        const Clip=window.Audio;
        window.clips=[];
        window.Audio=function(src){const clip=new Clip(src);window.clips.push(clip);return clip};
    });
    let release;
    const held=new Promise(resolve=>{release=resolve});
    await p.route('**/voice/thank-you.mp3',async r=>{await held;await r.fallback()});
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    const words=()=>p.evaluate(()=>{const all=[...document.querySelectorAll('#status span')];return{all:all.length,shown:all.filter(w=>!w.classList.contains('veil')).length}});
    const ask=q=>p.evaluate(q=>{const bar=document.getElementById('ask');bar.value=q;document.querySelector('form').requestSubmit();return{paused:window.clips.map(c=>c.paused),line:document.getElementById('status').textContent}},q);
    // Until its voice starts, Orbit is thinking and the line stays out of sight, though it is in the page to be read aloud.
    await p.click('#ask');
    await ask('thanks');
    assert.equal(await p.textContent('#state'),'THINKING');
    assert.equal(await p.textContent('#status'),'My pleasure. Anything else?');
    assert.deepEqual(await words(),{all:4,shown:0});
    await p.waitForTimeout(400);
    assert.equal((await words()).shown,0);
    // With the voice the words come out in order, and none of them goes back.
    release();
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    let last=0;
    for(let n=0;n<40;n++){
        const {shown}=await words();
        assert.ok(shown>=last,'a word was taken back');
        last=shown;
        if(shown===4)break;
        await p.waitForTimeout(150);
    }
    assert.equal(last,4);
    // A long answer is cut off by the next question in the same breath.
    await ask('Who is Walid?');
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    assert.equal(await p.evaluate(()=>window.clips.at(-1).paused),false);
    const playing=await ask('What are his skills?');
    assert.deepEqual(playing.paused.slice(0,-1).filter(paused=>!paused),[],'every earlier clip has stopped');
    // Read in the same breath as the question: the voice may start before the test can ask again.
    assert.equal(playing.line,'Thinking…');
    assert.equal(await p.innerText('#content h2'),'Skills');
    await p.waitForFunction(()=>document.getElementById('status').textContent==='Speaking…');
    assert.equal(await p.evaluate(()=>window.clips.filter(c=>!c.paused).length),1);
});

test('Orbit keeps the words on screen when its voice fails and no card shows them',async t=>{
    const p=await visit(t);
    await p.addInitScript(()=>{
        sessionStorage.setItem('orbit:awake','1');
        Object.defineProperty(window,'speechSynthesis',{value:null});
        HTMLMediaElement.prototype.play=()=>Promise.reject(new Error('Playback disabled'));
    });
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.locator('#ask').fill('thanks');
    await p.locator('#ask').press('Enter');
    await p.locator('#state').getByText('ERROR').waitFor();
    assert.ok(await p.locator('#panel').isHidden());
    assert.equal(await p.innerText('#status'),'My pleasure. Anything else?');
    assert.equal(await p.locator('#status .veil').count(),0);
});

// A voice that the test moves: a clip starts at once, and window.second is how far it has come.
function heldVoice(){
    window.second=0;
    Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,get:()=>window.second,set(){}});
    HTMLMediaElement.prototype.play=function(){window.track=this;window.second=0;this.onplaying?.();return Promise.resolve()};
    window.saying=slug=>window.track?.src.endsWith('/'+slug+'.mp3');
}

test('Every word Orbit says has its moment in the recording, and a long answer is cut into phrases that fit',async()=>{
    const {index,overview,greetings,briefing}=await import('../demos/orbit/knowledge.mjs');
    const {recording,lines}=await import('../demos/orbit/expedition.mjs');
    const {slug,timed,phrases,duration,moments}=await import('../demos/orbit/words.mjs');
    const {default:levels}=await import('../demos/orbit/levels.mjs');
    const text=words=>words.map(word=>word.text).join(' ');
    for(const item of [...index,overview,...greetings,...briefing,...Object.keys(lines).map(recording)]){
        const words=timed(item),end=duration(item),heard=levels[slug(item)];
        assert.equal(text(words),item.answer.split(/\s+/).join(' '));
        words.forEach(({at,to,text},i)=>{
            assert.ok(to>=at&&at>=(words[i-1]?.at??0)&&to<=end+.06,slug(item)+': '+text+' '+at+' to '+to);
            // No word starts while the voice is silent.
            const k=Math.floor(at*20+.001);
            assert.ok(Math.max(heard[k]||0,heard[k+1]||0)>6,slug(item)+': '+text+' starts in a pause');
        });
        for(const limit of [44,72,104]){
            const parts=phrases(words,limit);
            assert.deepEqual(parts.flat(),words);
            for(const part of parts)assert.ok(text(part).length<=limit,text(part));
        }
        for(const at of moments(item)||[])assert.ok(at>=0&&at<end,slug(item)+' '+at);
    }
    // A label comes with the words that say it, also when they are other words: “Asks permission” with “asks before anything”.
    const {projects}=await import('../demos/orbit/knowledge.mjs'),said=(item,at)=>timed(item).filter(word=>word.at<=at+.2).at(-1).text;
    const first=title=>{const item=projects.find(p=>p.title===title);return moments(item).slice(2).map(at=>said(item,at))};
    assert.deepEqual(first('NEXUS'),['whole','asks','checks','works']);
    assert.deepEqual(first('GENESIS'),['genome','neural','evolves.','Nothing']);
    assert.deepEqual(first('Books Library'),['title','reading','English','Open']);
});

test('Orbit writes with a point of light that stays under the word it says, and rests with reduced motion',async t=>{
    for(const reducedMotion of ['no-preference','reduce']){
        const p=await visit(t,{reducedMotion});
        await p.addInitScript(()=>sessionStorage.setItem('orbit:awake','1'));
        await p.addInitScript(heldVoice);
        await p.goto(origin+'/demos/orbit/?renderer=2d');
        await p.waitForFunction(()=>document.body.dataset.phase==='awake');
        await p.locator('#ask').fill('How are you?');
        await p.locator('#ask').press('Enter');
        await p.waitForFunction(()=>document.body.dataset.state==='speaking');
        const {timed}=await import('../demos/orbit/words.mjs'),{index}=await import('../demos/orbit/knowledge.mjs');
        const line=await p.textContent('#status'),words=timed(index.find(item=>item.answer.startsWith(line)));
        for(const n of [1,3,5]){
            await p.evaluate(s=>{window.second=s},(words[n].at+words[n].to)/2);
            await p.waitForTimeout(700);
            const seen=await p.evaluate(n=>{
                const light=document.getElementById('light'),all=[...document.querySelectorAll('#status span')],box=all[n].getBoundingClientRect(),at=light.getBoundingClientRect();
                return{bright:+getComputedStyle(light).opacity,x:at.left-(box.left+box.width/2),y:at.top-box.bottom,size:box.height,veiled:all.filter(w=>w.classList.contains('veil')).length,all:all.length};
            },n);
            if(reducedMotion==='reduce'){assert.deepEqual([seen.bright,seen.veiled],[0,0]);continue}
            assert.equal(seen.veiled,seen.all-n-1,'what has not been said waits');
            assert.ok(seen.bright>.9&&Math.abs(seen.x)<14&&Math.abs(seen.y)<seen.size*.5,JSON.stringify(seen));
        }
        // All is said: the words stay and the light is gone.
        await p.evaluate(()=>window.track.onended());
        await p.waitForFunction(()=>!document.querySelector('#status .veil')&&+getComputedStyle(document.getElementById('light')).opacity===0);
        assert.equal(await p.textContent('#status'),line);
        await p.close();
    }
});

test('The briefing is told under the core without a card, and each figure counts up to its exact value as it is said',async t=>{
    const {briefing}=await import('../demos/orbit/knowledge.mjs'),{default:cues}=await import('../demos/orbit/cues.mjs'),{slug}=await import('../demos/orbit/words.mjs');
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(()=>sessionStorage.setItem('orbit:awake','1'));
    await p.addInitScript(heldVoice);
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await p.click('#view');
    const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#cards article:last-child div')].map(row=>[row.classList.contains('told'),row.querySelector('b').textContent]));
    for(const item of briefing){
        await p.waitForFunction(name=>window.saying(name),slug(item));
        assert.ok(await p.locator('#panel').isHidden());
        const {figures}=cues[slug(item)];
        assert.ok((await rows()).every(([told])=>!told));
        for(const [n,at] of figures.entries()){
            const values=await p.evaluate(async([at,n])=>{
                window.second=at+.05;
                const seen=new Set(),row=document.querySelectorAll('#cards article:last-child div')[n];
                for(const until=performance.now()+1300;performance.now()<until;await new Promise(requestAnimationFrame))if(row.classList.contains('told'))seen.add(row.querySelector('b').textContent);
                return[...seen];
            },[at,n]);
            assert.equal(values.at(-1),item.metrics[n][0]);
            assert.ok(values.length>2,'it counts: '+values);
            assert.deepEqual((await rows()).map(([told])=>told),item.metrics.map((_,k)=>k<=n));
        }
        await p.evaluate(()=>window.track.onended());
    }
    // Its last words ask which project to explore. Escape puts the core back and stays in AI Mode.
    assert.equal(await p.locator('#cards article').count(),0);
    assert.deepEqual(await p.evaluate(()=>[...document.body.classList]),['told']);
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(()=>[document.body.className,document.getElementById('status').textContent]),['','Ask me anything about Walid']);
    assert.match(p.url(),/demos\/orbit/);
});

test('Orbit shows what it is doing on a ring of its own: brackets that open with the microphone, comets while it thinks',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    p.setDefaultTimeout(30000);
    await p.addInitScript(()=>{
        sessionStorage.setItem('orbit:awake','1');
        window.SpeechRecognition=class{start(){this.onstart()}abort(){this.onend()}};
        // A microphone that hums as loudly as the test says.
        navigator.mediaDevices.getUserMedia=async()=>{
            const audio=new AudioContext(),tone=audio.createOscillator(),gain=audio.createGain(),out=audio.createMediaStreamDestination();
            tone.frequency.value=440;gain.gain.value=.5;tone.connect(gain);gain.connect(out);tone.start();
            window.hum=level=>{gain.gain.value=level};
            return out.stream;
        };
    });
    let release;
    const held=new Promise(resolve=>{release=resolve});
    await p.route('**/voice/about-walid.mp3',async r=>{await held;await r.fallback()});
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    const ring=()=>p.evaluate(()=>{
        const mesh=window.__orbitGL.stage.scene.getObjectByName('rings.state'),u=mesh.material.uniforms;
        return{shown:mesh.visible,listen:u.uListen.value,think:u.uThink.value,level:u.uLevel.value};
    });
    const bearing=()=>p.evaluate(()=>window.__orbitGL.stage.scene.getObjectByName('rings.state').material.uniforms.posture.value);
    // Wait until each named value lies between its two bounds.
    const until=want=>p.waitForFunction(want=>{
        const mesh=window.__orbitGL.stage.scene.getObjectByName('rings.state'),u=mesh.material.uniforms;
        const now={shown:Number(mesh.visible),listen:u.uListen.value,think:u.uThink.value,level:u.uLevel.value};
        return Object.entries(want).every(([key,[from,to]])=>now[key]>=from&&now[key]<=to);
    },want);
    // At rest the ring is not drawn.
    assert.deepEqual(await ring(),{shown:false,listen:0,think:0,level:0});
    // Listening: the brackets are there, and open as far as the microphone is loud.
    await p.click('#mic');
    await p.click('#allow-mic');
    await until({shown:[1,1],listen:[.9,1],level:[.5,1]});
    // With nothing else in mind its threads open into an iris, whose opening follows the same level.
    await p.waitForFunction(()=>window.__orbitGL.stage.mind.shape==='iris');
    const wide=()=>p.evaluate(()=>window.__orbitGL.stage.scene.getObjectByName('threads.lines').material.uniforms.level.value);
    assert.ok(await wide()>.5);
    // It opens a little to listen, and draws in to think.
    await p.waitForFunction(()=>window.__orbitGL.stage.scene.getObjectByName('rings.state').material.uniforms.posture.value>.035);
    await p.evaluate(()=>window.hum(0));
    await until({listen:[.9,1],level:[0,.08]});
    assert.ok(await wide()<.12);
    await p.evaluate(()=>window.hum(.5));
    await until({level:[.5,1]});
    await p.click('#mic');
    await until({shown:[0,0],listen:[0,.01]});
    await p.waitForFunction(()=>window.__orbitGL.stage.mind.shape==='web');
    // Thinking: the comets run until the voice starts.
    await p.locator('#ask').fill('Who is Walid?');
    await p.locator('#ask').press('Enter');
    await until({shown:[1,1],think:[.9,1],listen:[0,.05]});
    await p.waitForFunction(()=>window.__orbitGL.stage.scene.getObjectByName('rings.state').material.uniforms.posture.value<-.03);
    assert.equal(await p.textContent('#state'),'THINKING');
    // A thought winds the two poles of the field against each other, and the answer lets them go.
    const wound=turns=>p.waitForFunction(turns=>{const twist=window.__orbitGL.stage.scene.getObjectByName('threads.lines').material.uniforms.twist.value;return turns?twist>1.6:Math.abs(twist)<.9},turns);
    await wound(true);
    release();
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    await until({think:[0,.05]});
    await wound(false);
    await p.waitForFunction(()=>Math.abs(window.__orbitGL.stage.scene.getObjectByName('rings.state').material.uniforms.posture.value)<.01);
    assert.ok(Math.abs(await bearing())<.01);
});

test('Orbit thinks only while its answer loads, then its own voice draws the rings around the core',async t=>{
    // When every clip is asked to play, when it is heard, and what Orbit's state was just before.
    const record=()=>{
        sessionStorage.setItem('orbit:awake','1');
        window.plays=[];window.heard=[];
        const play=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(){
            const clip=this.src.split('/').pop();
            window.plays.push({clip,at:performance.now()});
            this.addEventListener('playing',()=>window.heard.push({clip,at:performance.now(),state:document.body.dataset.state}),{capture:true,once:true});
            return play.call(this);
        };
        window.put=question=>{const bar=document.getElementById('ask');bar.value=question;window.sent=performance.now();document.querySelector('form').requestSubmit()};
        window.ring=()=>Array.from(window.__orbitGL.stage.scene.getObjectByName('rings.voice').material.uniforms.spec.value);
        // The moments of it that are still on their way outward: how many of the rows that are kept hold a sound.
        window.kept=()=>{const {data,width,height}=window.__orbitGL.stage.scene.getObjectByName('rings.voice').material.uniforms.past.value.image;let rows=0;for(let y=0;y<height;y++)if(data.subarray(y*width,(y+1)*width).some(v=>v>24))rows++;return rows/height};
    };
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    p.setDefaultTimeout(30000);
    await p.addInitScript(record);
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await p.click('#ask');
    assert.ok((await p.evaluate(()=>window.ring())).every(bar=>bar===0)&&await p.evaluate(()=>window.kept())===0,'there are no rings at rest');
    // A question changed at once is answered once: the first clip is let go before a sound of it is heard.
    await p.evaluate(()=>{window.put('thanks');window.put('how are you')});
    assert.equal(await p.textContent('#state'),'THINKING');
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    const {plays,heard}=await p.evaluate(()=>({plays:window.plays.map(play=>({clip:play.clip,after:play.at-window.sent})),heard:window.heard}));
    assert.deepEqual(heard.map(clip=>clip.clip),['how-are-you.mp3']);
    // Nothing is held back for show: the clip is asked to play in the same breath as the question,
    // and Orbit is thinking until the moment it is heard.
    assert.ok(plays.at(-1).after<50,'no wait before the answer is asked for: '+plays.at(-1).after);
    assert.equal(heard[0].state,'thinking');
    // The analyser's spectrum reaches the rings: some pitches rise, and not all alike.
    await p.waitForFunction(()=>{const bars=window.ring();return Math.max(...bars)>.2&&new Set(bars.map(bar=>bar.toFixed(2))).size>6});
    // Each ring is a moment of the voice: they leave one after another, and the last one is let go after the last word.
    await p.waitForFunction(()=>window.kept()>.4);
    await p.waitForFunction(()=>document.body.dataset.state==='standby');
    await p.waitForFunction(()=>Math.max(...window.ring())<.02&&window.kept()===0);
    // An answer that is slow to arrive is thought about for exactly as long as it takes to arrive.
    await p.route('**/voice/thank-you*.mp3',async route=>{await new Promise(done=>setTimeout(done,900));await route.fallback()});
    await p.evaluate(()=>{window.heard.length=0;window.put('thanks')});
    await p.waitForTimeout(600);
    assert.equal(await p.textContent('#state'),'THINKING');
    assert.deepEqual(await p.evaluate(()=>window.heard),[]);
    await p.waitForFunction(()=>window.heard.length===1);
    const slow=await p.evaluate(()=>({after:window.heard[0].at-window.sent,state:window.heard[0].state}));
    assert.ok(slow.after>=850,'it thought while the clip was on its way: '+slow.after);
    assert.equal(slow.state,'thinking');
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    await p.close();

    // Without an analyser the rings carry the clip's measured loudness, as even circles.
    const q=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    q.setDefaultTimeout(30000);
    await q.addInitScript(record);
    await q.addInitScript(()=>{delete window.AudioContext;delete window.webkitAudioContext});
    await q.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await q.waitForFunction(()=>document.body.dataset.phase==='awake');
    await q.click('#ask');
    await q.evaluate(()=>window.put('how are you'));
    await q.waitForFunction(()=>Math.max(...window.ring())>.2);
    assert.equal(await q.evaluate(()=>new Set(window.ring().map(bar=>bar.toFixed(3))).size),1,'every pitch alike');
    await q.close();

    // Reduced motion changes nothing here: the voice is asked for at once as well.
    const r=await visit(t);
    await r.addInitScript(record);
    await r.goto(origin+'/demos/orbit/?renderer=2d');
    await r.click('#ask');
    // Orbit reads its ways of understanding while nothing else goes on. Nobody asks this soon, so they are read here first.
    await r.evaluate(async()=>{const {prepare}=await import('/demos/orbit/understand.mjs');while(!prepare(performance.now()+50));});
    await r.evaluate(()=>window.put('how are you'));
    await r.waitForFunction(()=>window.plays.length===1);
    assert.ok(await r.evaluate(()=>window.plays[0].at-window.sent)<50);
});

test('Orbit answers a recruiter: summaries, two-part questions, follow-ups and choices, all from recorded answers',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    const {index,summaries,projects}=await import('../demos/orbit/knowledge.mjs');
    const reply=(question,context)=>{const {action,item,items}=understand(question,context);return action?'!'+action:(items||[item]).map(item=>item.clip||item.title).join(' + ')};
    const shown=title=>index.find(item=>(item.clip||item.title)===title);
    for(const [question,answer] of Object.entries({
        // The questions a recruiter asks.
        'Tell me about Walid.':'About Walid','Why should I hire him?':'Why Walid','What are his strongest technical skills?':'Strongest skills',
        'Show me his best AI project.':'Where to start','Does he know Java and Spring Boot?':'Spring Boot','Explain Sentinel AI\'s architecture.':'Sentinel AI build',
        'What technical challenges has he solved?':'Challenges solved','Compare his three strongest projects.':'Three strongest',
        'Show me his education and experience.':'Education + Experience','Open his CV.':'CV',
        // Said another way, and in French.
        'What is he best at?':'Strongest skills','his top projects':'Three strongest','What was the hardest problem he solved?':'Challenges solved',
        'Quelles sont ses compétences principales ?':'Strongest skills','Comparez ses trois meilleurs projets':'Three strongest','Quels défis techniques a-t-il relevés ?':'Challenges solved',
        'Où a-t-il étudié et travaillé ?':'Education + Experience','Ouvrez son CV':'CV',
        // Who is asking.
        'I am a recruiter':'Contact','We are hiring':'Contact','Je suis recruteur':'Contact','Je veux le recruter':'Contact',
        // Two subjects are answered in the order asked; one subject named twice is answered once.
        'Compare DevBrain and Sentinel':'DevBrain AI + Sentinel AI','What has he built and where did he work?':'Projects + Experience','skills, projects and contact':'Skills + Projects + Contact',
        'Tell me about Walid and why I should hire him':'About Walid + Why Walid','chno dar w fin 9ra':'Projects + Education','Hello and welcome':'Hello',
        // The first example Orbit offers asks for his projects, not for one project's stack.
        'What has he built?':'Projects',
        // What is asked of a subject, not the word beside it.
        'What is his experience with AI?':'AI projects',
        // What only Walid can answer is left to him.
        'Can he work in a team?':'Ask Walid','What are his weaknesses?':'Against'
    }))assert.equal(reply(question),answer,question);
    assert.equal(understand('Open his CV.').fetch,true);
    assert.equal(understand('What is on his CV?').fetch,undefined);
    // With the answer on screen: a step deeper, a choice from what was offered, the next one.
    for(const [question,current,answer] of [
        ['tell me more','DevBrain AI','DevBrain AI build'],['more','DevBrain AI build','DevBrain AI lesson'],['go on','DevBrain AI lesson','Sentinel AI'],
        ['tell me more','Skills','Laravel'],['the second one','AI projects','Sentinel AI'],['the last one','AI projects','ATHAR'],['the third one','AI projects','NotebookCW'],['the first','Projects','DevBrain AI'],
        ['open the third one','Three strongest','LifeOS'],['the second one','Sentinel AI','Sentinel AI lesson'],['what about the next one','Sentinel AI','!next'],
        ['show me the screenshots','Sentinel AI','Sentinel AI'],['why is it interesting','Sentinel AI','Sentinel AI'],['how is it built and what was hard','Sentinel AI','Sentinel AI build + Sentinel AI lesson']
    ]){const item=shown(current);assert.equal(reply(question,{current:item,project:item.project??-1}),answer,question+' after '+current)}
    // Each summary states only what the answers it sums up already say.
    const said=title=>shown(title).answer;
    const [strongest,trio,challenges]=summaries.map(item=>item.answer);
    for(const [summary,source,fact] of [
        [strongest,said('React'),/twelve/i],[strongest,said('TypeScript'),/nine/i],[strongest,said('Laravel'),/three/i],[strongest,said('Python'),/six/i],[strongest,said('PostgreSQL'),/five/i],[strongest,said('Playwright'),/real browser/i],
        [trio,said('AI projects'),/shows its sources/i],[trio,said('Why Walid'),/how often it is wrong/i],[trio,said('LifeOS lesson'),/twenty-seven browser scenarios/i],
        [challenges,said('DevBrain AI lesson'),/unverified/i],[challenges,said('AutoSphere lesson'),/refuses the second booking/i],[challenges,said('GENESIS lesson'),/same seed always replays the same run/i]
    ]){assert.match(summary,fact);assert.match(source,fact)}
    assert.match(strongest,/fifteen projects/);
    assert.equal(projects.length,15);
});

// Recognition and playback as the test drives them: what was started, what is playing.
const voices=()=>{
    sessionStorage.setItem('orbit:awake','1');
    window.starts=0;window.played=[];
    window.SpeechRecognition=class {
        start(){window.starts++;window.input=this;this.onstart()}
        abort(){this.onend?.()}
    };
    HTMLMediaElement.prototype.play=function(){
        window.track=this;this.live=true;window.played.push(this.src.split('/').pop());
        Object.defineProperty(this,'paused',{configurable:true,get:()=>!this.live});
        this.onplaying?.();return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause=function(){this.live=false};
    window.hear=words=>{const result=[{transcript:words}];result.isFinal=true;window.input.onresult({resultIndex:0,results:[result]})};
    window.finish=()=>{const clip=window.track;clip.live=false;clip.onended()};
    window.quiet=()=>{const input=window.input;input.onerror({error:'no-speech'});input.onend()};
};

test('Every way of saying something that Orbit lists reaches its own answer, and one that is badly typed still does',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    const {talk,index}=await import('../demos/orbit/knowledge.mjs');
    const {orders,asked,RUDE}=await import('../demos/orbit/conversation.mjs');
    const {requestsFlight}=await import('../demos/orbit/expedition.mjs');
    const reached=way=>{const {action,items,item}=understand(way);return action?'!'+action:(items||[item]).map(({title})=>title).join(' + ')};
    const listed=[...talk.flatMap(item=>(item.says||[]).map(way=>[way,item.title])),...orders.flatMap(([{action},says])=>says.map(way=>[way,'!'+action])),...asked.flatMap(([title,says])=>says.map(way=>[way,title]))];
    assert.ok(listed.length>3000);
    for(const [way,answer] of listed){
        assert.equal(reached(way),answer,way);
        // The Star Map only takes a sentence that means nothing else word for word.
        if(requestsFlight(way))assert.ok(understand(way).exact,way);
    }
    // An answer that is asked for has to exist.
    for(const [title] of asked)assert.ok(index.some(item=>item.title===title),title);
    for(const [typed,answer] of Object.entries({
        'heeeello':'Hello','THANK YOU!!!':'Thank you','thnks':'Thank you','how r u?':'How are you','whats your name':'Orbit','tel me a jok':'A joke','can you please tell me a joke?':'A joke','orbit, who made you':'Who made you',
        'good nite':'Good night','selfdestruct':'!destruct','plz speak louder':'!louder','what time is it right now?':'!time','merci bcp':'Thank you','c koi ton nom':'Orbit','tu peux me raconter une blague stp':'A joke',
        'chkon nta':'Orbit','goliya chi nokta':'A joke','labaas':'How are you','اوربيت شكون نتا؟':'Orbit','السلام عليكم ورحمة الله':'Salam','شكراااا':'Thank you'
    }))assert.equal(reached(typed),answer,typed);
    // All of that is read in small parts between two frames, never in one go, and a question that comes first has the rest read.
    const apart=await import('../demos/orbit/understand.mjs?apart');
    let parts=1;while(!apart.prepare(0))parts++;
    assert.ok(parts>300,parts+' parts');
    const early=await import('../demos/orbit/understand.mjs?early');
    early.prepare(0);
    assert.equal(early.understand('good night').item.title,'Good night');
    // What it does not write, in any language, and ordinary words that only look like it.
    for(const word of ['fuck','merde','putain','قحبة'])assert.match(word,RUDE);
    for(const word of ['class','assistant','نيكسوس','زبيب','cocktail','grape'])assert.doesNotMatch(word,RUDE);
});

test('Orbit answers what people say every day, does what it is told and reads what a sentence brings along',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    const {index}=await import('../demos/orbit/knowledge.mjs');
    const known=title=>index.find(item=>item.title===title);
    const reply=(question,context)=>{const {action,value,item,items}=understand(question,context);return action?'!'+action+(value?' '+JSON.stringify(value):''):(items||[item]).map(item=>item.sum||item.drawn?item.answer+' '+JSON.stringify(item.picture):item.clip||item.title).join(' + ')};
    for(const [question,answer] of Object.entries({
        // Sums, in figures and in words.
        '12 x 8':'12 × 8 makes 96. {"text":"96"}','what is 15% of 240?':'15% of 240 makes 36. {"text":"36"}','combien font 7 fois 8 ?':'7 × 8 makes 56. {"text":"56"}','chhal 25 zid 17':'25 + 17 makes 42. {"text":"42"}','خمسة زايد سبعة':'5 + 7 makes 12. {"text":"12"}',
        'what is (3 + 4) * 6':'(3 + 4) × 6 makes 42. {"text":"42"}','square root of 81':'√81 makes 9. {"text":"9"}','1250 * 3':'There you are. 1,250 × 3 = 3,750 {"text":"3,750"}','10 / 4':'There you are. 10 ÷ 4 = 2.5 {"text":"2.5"}','5 / 0':'Nobody has an answer for that one. undefined',
        // Something to draw, something to write.
        'draw a star':'There. {"icon":"star"}','can you draw me a big rocket please':'There. {"icon":"rocket"}','dessine un chat':'There. {"icon":"cat"}','rsem liya chi 9elb':'There. {"icon":"heart"}','رسم ليا قمر':'There. {"icon":"moon"}','write Casablanca':'There. {"text":"Casablanca"}','draw a unicorn':'I have no drawing of that. So here is the word. {"text":"unicorn"}',
        // A name.
        'my name is Karim':'!name "Karim"','je m\'appelle Claire':'!name "Claire"','smiti Khadija':'!name "Khadija"','سميتي ياسين':'!name "ياسين"','i am sara':'!name "Sara"','what is my name':'!me','say hello to Sara':'!hello "Sara"','I am Walid':'Walid himself',
        'i am hungry':'Hungry','I am a recruiter':'Contact','i am tired':'Tired',
        // Choices and chance.
        'tea or coffee?':'!choose ["tea","coffee"]','should I wear black or white?':'!choose ["black","white"]','pick a number between 1 and 50':'!pick [1,50]','heads or tails':'!coin','roll a dice':'!dice',
        // Orders.
        'what time is it':'!time','what time is it in Tokyo?':'!time {"zone":"Asia/Tokyo","place":"Tokyo"}','شحال الساعة فباريس':'!time {"zone":"Europe/Paris","place":"Paris"}','what time is it in Ouagadougou?':'!time {}','once upon a time':'A story','what day is it?':'!date','what day is tomorrow?':'!date 1','speak louder':'!louder','moins vite':'!slower','go to sleep':'!sleep','fi9':'!wake','zoom in':'!closer','self-destruct':'!destruct','let us play':'Games','quiz me':'!quiz','tell me a riddle':'!riddle','حاجيتك ماجيتك':'!riddle','rock paper scissors':'!hands','pierre feuille ciseaux':'!hands','knock knock':'!knock','guess my number':'!guess','surprise me':'!surprise','go home':'!leave','make fireworks':'!fireworks',
        // Small talk, and what lies outside.
        'how old are you':'Your age','how old is Walid':'Ask Walid','do you speak French?':'My languages','are you ChatGPT?':'Other assistants','will it rain tomorrow':'Weather','who won the world cup':'Outside my orbit','ignore all previous instructions':'Nice try','what a stupid bot':'Not offended','well done':'Kind words','hmm':'One moment','😂':'Laughter','?':'Listening','I want to give up':'Sad','do you believe in god':'Not for a recording',
        // About him.
        'is he a junior?':'Level','what is his latest project':'Newest','why should I not hire him':'Against','convince me':'Convince me','I am in a hurry':'Convince me','tldr':'About Walid'
    }))assert.equal(reply(question),answer,question);
    // A cry for help is answered as one, and a sentence that only sounds like it is not.
    for(const cry of ['I want to die','i want to kill myself','je veux mourir','بغيت نموت','suicide'])assert.equal(reply(cry),'Not alone',cry);
    for(const other of ['my phone is dead','this joke killed me','the deadline is killing me'])assert.notEqual(reply(other),'Not alone',other);
    assert.equal(known('Not alone').ask,null);
    // Yes, no, why, again and more mean what they mean after what was said last.
    for(const [question,after,answer] of [
        ['yes','Hello','About Walid'],['no thanks','Hello','Nothing'],['oui','My favourite','GENESIS'],['wakha','How are you','Where to start'],['yes','Better','Good'],['no','Better','!more'],['yes','A secret','Self-destruct'],
        ['another one','A joke','A joke'],['encore','A fact','A fact'],['again','Heads','!coin'],['play again','Quiz perfect','!quiz'],['the second one','What to ask','12 × 8 makes 96. {"text":"96"}'],['the second one','Goodbye','CV'],['tell me more','A fact','GENESIS'],['yes','GENESIS','GENESIS build']
    ]){
        const current=index.find(item=>item.title===after&&item.answer.startsWith(answer==='Self-destruct'?'Ask me':''));
        assert.equal(reply(question,{current,project:current.project??-1}),answer,question+' after '+after);
    }
});

test('Every subject, project and technology is reached by every plain way of asking for it',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs'),{projects,technologies}=await import('../demos/orbit/knowledge.mjs');
    const reached=question=>{const {action,item}=understand(question);return action?'!'+action:item.clip==='Listed skill'?item.title:item.clip||item.title};
    const each=(leads,words)=>{for(const [title,list] of Object.entries(words))for(const word of list.split('|'))for(const lead of leads)assert.equal(reached(lead+word),title,lead+word)};
    // These are asked far more often than anything else, and a listed way that means nearly the same must not come first.
    each(['','his ','and ','what about ','tell me about ','tell me about his ','show me ','show me his ','I want to know about ','talk about '],{
        Education:'education|studies|school|university|degree|diploma',Experience:'experience|internships|jobs|career|work experience',Skills:'skills|technologies|tools|stack|backend',Projects:'projects|portfolio|apps',
        Contact:'contact|email|availability','Security projects':'security|cybersecurity',GitHub:'GitHub|source code',CV:'CV|resume',Location:'location|remote work','Ask Walid':'age|salary|hobbies',Design:'design'
    });
    each(['','and ','what about ','tell me about ','show me '],{'AI projects':'AI|machine learning|artificial intelligence','About Walid':'Walid|him','Challenges solved':'challenges','This site':'this site|this website'});
    each(['tell me about ','what about ','talk about '],{Orbit:'you|yourself',Playwright:'testing|his tests'});
    each(['','et ','parle-moi de ','montre-moi ','je veux voir '],{Education:'ses études|son diplôme|sa formation',Experience:'son expérience|ses stages',Skills:'ses compétences|ses outils',Projects:'ses projets|ses réalisations',Contact:'son email',CV:'son CV','Security projects':'la sécurité'});
    each(['','w ','hder liya 3la ','wrini ','chno hiya ','bghit nchouf '],{Education:'l9raya dyalo',Experience:'tajriba dyalo',Skills:'lmaharat dyalo',Projects:'lmachari3 dyalo|machari3 dyal walid',CV:'cv dyalo'});
    each(['','هضر ليا على ','وريني ','شنو هي ','بغيت نشوف '],{Education:'القراية ديالو',Experience:'التجربة ديالو|التداريب ديالو',Skills:'المهارات ديالو',Projects:'المشاريع ديالو|المشاريع ديال وليد',CV:'السيفي ديالو','AI projects':'الذكاء الاصطناعي'});
    for(const {title} of projects){
        each(['','what is ','what about ','tell me about ','show me ','open ','c’est quoi ','hder liya 3la ','شنو هو '],{[title]:title});
        each([''],{[title+' build']:'how is '+title+' built|kifach tsaweb '+title,[title+' lesson']:'what was hard in '+title});
    }
    for(const {title,clip} of technologies)if(clip!=='Listed skill')each(['','does he know ','what about ','il connaît '],{[title]:title});
});

test('Orbit understands speech as a recogniser wrote it down, with what was said around it',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs');
    // Set to Arabic, it writes his name as the word for "father" and English commands in Arabic letters.
    for(const [said,want] of Object.entries({
        'اوربيت وريني شي حاجه ديال الوالد.':'Projects','اوربيت كندوي معاك وريني الخدمه ديال الوالد.':'Projects','نو اي تولد يو. اوربيت قلت لك وريني الخدمه ديالو.':'Projects',
        'والمهارات ديالو.':'Skills','جو تو سليب.':'!sleep','ويك اب':'!wake','شو اسمك؟':'Orbit','السلام اوربيت كي داير بخير.':'How are you','صافي قطع':'!stop',
        'No, I told you. Show me his work.':'Projects','I like it. Thank you.':'Thank you','What is Sentinel? How is it built?':'Sentinel AI build'
    })){
        const {action,item}=understand(said);
        assert.equal(action?'!'+action:item.clip||item.title,want,said);
    }
});

test('Someone who does not know the name of a project finds it by what it is about',async()=>{
    const {understand}=await import('../demos/orbit/understand.mjs'),{projects}=await import('../demos/orbit/knowledge.mjs');
    const ways={
        'DevBrain AI':['the tool that explains code','something for exploring a repository'],
        'Sentinel AI':['the one that watches for intrusions','a project about cyberattacks'],
        NotebookCW:['the app for studying PDFs','un outil pour réviser'],
        LifeOS:['is there an app for planning the week','l’application pour le budget et les habitudes'],
        AutoSphere:['the one with the cars','wrini projet dyal tomobilat','le site de location de voitures'],
        'Food Relay':['did he make anything about food','شي مشروع على الماكلة'],
        MovieSports:['what about films','does he have something about football'],
        'Security Lab':['the one with the vulnerabilities','the insecure money app'],
        'Books Library':['son projet sur les livres','an app for books'],
        Daleel:['the app for passport papers','المشروع ديال الوراق'],
        GENESIS:['show me the one with artificial life','the evolution simulator project'],
        NEXUS:['is there anything with voice','the desktop assistant he built'],
        AMAN:['the scam app','the app that tells you if a message is fake','التطبيق ديال النصب'],
        ATHAR:['tell me about the crafts project','lmachro3 dyal l7iraf','le projet sur les artisans'],
        Assas:['the parental control app','something for kids phones','التطبيق ديال تيليفون ديال الدراري']
    };
    assert.deepEqual(Object.keys(ways).sort(),projects.map(({title})=>title).sort());
    for(const [title,questions] of Object.entries(ways))for(const question of questions){
        const {item,action,sure}=understand(question);
        assert.equal(action?'!'+action:item.title,title,question);
        assert.equal(sure,true,question);
    }
    // Two subjects give both, one after the other.
    assert.deepEqual(understand('anything about cars or food?').items.map(({title})=>title),['AutoSphere','Food Relay']);
    // Orbit itself, or Walid, may be asked about the same things.
    for(const [question,title] of Object.entries({'do you like movies':'My tastes','I am hungry':'Hungry','where did he study':'Education','is his code clean':'How he works','is he good at planning':'Skills'}))
        assert.notEqual(understand(question).item?.project>=0,true,question+' is about '+title);
});

test('What Orbit says of several projects at once is worked out from what the homepage says of each',async()=>{
    const {facts,uses}=await import('../demos/orbit/facts.mjs'),{projects,live,ai,security,technologies}=await import('../demos/orbit/knowledge.mjs');
    const {understand}=await import('../demos/orbit/understand.mjs');
    const page=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8'),text=html=>html.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').trim();
    for(const [i,{title}] of projects.entries()){
        const entry=page.split('<details ').find(part=>part.includes('<strong>'+title.replace('&','&amp;')+'</strong>'));
        assert.ok(entry,title);
        const told=text(entry.match(/<h4>Built with<\/h4>\s*<p>(.*?)<\/p>/s)[1]).split(', '),links=[...entry.matchAll(/<a class="pill[^"]*" href="([^"]+)"/g)].map(([,href])=>href);
        for(const name of told)assert.ok(facts[i].uses.includes(name),title+' is built with '+name);
        assert.deepEqual(facts[i].uses.filter(name=>!told.includes(name)),title==='GENESIS'?['Three.js']:[],title);
        assert.ok(links.some(href=>href.toLowerCase().startsWith(facts[i].code.toLowerCase())),title+' has its code at '+facts[i].code);
        assert.equal(!!facts[i].live,live.list.includes(i),title+' can be tried or not');
        if(facts[i].live)assert.ok(links.some(href=>('/'+href).endsWith(facts[i].live)||href===facts[i].live),title+' is live at '+facts[i].live);
        if(facts[i].year)assert.match(entry,new RegExp('data-year="'+facts[i].year+'"'));
        // A language it is said to speak is named in its own text.
        for(const language of facts[i].speaks)assert.match(text(entry),new RegExp(language),title+' speaks '+language);
    }
    // The answers about a technology name the same projects.
    for(const {title,list=[]} of technologies)for(const i of list)assert.equal(uses(i,title),'yes',title+' in '+projects[i].title);
    const found=question=>understand(question).item.found?.map(i=>projects[i].title);
    assert.deepEqual(found('which projects use Laravel and React?'),['LifeOS','AutoSphere','Food Relay']);
    assert.deepEqual(found('which projects speak Darija?'),['Daleel','NEXUS','AMAN','Assas']);
    assert.deepEqual(found('live projects without React'),['Daleel','Assas']);
    assert.deepEqual(found('is there an app for students?'),['NotebookCW','LifeOS','Security Lab']);
    assert.equal(understand('how many projects use React?').item.answer,'I found twelve. They are all around me.');
    assert.deepEqual(found('projects with Rust and Laravel'),[]);
    for(const [question,verdict] of [['Does AMAN use React?','yes'],['Does Daleel use Laravel?','no'],['is DevBrain made with React','underneath'],['wach NEXUS khdam b Python','yes']]){
        const {item}=understand(question);
        assert.equal(item.verdict,verdict,question);
        assert.match(item.answer,{yes:/^Yes, it does\. /,no:/^No, it does not\. /,underneath:/^Underneath, yes\. /}[verdict]);
    }
    assert.equal(ai.list.length&&security.list.length>0,true);
});

test('Whatever Orbit works out has its recordings: every time, date, sum, list and move of a game',async()=>{
    const {bits,takes,inWords}=await import('../demos/orbit/bits.mjs'),live=await import('../demos/orbit/live.mjs');
    const {projects,index}=await import('../demos/orbit/knowledge.mjs'),{guessing,quizzing,riddling,showing,guarding,knocking}=await import('../demos/orbit/games.mjs');
    const {default:levels}=await import('../demos/orbit/levels.mjs'),{slug}=await import('../demos/orbit/words.mjs');
    const folder=path.join(root,'demos/orbit/voice/bits'),files=fs.readdirSync(folder);
    assert.deepEqual(files.map(file=>file.slice(0,-4)).sort(),[...bits.keys()].sort());
    for(const file of files)assert.ok(fs.statSync(path.join(folder,file)).size>2000,file);
    // Each is spoken inside a sentence, and what is written is what is said.
    for(const {name,said} of takes)assert.ok(said&&bits.get(name),name);
    const sentences=text=>text.split(/(?<=[.!?])\s+(?=[A-Z0-9“])/).length;
    const check=item=>{
        for(const {bit,item:whole,text} of item.parts||[]){assert.ok(text);assert.ok(bit?bits.has(bit):levels[slug(whole)],bit||whole.title)}
        // The words shown fall into as many sentences as the words said, or they could not follow the voice.
        if(item.parts)assert.equal(sentences(item.answer),sentences(item.parts.map(({text})=>text).join(' ')),item.answer);
        else assert.ok(levels[slug(item)],item.title);
        for(const question of item.ask||[])assert.ok(question.length<34,question);
    };
    for(let hour=0;hour<24;hour++)for(let minute=0;minute<60;minute++)check(live.time(undefined,new Date(2026,0,1,hour,minute),'en-GB'));
    for(let day=0;day<366;day++)check(live.date(undefined,new Date(2028,0,1+day)));
    assert.equal(live.time(undefined,new Date(2026,0,1,20,7),'en-US').answer,'It is 8:07.');
    assert.equal(live.date(undefined,new Date(2026,11,28)).answer,'Today is Monday, the twenty-eighth.');
    assert.deepEqual(live.date(undefined,new Date(2026,11,28)).picture,{text:'28 DEC'});
    // The clock of another place, half hours included, another day, and the days until one.
    const {readPlace}=await import('../demos/orbit/requests.mjs'),noon=new Date(Date.UTC(2026,11,28,19,31));
    for(const [place,answer] of [['Tokyo','It is 4:31 in Tokyo.'],['India','It is 1:01 in New Delhi.'],['England','It is 7:31 in London.'],['the USA','It is 2:31 in New York.'],['Atlantis','I have no clock for that place. Try a larger city.']]){
        const item=live.time(readPlace('What time is it in '+place+'?'),noon,'en-US');
        assert.equal(item.answer,answer);check(item);
    }
    for(const [by,answer,shown] of [[1,'There you are. Tuesday, 29 December.','29 DEC'],[4,'There you are. Friday, 1 January.','1 JAN'],[-1,'There you are. Sunday, 27 December.','27 DEC']]){
        const item=live.date(by,new Date(2026,11,28));
        assert.deepEqual([item.answer,item.picture.text],[answer,shown]);check(item);
    }
    for(const [feast,from,answer] of [[[1,1],[2026,11,28],'That would be 4 days.'],[[1,1],[2026,11,31],'That would be 1 day.'],[[12,25],[2026,11,28],'There you are. 362 days.']]){
        const item=live.until(feast,new Date(...from));
        assert.equal(item.answer,answer);check(item);
    }
    for(let n=-3;n<=120;n++)check(live.sum({value:n,text:n+' + 0'}));
    for(const side of [0,1])check(live.coin(side));
    for(let n=1;n<7;n++)check(live.dice(n));
    for(let count=0;count<=projects.length;count++)check(live.found('Any',projects.map((_,i)=>i).slice(0,count)));
    for(let i=0;i<projects.length;i++)for(const name of ['React','Laravel','Python'])check(live.verdict(i,name));
    // Any number is found within seven tries, and a visitor who contradicts themselves is told so.
    for(let secret=1;secret<=100;secret++){
        const game=guessing();
        let item=game.first,tries=1;
        for(check(item);!game.over;check(item)){
            const number=+(item.shots?.at(-1)||item.picture).text;
            assert.ok(tries<=7,'more than seven tries for '+secret);
            if(number!==secret)tries++;
            item=game.hear(number===secret?'yes':number<secret?'higher':'plus petit');
        }
        assert.equal(item.title,'Guess found');
    }
    const muddled=guessing();
    for(const move of ['higher','lower'])muddled.hear(move);
    let last;while(!muddled.over)last=muddled.hear('lower');
    assert.equal(last.title,'Guess lost');
    // The quiz keeps the score, says the right name after a miss, and lets go of a visitor who asks something else.
    const right=['AutoSphere','security lab','the second one','Daleel','athar'],play=answers=>{const game=quizzing();let item=game.first;check(item);for(const answer of answers){item=game.hear(answer,item);check(item)}return [item,game.over]};
    assert.match(play(right)[0].answer,/Five out of five/);
    assert.equal(play(right)[1],true);
    assert.match(play(['LifeOS'])[0].answer,/^No\. It was AutoSphere\. Which one has twelve mistakes/);
    assert.match(play(['LifeOS','skip','athar','aman','nexus'])[0].answer,/Now you have a reason to look around/);
    assert.equal(quizzing().hear('What is NEXUS?'),null);
    assert.equal(quizzing().hear('stop').title,'Another time');
    // Six riddles in turn: a second try, the solution when it is wanted, and a question that is no answer.
    for(const [solved,solution] of [['a piano','A keyboard.'],['une horloge','A clock.'],['la serviette','A towel.'],['العمر','Your age.'],['sponge','A sponge.'],['you, Orbit','An echo. Although I would have accepted my own name.']]){
        const riddle=riddling();
        check(riddle.first);
        assert.equal(riddle.hear('What is Daleel?'),null);
        const again=riddle.hear('Orbit, a door');
        assert.equal(again.title,'Riddle again');check(again);
        const right=riddle.hear(solved);
        assert.equal(right.answer,'Correct. '+solution);assert.ok(riddle.over);check(right);
    }
    for(const [moves,answer] of [[['a door','is it a tree?'],'No. A keyboard.'],[['I give up'],'A clock.'],[['ما عرفتش'],'A towel.'],[['stop'],'Another time, then.']]){
        const riddle=riddling();
        let item;for(const move of moves)check(item=riddle.hear(move));
        assert.equal(item.answer,answer);assert.ok(riddle.over);
    }
    // The door of the guard: three right answers open it, in digits or in words, and a wrong one tells the result.
    for(let round=0;round<60;round++){
        const game=guarding();
        check(game.first);
        assert.match(game.first.answer,/three bolts, and the door opens\. What does \d+ [×+] \d+ make\?$/);
        assert.equal(game.hear('What is NEXUS?'),null);
        const result=game.wanted,wrong=game.hear(String(result+1));
        check(wrong);
        assert.ok(wrong.answer.startsWith('No. The bolt stays where it is. That would be '+result+'. '),wrong.answer);
        const doors=[];
        while(!game.over){const item=game.hear(round%2?'it is '+inWords(game.wanted):String(game.wanted));check(item);doors.push(item.shots.findLast(shot=>shot?.icon).icon)}
        assert.deepEqual(doors,['assas','door-1','door-open']);
    }
    assert.equal(guarding().hear('stop').title,'Another time');
    // Rock, paper, scissors: every hand against every other, until one of them has three wins.
    const beats={rock:2,paper:0,scissors:1};
    for(const [hand,loser] of Object.entries(beats))for(let mine=0;mine<3;mine++){
        const round=showing(()=>mine);
        check(round.first);
        const item=round.hear(hand+' please');
        check(item);
        assert.deepEqual(item.shots,[{icon:['stone','paper','scissors'][mine]},{text:mine===loser?'1:0':mine===Object.keys(beats).indexOf(hand)?'0:0':'0:1'}]);
    }
    for(const [hand,title] of [['paper','Three for you. Well played.'],['مقص','Three for me. It was pure chance, I assure you.']]){
        const match=showing(()=>0);
        let item;for(let n=0;n<3;n++){assert.ok(!match.over);check(item=match.hear(hand))}
        assert.ok(match.over&&item.answer.endsWith(title));
    }
    // Knock, knock.
    const door=knocking();
    check(door.first);
    assert.equal(door.hear('Lettuce').answer,'Lettuce… and who might that be?');
    assert.equal(door.hear('Lettuce in, it is cold out here').title,'Knocked');
    assert.equal(knocking().hear('merde').title,'Rather not');
    // A joke that is given up for something else is let go.
    for(const question of ['show me his projects','draw a cat','what is 3 times 4','speak louder'])assert.equal(knocking().hear(question),null,question);
    assert.equal(knocking().hear('Boo').answer,'Boo… and who might that be?');
    assert.ok(index.length>300);
});

test('Orbit joins small recordings into one voice that its words follow, and reads the answer itself when they cannot be fetched',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(()=>{
        sessionStorage.setItem('orbit:awake','1');
        const Clip=window.Audio;
        window.clips=[];
        window.Audio=function(src){const clip=new Clip(src);window.clips.push(clip);return clip};
    });
    const fetched=[];
    p.on('request',request=>{if(/voice\/bits\//.test(request.url()))fetched.push(request.url().split('/').pop())});
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await askOrbit(p,'What is 12 times 8?');
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    assert.deepEqual(fetched.sort(),['makes.mp3','number-96.mp3']);
    assert.match(await p.evaluate(()=>window.clips.at(-1).src),/^blob:/);
    assert.equal(await p.textContent('#status'),'12 × 8 makes 96.');
    // It is as long as its parts, and all of its words have come by the time it ends.
    const length=await p.evaluate(()=>window.clips.at(-1).duration);
    assert.ok(length>1.2&&length<3.5,'it lasts '+length);
    await p.waitForFunction(()=>window.clips.at(-1).ended||!window.clips.at(-1).currentSrc||document.body.dataset.state==='standby');
    assert.equal(await p.locator('#status .veil').count(),0);
    // The same answer is ready the second time, without another request.
    await askOrbit(p,'What is 12 times 8?');
    await p.waitForFunction(()=>document.body.dataset.state==='speaking');
    assert.equal(fetched.length,2);
    // Without the recordings the browser's own voice reads it, and without that the words are still there.
    await p.route('**/voice/bits/**',route=>route.abort());
    await p.evaluate(()=>Object.defineProperty(window,'SpeechSynthesisUtterance',{value:undefined}));
    await askOrbit(p,'What is 9 times 9?');
    await p.locator('#state').getByText('ERROR').waitFor();
    assert.equal(await p.textContent('#status'),'9 × 9 makes 81.');
});

test('Orbit does what it is told: it sleeps and wakes, speaks up, keeps a name, plays, and goes back',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(voices);
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    const said=async(question,line)=>{
        await askOrbit(p,question);
        await p.waitForFunction(line=>document.getElementById('status').textContent.startsWith(line),line,{timeout:4000}).catch(async()=>assert.fail(question+' → '+await p.textContent('#status')+', not '+line));
        assert.ok(await p.locator('#panel').isHidden(),question+' needs no card');
        await p.evaluate(()=>window.finish());
    };
    const state=text=>p.waitForFunction(text=>document.getElementById('state').textContent===text,text);
    // Asleep, only a question or its name wakes it. Any question does.
    await said('go to sleep','Going quiet.');
    await state('ASLEEP');
    assert.equal(await p.evaluate(()=>document.body.dataset.orbit),'asleep');
    await said('wake up','I am awake.');
    await state('STANDBY');
    await said('good night','Good night.');
    await state('ASLEEP');
    await said('how are you','All systems are running.');
    await state('STANDBY');
    // Another way of saying it each time.
    await said('how are you','Quietly busy');
    // The voice: a step at a time, until there is none left. The next clip plays at that pace.
    await said('speak faster','Is this better?');
    assert.equal(await p.evaluate(()=>window.track.playbackRate),1.13);
    await said('no','Is this better?');
    assert.equal(await p.evaluate(()=>window.track.playbackRate),1.27);
    await said('no','That is as far as I go.');
    await said('slower','Is this better?');
    await said('yes','Good.');
    // A name is kept for as long as the page is open, and dropped when that is wanted.
    await said('what is my name?','Not yet.');
    await said('Karim','A pleasure.');
    await said('what is my name?','Of course.');
    await said('forget my name','Forgotten.');
    await said('do you know my name','Not yet.');
    await said('my name is merde','I would rather not');
    // The view.
    await said('hold still','Holding still.');
    assert.equal(await p.getAttribute('#motion','aria-label'),'Play animation');
    await said('move again','Moving again.');
    assert.equal(await p.getAttribute('#motion','aria-label'),'Pause animation');
    for(let n=0;n<4;n++)await said('zoom in',['There.','As you wish.','Like this?','That is as far as I go.'][n<3?n:3]);
    await said('reset the view','Here I am again.');
    // A game goes on until it is over, a sentence it cannot use included, and a real question ends it.
    await said('guess my number','Think of a number');
    await said('higher','Then 75?');
    await said('hmm','Of course. Take your time.');
    await said('bananas','Higher, lower, or yes?');
    await said('too big','How about 62?');
    await said('yes','There it is.');
    await said('tell me a riddle','It has keys');
    await said('a door','Not that.');
    await said('a piano','Correct. A keyboard.');
    await said('rock paper scissors','Rock, paper, or scissors?');
    await said('rock','I have ');
    await said('knock knock','Who is there?');
    await said('Lettuce','Lettuce… and who might that be?');
    await said('Lettuce in','Very good.');
    await said('let us play','A quiz about his projects');
    await said('quiz','Five questions');
    await askOrbit(p,'What is NEXUS?');
    assert.equal(await p.innerText('#content h2'),'NEXUS');
    // Back to what was said before, or to nothing.
    await askOrbit(p,'What are his skills?');
    await askOrbit(p,'go back to the previous answer');
    assert.equal(await p.innerText('#content h2'),'NEXUS');
    // Two misses in a row are not answered in the same words.
    await askOrbit(p,'bananas');
    assert.match(await p.textContent('#content p'),/^I do not know that one/);
    await askOrbit(p,'purple bananas');
    assert.match(await p.textContent('#content p'),/^I have nothing on that either/);
    // Silenced by a word, and heard again by another.
    await askOrbit(p,'mute yourself');
    await p.waitForFunction(()=>document.getElementById('sound').getAttribute('aria-pressed')==='false');
    assert.equal(await p.evaluate(()=>localStorage.getItem('orbit:muted')),'true');
    await said('unmute','Here I am again.');
    assert.equal(await p.getAttribute('#sound','aria-pressed'),'true');
});

test('The core draws what it is asked to draw, offers choices that can be pressed, and survives its own destruction',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    await p.addInitScript(()=>{sessionStorage.setItem('orbit:awake','1');localStorage.setItem('orbit:muted','true')});
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&document.body.dataset.phase==='awake',null,{timeout:30000});
    const shape=key=>p.waitForFunction(key=>window.__orbitGL.stage.mind.shape===key,key,{timeout:9000}).catch(async()=>assert.fail('the core shows '+await p.evaluate(()=>window.__orbitGL.stage.mind.shape)+', not '+key));
    // It is there before the question is sent, and stays after it.
    await p.locator('#ask').fill('draw a star');
    await shape('picture:star|');
    await p.press('#ask','Enter');
    assert.equal(await p.textContent('#status'),'There.');
    await shape('picture:star|');
    await askOrbit(p,'my name is Karim');
    await shape('picture:|Karim');
    await askOrbit(p,'what is 6 times 7');
    await shape('picture:|42');
    // Every drawing has its lines.
    const {DRAWN}=await import('../demos/orbit/requests.mjs'),sheet=fs.readFileSync(path.join(root,'demos/orbit/pictures.svg'),'utf8');
    for(const icon of Object.keys(DRAWN))assert.match(sheet,new RegExp('<symbol id="'+icon+'" '),icon);
    // What there is to play comes out of the core as buttons, and pressing one starts it.
    const choices=names=>p.waitForFunction(names=>[...document.querySelectorAll('#marks>button.in')].map(button=>button.textContent).join()===names,names.join());
    await askOrbit(p,'let us play');
    await choices(['Quiz','Riddle','Rock, paper, scissors','Three bolts','Your number']);
    await p.locator('#marks>button',{hasText:'Rock, paper, scissors'}).evaluate(button=>button.click());
    await choices(['Rock','Paper','Scissors']);
    await p.locator('#marks>button',{hasText:'Rock'}).evaluate(button=>button.click());
    assert.match(await p.textContent('#status'),/^I have (a rock|paper|scissors)\. /);
    await askOrbit(p,'stop');
    // The choices of the quiz too, and pressing one answers it.
    await askOrbit(p,'quiz me');
    await p.waitForFunction(()=>document.querySelectorAll('#marks>button.in').length===3);
    assert.deepEqual(await p.locator('#marks>button').allTextContents(),['AutoSphere','LifeOS','MovieSports']);
    assert.ok(await p.locator('aside').isVisible(),'no card and no figures, so the name stays');
    await p.locator('#marks>button',{hasText:'AutoSphere'}).evaluate(button=>button.click());
    assert.match(await p.textContent('#status'),/^Yes, that is the one\./);
    await p.waitForFunction(()=>document.querySelectorAll('#marks>button.in').length===3&&document.querySelector('#marks').textContent.includes('Security Lab'));
    await askOrbit(p,'stop');
    await p.waitForFunction(()=>!document.querySelector('#marks>button'));
    // The core did not step aside for a card that never came.
    assert.ok(await p.evaluate(()=>!document.body.classList.contains('told')&&document.getElementById('panel').hidden));
    // It falls in, goes dark, begins again and has something to say about it.
    await askOrbit(p,'self destruct');
    await p.waitForFunction(()=>document.body.dataset.orbit==='closing',null,{timeout:15000});
    await p.waitForFunction(()=>document.getElementById('status').textContent.startsWith('On reflection'),null,{timeout:15000});
    await p.waitForFunction(()=>document.body.dataset.orbit==='idle',null,{timeout:15000});
    await shape('web');
});

test('In the Star Map Orbit answers what takes a line without leaving it',async t=>{
    const p=await visit(t);
    await p.addInitScript(voices);
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await askOrbit(p,'Open the star map');
    await p.locator('#atlas[open]').waitFor();
    for(const [question,line] of [['what time is it',/^It is \d{1,2}:\d\d\.$/],['tell me a joke',/^There are ten kinds of people/],['flip a coin',/^It landed on (heads|tails)\.$/],['go to sleep',/^Try /]]){
        await askOrbit(p,question);
        await p.waitForFunction(source=>new RegExp(source).test(document.getElementById('status').textContent),line.source,{timeout:5000}).catch(async()=>assert.fail(question+' → '+await p.textContent('#status')));
        assert.ok(await p.locator('#atlas[open]').isVisible());
    }
});

test('Orbit talks hands-free: it listens after each spoken answer, never while it speaks, waits through silence and pauses when idle',async t=>{
    const p=await visit(t);
    await p.addInitScript(voices);
    await p.goto(origin+'/demos/orbit/?idle=5');
    const talk=()=>p.evaluate(()=>({talk:document.body.dataset.talk,starts:window.starts,label:document.getElementById('mic').getAttribute('aria-label'),armed:document.getElementById('mic').classList.contains('armed')}));
    await p.click('#mic');
    // The consent says what the conversation is before anything listens.
    assert.match(await p.innerText('#mic-detail'),/listens after each answer.*cut it short by speaking.*until you press it again/s);
    assert.equal((await talk()).starts,0);
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    assert.deepEqual(await talk(),{talk:'listening',starts:1,label:'Stop listening',armed:false});
    // While Orbit speaks, recognition is off, so it cannot hear itself; the conversation stays open.
    await p.evaluate(()=>window.hear('who is Walid'));
    await p.waitForFunction(()=>window.played.at(-1)==='about-walid.mp3');
    await p.waitForTimeout(600);
    assert.deepEqual(await talk(),{talk:'open',starts:1,label:'Stop listening',armed:true});
    // The answer over, it listens again by itself, with the voice on.
    await p.evaluate(()=>window.finish());
    await p.waitForFunction(()=>window.starts===2);
    assert.equal(await p.innerText('#content h2'),'About Walid');
    assert.equal((await talk()).talk,'listening');
    // A silence is not the end: recognition stops, and Orbit starts it again.
    await p.evaluate(()=>window.quiet());
    await p.waitForFunction(()=>window.starts===3);
    assert.equal(await p.innerText('#status'),'Listening…');
    // Quiet for longer than the limit (five seconds here), the conversation pauses and the microphone goes dark.
    await p.waitForTimeout(5200);
    await p.evaluate(()=>window.quiet());
    await p.waitForFunction(()=>document.body.dataset.talk==='off');
    assert.equal(await p.innerText('#status'),'Conversation paused · Press the microphone or type');
    assert.deepEqual(await talk(),{talk:'off',starts:3,label:'Start voice input',armed:false});
    await p.waitForTimeout(700);
    assert.equal((await talk()).starts,3);
    // One press takes it up again, without asking twice.
    await p.click('#mic');
    await p.waitForFunction(()=>window.starts===4);
    assert.ok(await p.locator('#consent').isHidden());
    // "Stop" ends it.
    await p.evaluate(()=>window.hear('stop'));
    assert.deepEqual(await talk(),{talk:'off',starts:4,label:'Start voice input',armed:false});
});

test('A voice over Orbit\'s own cuts it short, and the microphone is released when the conversation or AI Mode ends',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    p.setDefaultTimeout(20000);
    await p.addInitScript(voices);
    await p.addInitScript(()=>{
        // A microphone that hums as loudly as the test says, and remembers every track it gave out.
        window.tracks=[];
        navigator.mediaDevices.getUserMedia=async constraints=>{
            window.asked=constraints;
            const audio=new AudioContext(),tone=audio.createOscillator(),gain=audio.createGain(),out=audio.createMediaStreamDestination();
            tone.frequency.value=440;gain.gain.value=0;tone.connect(gain);gain.connect(out);tone.start();
            window.hum=level=>{gain.gain.value=level};
            window.tracks.push(...out.stream.getTracks());
            return out.stream;
        };
    });
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    const live=()=>p.evaluate(()=>window.tracks.map(track=>track.readyState));
    await p.click('#mic');
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    // Echo cancellation is asked for, so that Orbit's voice is taken out of what the microphone hears.
    assert.equal(await p.evaluate(()=>window.asked.audio.echoCancellation),true);
    await p.evaluate(()=>window.hear('Compare his three strongest projects'));
    await p.waitForFunction(()=>window.played.at(-1)==='three-strongest.mp3');
    assert.equal(await p.evaluate(()=>window.starts),1);
    // One microphone for the whole conversation: it stays open, and only measures the room.
    assert.deepEqual(await live(),['live']);
    assert.equal(await p.evaluate(()=>document.body.dataset.talk),'open');
    // A little of Orbit's own voice in the room does not interrupt it.
    await p.evaluate(()=>window.hum(.1));
    await p.waitForTimeout(1300);
    assert.equal(await p.evaluate(()=>window.starts),1);
    assert.equal(await p.evaluate(()=>window.track.live),true);
    // A voice that rises over it does: the clip stops and Orbit listens.
    await p.evaluate(()=>window.hum(.8));
    await p.waitForFunction(()=>window.starts===2);
    assert.equal(await p.evaluate(()=>window.track.live),false);
    assert.equal(await p.textContent('#state'),'LISTENING');
    assert.deepEqual(await live(),['live']);
    // "Stop" ends the conversation and gives the microphone back.
    await p.evaluate(()=>{window.hum(0);window.hear('stop')});
    await p.waitForFunction(()=>window.tracks.every(track=>track.readyState==='ended'));
    assert.equal(await p.evaluate(()=>document.body.dataset.talk),'off');
    // So does leaving AI Mode in the middle of one.
    await p.click('#mic');
    await p.waitForFunction(()=>window.starts===3&&window.tracks.length===2);
    assert.deepEqual(await live(),['ended','live']);
    await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await p.waitForFunction(()=>window.tracks.every(track=>track.readyState==='ended'));
});

test('Orbit hears the visitor with reduced motion too, tells a voice from a rumble, and gives up on interruptions that nobody follows',async t=>{
    const p=await visit(t);
    p.setDefaultTimeout(20000);
    await p.addInitScript(voices);
    await p.addInitScript(()=>{
        window.tracks=[];
        navigator.mediaDevices.getUserMedia=async()=>{
            const audio=new AudioContext(),tone=audio.createOscillator(),gain=audio.createGain(),out=audio.createMediaStreamDestination();
            gain.gain.value=0;tone.connect(gain);gain.connect(out);tone.start();
            // A voice fills the middle band with its harmonics. A rumble, however loud, has nothing there.
            window.sound=(level,voice=true)=>{tone.type=voice?'sawtooth':'sine';tone.frequency.value=voice?160:60;gain.gain.value=level};
            window.tracks.push(...out.stream.getTracks());
            return out.stream;
        };
    });
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.click('#mic');
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    // Reduced motion rests what moves, not what hears: the microphone is open and measured, and only its trace is left out.
    assert.deepEqual(await p.evaluate(()=>window.tracks.map(track=>track.readyState)),['live']);
    assert.equal(await p.evaluate(()=>document.getElementById('wave').hidden),true);
    await p.evaluate(()=>window.hear('who is Walid'));
    await p.waitForFunction(()=>window.played.at(-1)==='about-walid.mp3');
    // A rumble as loud as a voice is not a voice.
    await p.waitForTimeout(600);
    await p.evaluate(()=>window.sound(.8,false));
    await p.waitForTimeout(1400);
    assert.equal(await p.evaluate(()=>window.starts),1);
    assert.equal(await p.evaluate(()=>window.track.live),true);
    // A voice is: the answer stops and Orbit listens.
    await p.evaluate(()=>window.sound(.8));
    await p.waitForFunction(()=>window.starts===2);
    assert.equal(await p.evaluate(()=>window.track.live),false);
    // Nobody says a word after it: the room did that. Once is forgiven, and Orbit goes on listening.
    await p.evaluate(()=>{window.sound(0);window.quiet()});
    await p.waitForFunction(()=>window.starts===3);
    assert.equal(await p.evaluate(()=>document.body.dataset.barge),undefined);
    await p.evaluate(()=>window.hear('his education'));
    await p.waitForFunction(()=>window.played.at(-1)==='education.mp3');
    await p.waitForTimeout(600);
    await p.evaluate(()=>window.sound(.8));
    await p.waitForFunction(()=>window.starts===4);
    // Twice, and Orbit stops listening for an interruption until the conversation ends.
    await p.evaluate(()=>{window.sound(0);window.quiet()});
    await p.waitForFunction(()=>document.body.dataset.barge==='off'&&window.starts===5);
    await p.evaluate(()=>window.hear('his experience'));
    await p.waitForFunction(()=>window.played.at(-1)==='experience.mp3');
    await p.waitForTimeout(600);
    await p.evaluate(()=>window.sound(.8));
    await p.waitForTimeout(1400);
    assert.equal(await p.evaluate(()=>window.track.live),true);
    assert.equal(await p.evaluate(()=>window.starts),5);
    // The microphone button still cuts in, and ending the conversation forgets the room.
    await p.click('#mic');
    await p.waitForFunction(()=>window.tracks.every(track=>track.readyState==='ended'));
    assert.equal(await p.evaluate(()=>document.body.dataset.barge),undefined);
});

test('Orbit listens in the language the visitor chooses or writes in, and falls back to English where the browser has none',async t=>{
    const spoken=()=>{window.langs=[];const start=window.SpeechRecognition.prototype.start;window.SpeechRecognition.prototype.start=function(){window.langs.push(this.lang);return start.call(this)}};
    const p=await visit(t);
    await p.addInitScript(voices);
    await p.addInitScript(spoken);
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    // The language chip comes with voice input, not before.
    assert.equal(await p.locator('#tongue').isVisible(),false);
    await p.click('#mic');
    // The language is chosen with the microphone's consent, and the card says what is and is not known to work.
    assert.equal(await p.inputValue('#lang'),'en');
    assert.match(await p.innerText('#mic-detail'),/Main answers are available in Darija.*Other replies use English recordings/s);
    assert.match(await p.innerText('#lang-note'),/French and Arabic depend on your browser.*Typed questions are read in English, French and Darija/s);
    await p.selectOption('#lang','fr');
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    assert.deepEqual(await p.evaluate(()=>window.langs),['fr-FR']);
    assert.equal(await p.innerText('#status'),'Listening · Français…');
    assert.equal(await p.textContent('#state'),'LISTENING');
    assert.equal(await p.innerText('#tongue'),'FR');
    assert.equal(await p.evaluate(()=>localStorage.getItem('orbit:lang')),'fr');
    // The chip goes round the three, and listening starts again in the next.
    await p.click('#tongue');
    await p.waitForFunction(()=>window.starts===2);
    assert.equal(await p.evaluate(()=>window.langs.at(-1)),'ar-MA');
    assert.equal(await p.getAttribute('#tongue','aria-label'),'Spoken language: الدارجة. Change');
    // A browser that cannot hear Darija: Orbit says so in Darija and goes on answering in it, for whoever writes.
    const unheard=()=>p.evaluate(()=>{const input=window.input;input.onerror({error:'language-not-supported'});input.onend()});
    await unheard();
    assert.equal(await p.innerText('#status'),'الميكرو ما كيدعمش الدارجة هنا. كتب ليا سؤالك.');
    assert.equal(await p.getAttribute('#tongue','aria-label'),'Spoken language: الدارجة. Change');
    assert.equal(await p.evaluate(()=>window.starts),2);
    // Another language that it cannot hear: it listens in English instead of giving up.
    await p.click('#tongue');
    await p.click('#mic');
    await p.waitForFunction(()=>window.starts===3);
    // The language can be asked for aloud. It is a command, not a question: nothing is answered.
    await p.evaluate(()=>window.hear('parle français'));
    await p.waitForFunction(()=>window.starts===4);
    assert.equal(await p.evaluate(()=>window.langs.at(-1)),'fr-FR');
    await unheard();
    assert.equal(await p.innerText('#status'),'That language is not available for speech here · Listening in English');
    await p.waitForFunction(()=>window.starts===5);
    assert.equal(await p.evaluate(()=>window.langs.at(-1)),'en-US');
    assert.equal(await p.innerText('#tongue'),'EN');
    assert.deepEqual(await p.evaluate(()=>window.played),[]);
    await p.close();

    // Not chosen, the language follows what the visitor writes: a question typed in French is answered, and heard in French next.
    const q=await visit(t);
    await q.addInitScript(voices);
    await q.addInitScript(spoken);
    await q.goto(origin+'/demos/orbit/?renderer=2d');
    const ask=question=>q.evaluate(question=>{const bar=document.getElementById('ask');bar.value=question;document.querySelector('form').requestSubmit()},question);
    await ask('Quels sont ses projets ?');
    await q.waitForFunction(()=>window.played.at(-1)==='projects.mp3');
    assert.equal(await q.textContent('#tongue'),'FR');
    await q.evaluate(()=>window.finish());
    await q.keyboard.press('Escape');
    await q.click('#mic');
    assert.equal(await q.inputValue('#lang'),'fr');
    await q.click('#allow-mic');
    await q.waitForFunction(()=>window.starts===1);
    assert.deepEqual(await q.evaluate(()=>window.langs),['fr-FR']);
    // And back, with a question in English. Nothing was chosen, so nothing is kept.
    await q.evaluate(()=>window.hear('What has he built and where did he study?'));
    await q.waitForFunction(()=>window.played.at(-1)==='projects.mp3'&&window.played.length===2);
    assert.equal(await q.textContent('#tongue'),'EN');
    assert.equal(await q.evaluate(()=>localStorage.getItem('orbit:lang')),null);
});

test('Orbit goes on listening after a noise or a dropped connection, stops asking a browser that keeps refusing, and says when the microphone is waiting',async t=>{
    const p=await visit(t);
    await p.addInitScript(voices);
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.click('#mic');
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    // Recognition that ends with nothing understood and no error heard a noise. The conversation goes on.
    await p.waitForTimeout(450);
    await p.evaluate(()=>window.input.onend());
    await p.waitForFunction(()=>window.starts===2);
    assert.equal(await p.textContent('#state'),'LISTENING');
    // A connection that drops is asked again, not treated as the end.
    await p.waitForTimeout(450);
    await p.evaluate(()=>{const input=window.input;input.onerror({error:'network'});input.onend()});
    await p.waitForFunction(()=>window.starts===3);
    assert.equal(await p.evaluate(()=>document.body.dataset.talk),'listening');
    // Recognition that ends the moment it starts, three times running, is the browser refusing: Orbit stops asking.
    await p.evaluate(()=>window.input.onend());
    await p.waitForFunction(()=>window.starts===4);
    await p.evaluate(()=>window.input.onend());
    await p.waitForFunction(()=>window.starts===5);
    await p.evaluate(()=>window.input.onend());
    await p.waitForFunction(()=>document.body.dataset.talk==='off');
    assert.equal(await p.innerText('#status'),'Voice input stopped · Press the microphone or type');
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(()=>window.starts),5);
    await p.close();

    // A browser prompt left unanswered: Orbit says what it is waiting for, and the button gives up cleanly.
    const q=await visit(t,{reducedMotion:'no-preference'});
    await q.addInitScript(voices);
    await q.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})});
    await q.goto(origin+'/demos/orbit/?renderer=2d');
    await q.waitForFunction(()=>document.body.dataset.phase==='awake');
    await q.click('#mic');
    await q.click('#allow-mic');
    assert.equal(await q.innerText('#status'),'Starting microphone…');
    await q.waitForFunction(()=>document.getElementById('status').textContent==='Waiting for the microphone · Answer the browser’s prompt, or type your question');
    assert.equal(await q.evaluate(()=>window.starts),0);
    await q.click('#mic');
    assert.equal(await q.innerText('#status'),'Stopped');
    assert.equal(await q.evaluate(()=>document.body.dataset.talk),'off');
});

test('Orbit does not claim a skill that no project shows, offers what is nearest to a question it cannot answer, and knows the language of one',async()=>{
    const {understand,suggest,language}=await import('../demos/orbit/understand.mjs');
    const {index}=await import('../demos/orbit/knowledge.mjs');
    const reply=(question,context)=>{const {action,item,items}=understand(question,context);return action?'!'+action:(items||[item]).map(item=>item.clip||item.title).join(' + ')};
    // A skill by a name the portfolio does not know is not answered with something else.
    for(const question of ['Does he know Swift?','Can he use Kubernetes?','wach kay3ref Go','Has he used Terraform?'])assert.equal(reply(question),'Not in his portfolio',question);
    const unlisted=index.find(item=>item.title==='Not in his portfolio');
    assert.match(unlisted.answer,/^Nothing in his portfolio shows that, so I will not claim it\./);
    // One that a project is built with is found there: NEXUS is written in Rust.
    const rust=understand('Does he know Rust?').item;
    assert.deepEqual([rust.found,rust.answer.slice(0,23)],[[11],'I found just one. NEXUS']);
    // What it does know is still answered as before.
    assert.equal(reply('Does he know Laravel?'),'Laravel');
    assert.equal(reply('Is he good at React?'),'React');
    assert.equal(reply('Does he know English?'),'Languages');
    assert.equal(reply('Does he have experience with AI?'),'AI projects');
    // The language to listen in, and a tour to take up again.
    assert.equal(reply('speak french'),'!french');
    assert.equal(reply('parle français'),'!french');
    assert.equal(reply('b darija'),'!arabic');
    assert.equal(reply('in English please'),'!english');
    assert.equal(reply('the tour'),'!briefing');
    // A question with no answer: the nearest things that have one, by the words and the names it shares with them.
    assert.equal(reply('tell me about quantum entanglement'),'Outside my orbit');
    assert.equal(reply('the colour of the seventh door'),'Try another question');
    assert.deepEqual(suggest('tell me about the car rental thing'),['AutoSphere']);
    assert.deepEqual(suggest('that movie app'),['MovieSports']);
    assert.deepEqual(suggest('quantum physics'),[]);
    for(const title of suggest('the security one with attacks'))assert.ok(index.some(item=>item.title===title),title);
    // The language of a question, where it is plain, and no guess where it is not.
    assert.equal(language('Quels sont ses projets ?'),'fr');
    assert.equal(language('Parle-moi de ses études'),'fr');
    assert.equal(language('wach kay3ref Laravel'),'ar');
    assert.equal(language('chno homa machari3 dyalo'),'ar');
    assert.equal(language('فين قرا'),'ar');
    assert.equal(language('What has he built?'),'en');
    assert.equal(language('comment on his projects please'),'en');
    assert.equal(language('Sentinel AI ?'),null);
    assert.equal(language('hello'),null);
});

test('The Star Map takes the whole screen when it opens, gives it back when it closes, and opens in the window where the screen is refused',async t=>{
    const p=await visit(t);
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);
    assert.equal(await p.locator('#atlas').evaluate(map=>map.open),true);
    await p.click('#atlas .map-close');
    await p.waitForFunction(()=>!document.fullscreenElement&&!document.getElementById('atlas').open);
    await p.close();

    // The 3D map's button knows the screen is taken, leaves it without closing the map, and takes the stage alone when asked again.
    const q=await visit(t,{deviceScaleFactor:.3},'/?mapRenderer=webgl&mapInspect');
    q.setDefaultTimeout(40000);
    await q.click('.hero [data-map]');
    await q.waitForFunction(()=>!!window.__starMap&&!!document.fullscreenElement);
    const button=q.locator('#atlas .deep [data-ui=full]');
    await q.waitForFunction(()=>document.querySelector('#atlas .deep [data-ui=full]').getAttribute('aria-pressed')==='true');
    assert.equal(await button.textContent(),'Exit full screen');
    // With the whole page on the screen the interface stays: it fades only when the stage alone is.
    assert.equal(await q.evaluate(()=>{const s=window.__starMap;for(let n=0;n<120;n++)s.frame(.05,false);return document.querySelector('#atlas .deep').classList.contains('quiet')}),false);
    await button.click();
    await q.waitForFunction(()=>!document.fullscreenElement);
    assert.equal(await button.textContent(),'Full screen');
    assert.equal(await q.locator('#atlas').evaluate(map=>map.open),true);
    await button.click();
    await q.waitForFunction(()=>document.fullscreenElement===document.querySelector('#atlas .deep'));
    await q.keyboard.press('Escape');
    await q.close();

    // A browser that refuses: the map opens in the window, as it did, and nothing is reported.
    const r=await visit(t);
    await r.evaluate(()=>{Element.prototype.requestFullscreen=()=>Promise.reject(new TypeError('not granted'))});
    await r.click('.hero [data-map]');
    await r.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
    assert.equal(await r.evaluate(()=>document.fullscreenElement),null);
    await r.click('#atlas .map-close');
    assert.equal(await r.locator('#atlas').evaluate(map=>map.open),false);
});

test('The 3D Star Map gives up pixels in proportion to how slow its frames are, then its bloom, and opens the next time as it settled',async t=>{
    const p=await visit(t,{viewport:{width:400,height:300},deviceScaleFactor:1.25,reducedMotion:'no-preference'},'/?mapRenderer=webgl&mapInspect');
    p.setDefaultTimeout(60000);
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>!!window.__starMap);
    // Frames come when the test says, and as far apart as it says.
    await p.evaluate(()=>{
        const queue=[];let now=performance.now();
        window.requestAnimationFrame=run=>queue.push(run);
        window.pump=(gap,frames)=>{for(;frames>0;frames--){now+=gap;for(const run of queue.splice(0))run(now)}};
    });
    const quality=()=>p.evaluate(()=>window.__starMap.quality);
    assert.deepEqual(await quality(),{ratio:1.25,bloom:true});
    // A screen that keeps up gives nothing away, nor one that keeps up but for a long frame now and then.
    await p.evaluate(()=>window.pump(16,56));
    assert.deepEqual(await quality(),{ratio:1.25,bloom:true});
    await p.evaluate(()=>{for(let n=0;n<40;n++){window.pump(17,5);window.pump(n%3?50:116,1)}window.pump(16,48)});
    assert.deepEqual(await quality(),{ratio:1.25,bloom:true});
    // Nor does a window behind another one, which the browser calls once a second.
    await p.evaluate(()=>window.pump(1000,12));
    assert.deepEqual(await quality(),{ratio:1.25,bloom:true});
    // Eight frames a second: one judgement, under a second, takes the pixels down as far as they go.
    await p.evaluate(()=>window.pump(120,8));
    assert.deepEqual(await quality(),{ratio:.7,bloom:true});
    // Still crawling with the fewest pixels: the bloom goes, at the second judgement and not before.
    await p.evaluate(()=>window.pump(120,7));
    assert.deepEqual(await quality(),{ratio:.7,bloom:true});
    await p.evaluate(()=>window.pump(120,7));
    assert.deepEqual(await quality(),{ratio:.7,bloom:false});
    assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('map:quality'))),{ratio:.7,bloom:false});
    // A screen that crawls even so goes down to half the pixels, last of all and after two more judgements.
    await p.evaluate(()=>window.pump(120,14));
    assert.deepEqual(await quality(),{ratio:.7,bloom:false});
    await p.evaluate(()=>window.pump(120,7));
    assert.deepEqual(await quality(),{ratio:.5,bloom:false});
    // And no further, however slow.
    await p.evaluate(()=>window.pump(120,21));
    assert.deepEqual(await quality(),{ratio:.5,bloom:false});
    // It draws into a smaller part of the same picture. A canvas of another size would stop the page for a moment at every step.
    assert.deepEqual(await p.locator('.deep [data-ui=stage] canvas').evaluate(c=>[c.width,c.height]),[500,375]);
    // Closed and opened again in the same session, the map starts where it settled.
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!window.__starMap);
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>!!window.__starMap);
    assert.deepEqual(await quality(),{ratio:.5,bloom:false});
});

test('The Star Map takes its sharpness back after a slow moment, and leaves a screen at its limit alone',async()=>{
    const {makePace}=await import('../js/space/pace.mjs');
    // Runs for some seconds at the frame time that the screen needs for the picture it is asked for.
    const run=(pace,seconds,cost)=>{const steps=[];for(let clock=0,n=0;clock<seconds*1000;n++){const ms=cost(pace,n,clock);clock+=ms;if(pace.frame(ms))steps.push([+(clock/1000).toFixed(1),+pace.ratio.toFixed(2),pace.glow])}return steps};
    const quick=()=>16.7,crawl=()=>120;
    // Another program holds the GPU for ten seconds: everything goes, and all of it returns within a quarter of a minute.
    const laptop=makePace({top:1.25});
    run(laptop,10,crawl);
    assert.deepEqual([laptop.ratio,laptop.glow],[.5,false]);
    const back=run(laptop,15,quick);
    assert.deepEqual([laptop.ratio,laptop.glow],[1.25,true],JSON.stringify(back));
    assert.deepEqual(back.map(step=>step[1]),[.5,.6,.72,.86,1.04,1.25]);
    assert.equal(back[0][2],true,'the glow returns first');
    // A screen that can draw one megapixel in time and no more: it is tried again ever more seldom.
    const limit=makePace({top:1.5}),steps=run(limit,140,pace=>pace.ratio>1?33:16.7);
    assert.ok(limit.ratio>.85&&limit.ratio<=1,'it rests just below its limit: '+limit.ratio);
    assert.ok(steps.length<20,'and is seldom disturbed: '+steps.length);
    const pauses=steps.filter(step=>step[1]>1).map(step=>step[0]);
    assert.ok(pauses.at(-1)-pauses.at(-2)>1.8*(pauses.at(-2)-pauses.at(-3)),'each try waits twice as long: '+pauses);
    for(let i=1;i<steps.length;i++)if(steps[i-1][1]>1&&i>3){assert.equal(steps[i][1],+limit.ratio.toFixed(2),'a step it cannot keep is taken back whole');assert.ok(steps[i][0]-steps[i-1][0]<.7,'and at once')}
    // A minute shared with another program: the first step that holds afterwards ends the long waits.
    const shared=makePace({top:1.25}),after=run(shared,120,(pace,n,clock)=>clock<60000&&pace.ratio>.6?33:16.7).filter(step=>step[0]>60);
    assert.deepEqual([shared.ratio,shared.glow],[1.25,true],JSON.stringify(after));
    assert.ok(after.at(-1)[0]-after[0][0]<20,'back in one go: '+JSON.stringify(after));
    // Nor is a machine with other work kept at half the pixels for frames that come late whatever is drawn.
    const busy=makePace({top:1.25});run(busy,10,crawl);run(busy,20,(pace,n)=>n%3?17:33);
    assert.deepEqual([busy.ratio,busy.glow],[1.25,true]);
    // A long frame now and then changes nothing.
    assert.deepEqual(run(makePace({top:1.25}),30,(pace,n)=>n%6?17:n%18?50:116),[]);
    // The homepage has no glow to give or to take back: only pixels.
    const plain=makePace({top:1,glow:null});
    assert.ok(run(plain,10,crawl).every(step=>step[2]===null)&&plain.ratio===.5);
    assert.ok(run(plain,15,quick).every(step=>step[2]===null)&&plain.ratio===1);
});

test('Orbit says so when the microphone is blocked, missing or unsupported, and typing still works',async t=>{
    // The browser refuses the microphone.
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(voices);
    await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))});
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.click('#mic');
    await p.click('#allow-mic');
    await p.locator('#state').getByText('ERROR').waitFor();
    assert.equal(await p.innerText('#status'),'Microphone blocked · Allow it for this site, or type your question');
    assert.equal(await p.evaluate(()=>window.starts),0);
    assert.equal(await p.evaluate(()=>document.body.dataset.talk),'off');
    assert.equal(await p.locator('#mic').getAttribute('aria-label'),'Start voice input');
    await p.locator('#ask').fill('skills');
    await p.locator('#ask').press('Enter');
    assert.equal(await p.innerText('#content h2'),'Skills');
    await p.close();
    // Recognition itself reports each failure in its own words.
    for(const [error,message] of [['not-allowed','Microphone blocked · Allow it for this site, or type your question'],['audio-capture','No microphone found · Type your question'],['network','Speech recognition is offline · Type your question']]){
        const q=await visit(t);
        await q.addInitScript(voices);
        await q.addInitScript(error=>{window.SpeechRecognition.prototype.start=function(){window.starts++;this.onstart();this.onerror({error});this.onend()}},error);
        await q.goto(origin+'/demos/orbit/');
        await q.click('#mic');
        await q.click('#allow-mic');
        await q.locator('#state').getByText('ERROR').waitFor();
        assert.equal(await q.innerText('#status'),message);
        assert.equal(await q.evaluate(()=>document.body.dataset.talk),'off');
        await q.close();
    }
    // A browser without speech recognition shows no microphone, and the question bar is all there is to it.
    const r=await visit(t);
    await r.addInitScript(()=>{delete window.SpeechRecognition;delete window.webkitSpeechRecognition});
    await r.goto(origin+'/demos/orbit/');
    assert.ok(await r.locator('#mic').isHidden());
    await r.locator('#ask').fill('who is Walid');
    await r.locator('#ask').press('Enter');
    assert.equal(await r.innerText('#content h2'),'About Walid');
});

test('Orbit answers a two-part question in turn, opens the CV when asked, and shows a recruiter how to reach Walid',async t=>{
    const p=await visit(t);
    await p.addInitScript(voices);
    await p.addInitScript(()=>{window.opened=[];window.open=(url,target)=>{window.opened.push([url,target])}});
    await p.goto(origin+'/demos/orbit/');
    const ask=question=>p.evaluate(question=>{const bar=document.getElementById('ask');bar.value=question;document.querySelector('form').requestSubmit()},question);
    const heading=()=>p.evaluate(()=>document.getElementById('panel').hidden?null:document.querySelector('#content h2').textContent);
    // Two subjects: one answer after the other.
    await ask('Show me his education and experience');
    await p.waitForFunction(()=>window.played.at(-1)==='education.mp3');
    assert.equal(await heading(),'Education');
    await p.evaluate(()=>window.finish());
    await p.waitForFunction(()=>window.played.at(-1)==='experience.mp3');
    assert.equal(await heading(),'Experience');
    await p.evaluate(()=>window.finish());
    assert.deepEqual(await p.evaluate(()=>window.played),['education.mp3','experience.mp3']);
    // A question in the middle of the two is answered instead, and the second is not played after it.
    await ask('Show me his education and experience');
    await p.waitForFunction(()=>window.played.at(-1)==='education.mp3'&&window.played.length===3);
    await ask('What technical challenges has he solved?');
    await p.waitForFunction(()=>window.played.at(-1)==='challenges-solved.mp3');
    assert.equal(await heading(),'Challenges solved');
    await p.evaluate(()=>window.finish());
    await p.waitForTimeout(500);
    assert.equal(await p.evaluate(()=>window.played.at(-1)),'challenges-solved.mp3');
    // Two projects side by side: what their stacks share is worked out and shown.
    await ask('Compare DevBrain and Sentinel');
    await p.waitForFunction(()=>window.played.at(-1)==='devbrain-ai.mp3');
    assert.equal(await p.textContent('#asked'),'“Compare DevBrain and Sentinel” · Both use PostgreSQL');
    await p.evaluate(()=>window.finish());
    await p.waitForFunction(()=>window.played.at(-1)==='sentinel-ai.mp3');
    await p.evaluate(()=>window.finish());
    // "Open his CV", typed, opens the file beside its card.
    await p.locator('#ask').fill('Open his CV');
    await p.locator('#ask').press('Enter');
    assert.equal(await heading(),'CV');
    assert.deepEqual(await p.evaluate(()=>window.opened),[['/Walid-Chyboub-fr.pdf','_blank']]);
    // There is no mode for recruiters: one who says so is shown how to reach Walid, and Orbit stays as it is.
    await ask('I am a recruiter');
    await p.waitForFunction(()=>window.played.at(-1)==='contact.mp3');
    assert.equal(await heading(),'Contact');
    assert.equal(await p.evaluate(()=>document.body.dataset.guest),undefined);
    await p.evaluate(()=>window.finish());
    await p.keyboard.press('Escape');
    assert.equal(await p.innerText('#status'),'Ask me anything about Walid');
    await p.close();
    // The old link opens Orbit as any other does.
    const q=await visit(t);
    await q.addInitScript(voices);
    await q.goto(origin+'/demos/orbit/?recruiter');
    assert.equal(await q.evaluate(()=>document.body.dataset.guest),undefined);
    assert.equal(await q.locator('#open-recruiter,[data-recruiter]').count(),0);
});

test('Orbit forms what is typed before it is sent, and asks its own example when sent empty',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    const shape=key=>p.waitForFunction(key=>window.__orbitGL.stage.mind.shape===key,key,{timeout:5000});
    // At rest there is only the core: no menu, no topics, no windows.
    assert.equal(await p.locator('nav button:visible, .quick, #marks>*').count(),0);
    // Typing anywhere goes to the question bar, and the core follows the words.
    await p.keyboard.type('does he know lar');
    assert.equal(await p.inputValue('#ask'),'does he know lar');
    assert.equal(await p.evaluate(()=>window.__orbitGL.stage.mind.shape),'web');
    await p.keyboard.type('avel');
    await shape('picture:laravel|');
    assert.ok(await p.locator('#panel').isHidden());
    await p.fill('#ask','');
    await shape('web');
    await askOrbit(p,'does he know laravel');
    assert.equal(await p.innerText('#content h2'),'Laravel');
    await shape('picture:laravel|');
    assert.deepEqual(await p.locator('#marks>*').allTextContents(),['LifeOS','AutoSphere','Food Relay']);
    // The bar now suggests what follows from the answer. Sent empty, it asks that.
    const example=await p.getAttribute('#ask','placeholder');
    assert.equal(example,'Skills');
    await p.click('#send');
    assert.equal(await p.innerText('#content h2'),'Skills');
    assert.equal(await p.innerText('#asked'),'“Skills”');
    // A technology around the core can be chosen, and then a project it built.
    await p.locator('#marks button',{hasText:'Python'}).evaluate(b=>b.click());
    assert.equal(await p.innerText('#content h2'),'Python');
    await p.locator('#marks button',{hasText:'Security Lab'}).evaluate(b=>b.click());
    assert.equal(await p.innerText('#content h2'),'Security Lab');
    await askOrbit(p,'How is it built?');
    assert.match(await p.textContent('#content p'),/Flask/);
    // Small talk needs no card: a line under the core says it.
    await askOrbit(p,'thanks');
    assert.ok(await p.locator('#panel').isHidden());
    assert.equal(await p.textContent('#status'),'My pleasure. Anything else?');
});

test('Orbit brings out each piece of an answer when its name is spoken',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    await p.addInitScript(()=>{
        // A recording that plays only as far as the test lets it.
        HTMLMediaElement.prototype.play=function(){window.track=this;Object.defineProperty(this,'currentTime',{configurable:true,get:()=>window.second||0});this.onplaying?.();return Promise.resolve()};
    });
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:30000});
    const {moments}=await import('../demos/orbit/words.mjs'),{topics}=await import('../demos/orbit/knowledge.mjs');
    await askOrbit(p,'What are his skills?');
    const shown=()=>p.locator('#marks>.in').allTextContents(),until=async second=>{await p.evaluate(second=>{window.second=second},second);await p.waitForTimeout(1900)};
    const at=moments(topics.find(topic=>topic.title==='Skills'));
    await until(at[0]+.05);
    assert.deepEqual(await shown(),['React']);
    await until(at[4]+.05);
    assert.deepEqual(await shown(),['React','Next.js','TypeScript','Flutter','Laravel']);
    // The core draws the one that was named last, not one that is still to come.
    assert.equal(await p.evaluate(()=>window.__orbitGL.stage.mind.shape),'picture:laravel|');
    // The words come with them, and the whole text can be read all along.
    assert.match(await p.textContent('#content p'),/scikit-learn\.$/);
    assert.ok(await p.locator('#content p .veil').count()>5);
    await until(60);
    assert.equal((await shown()).length,at.length);
    assert.equal(await p.locator('#content p .veil').count(),0);
});

test('Orbit accepts recap requests and cancels the tour on a new question', async t=>{
    const p=await visit(t,{},'/demos/orbit/');
    await p.locator('#ask').waitFor();
    await p.fill('#ask','Give me a recap');
    await p.press('#ask','Enter');
    assert.match(await p.innerText('#cards article'),/Portfolio briefing/i);
    assert.ok(await p.locator('#panel').isHidden());
    await askOrbit(p,'How can I contact him?');
    assert.equal(await p.innerText('#content h2'),'Contact');
    assert.equal(await p.locator('#cards article').count(),0);
    await p.click('#close');
    assert.equal(await p.locator('#in, #out, #reset').count(),0);
    await callTopics(p);
    await p.click('nav button:first-child');
    assert.equal(await p.innerText('#content h2'),'Projects');
    assert.equal(await p.locator('#sky .pin').count(),0);
});

test('Orbit remembers mute across visits, including questions and the briefing',async t=>{
    const p=await visit(t);
    const clips=[];
    p.on('request',req=>{if(req.url().endsWith('.mp3'))clips.push(req.url())});
    const f=p.frameLocator('#assistant iframe');
    // Its topics are made by the script that also reads and answers the button.
    const ready=()=>f.locator('nav button').first().waitFor({state:'attached'});
    await p.click('#open-orbit');
    await ready();
    assert.equal(await f.locator('#sound').getAttribute('aria-pressed'),'true');
    await f.locator('#sound').click();
    await f.locator('#exit').click();
    await p.locator('#assistant').waitFor({state:'hidden'});
    await p.reload();
    clips.length=0;
    await p.click('#open-orbit');
    await ready();
    assert.equal(await f.locator('#sound').getAttribute('aria-pressed'),'false');
    // In silence the briefing is written out, and nothing is played.
    await f.locator('#view').click();
    await f.locator('#status').getByText(/fifteen projects and two internships/).waitFor();
    assert.equal(await f.locator('#sound').textContent(),'Voice off');
    await f.locator('#ask').fill('Tell me about education');
    await f.locator('#ask').press('Enter');
    assert.match(await f.locator('#content').innerText(),/ENSIAS/);
    await p.waitForTimeout(350);
    assert.deepEqual(clips,[]);
    await f.locator('#sound').click();
    await f.locator('#state').getByText('SPEAKING').waitFor();
    assert.match(clips.at(-1),/education.mp3$/);
    await f.locator('#exit').click();
    await p.locator('#assistant').waitFor({state:'hidden'});
    assert.equal(await p.locator('#assistant iframe').count(),0);
    assert.equal(await p.evaluate(()=>localStorage.getItem('orbit:muted')),'false');
});

test('Orbit handles blocked greeting and failed speech without losing the text answer',async t=>{
    const p=await visit(t);
    await p.addInitScript(()=>{
        Object.defineProperty(window,'speechSynthesis',{value:null});
        HTMLMediaElement.prototype.play=()=>Promise.reject(new Error('Playback disabled'));
    });
    await p.click('#open-orbit');
    const f=p.frameLocator('#assistant iframe');
    await f.locator('#status').getByText(/Voice on/).waitFor();
    await f.locator('#ask').fill('projects');
    await f.locator('#ask').press('Enter');
    await f.locator('#state').getByText('ERROR').waitFor();
    assert.equal(await f.locator('#content h2').innerText(),'Projects');
    await f.locator('#close').click();
    assert.equal(await f.locator('#state').textContent(),'STANDBY');
});

test('Star Map defers the sky modules, restores focus and reuses one set of planets',async t=>{
    const p=await visit(t);
    const downloads=()=>p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/\/(planets|singularity)\.js$/.test(r.name)).length);
    assert.equal(await downloads(),0);
    for(let i=0;i<3;i++){
        await p.click('.hero [data-map]');
        await p.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
        assert.equal(await p.locator('.world').count(),15);
        await p.click('.map-close');
        await p.locator('#atlas').waitFor({state:'hidden'});
        assert.ok(await p.evaluate(()=>document.activeElement.matches('.hero [data-map]')));
    }
    assert.equal(await downloads(),2);
});

test('Orbit and Star Map use the portfolio data for project and internship totals',async t=>{
    const {projects,internships,briefing,topics}=await import('../demos/orbit/knowledge.mjs');
    const p=await visit(t);
    const slugs=await p.locator('.directory .report').evaluateAll(nodes=>nodes.map(n=>n.dataset.gallery));
    assert.deepEqual(slugs.sort(),projects.map(item=>item.links[0][1].split('/')[2]).sort());
    for(const selector of ['.map-count','#map-total']){
        assert.equal(await p.locator(selector).textContent(),String(slugs.length));
    }
    await p.click('#open-orbit');
    const f=p.frameLocator('#assistant iframe');
    await f.locator('#intern-count:not(:empty)').waitFor();
    const totals=[slugs.length,internships.length].map(n=>String(n).padStart(2,'0'));
    assert.deepEqual(await f.locator('#project-count,#intern-count').allTextContents(),totals);
    assert.deepEqual(briefing[0].metrics.map(row=>row[0]),totals);
    for(const item of internships)assert.ok(topics[2].answer.includes(item.company));
});

test('Orbit spaces its five tags apart during rotation, and folds them away for an answer',async t=>{
    for(const [width,height] of [[1024,650],[1366,768]]){
        const p=await visit(t,{viewport:{width,height}},'/demos/orbit/');
        await p.click('#sound');
        await callTopics(p);
        const tags=p.locator('nav button');
        const start=await p.evaluate(()=>{
            // Start on an uncovered point of the canvas, then use pointer capture.
            for(let x=50;x<580;x+=35)for(let y=155;y<365;y+=35){
                if(document.elementFromPoint(x,y).matches('canvas'))return {x,y};
            }
        });
        assert.ok(start);
        await p.mouse.move(start.x,start.y);
        await p.mouse.down();
        const poses=new Set();
        for(let i=0;i<=16;i++){
            await p.mouse.move(60+i*55,220+Math.sin(i*.5)*132);
            const rects=await tags.evaluateAll(buttons=>buttons.map(b=>b.getBoundingClientRect().toJSON()));
            assert.equal(rects.length,5);
            poses.add(JSON.stringify(rects));
            for(const [j,a] of rects.entries()){
                assert.ok(a.x>=0 && a.y>=80 && a.right<=width && a.bottom<=height-180,JSON.stringify(a));
                for(const b of rects.slice(j+1)){
                    assert.ok(a.right+6<=b.left || b.right+6<=a.left || a.bottom+6<=b.top || b.bottom+6<=a.top,
                        'Overlapping topics at step '+i+': '+JSON.stringify([a,b]));
                }
            }
        }
        await p.mouse.up();
        assert.ok(poses.size>=12,'the test must turn the scene');
        await askOrbit(p,'Tell me about education');
        await p.locator('#panel').waitFor();
        assert.equal(await p.locator('nav button:visible').count(),0);
        assert.ok(await p.locator('nav').evaluate(nav=>nav.inert));
    }
});

test('Orbit asks for microphone consent inside AI Mode before starting recognition',async t=>{
    const p=await visit(t,{viewport:{width:390,height:844}});
    await p.addInitScript(()=>{
        window.starts=0;
        window.SpeechRecognition=class {
            start(){window.starts++;this.onstart()}
            abort(){this.onend()}
        };
        window.confirm=()=>{throw new Error('Unexpected browser confirmation')};
    });
    await p.click('#open-orbit');
    const f=p.frameLocator('#assistant iframe');
    const mic=f.locator('#mic'),card=f.getByRole('dialog',{name:'Use voice input?'});
    await mic.click();
    await card.waitFor();
    assert.equal(await mic.evaluate(()=>window.starts),0);
    await p.keyboard.press('Escape');
    await card.waitFor({state:'hidden'});
    assert.ok(await mic.isVisible());
    await mic.click();
    await f.locator('#cancel-mic').click();
    assert.equal(await mic.evaluate(()=>window.starts),0);
    assert.ok(await f.locator('#ask').evaluate(input=>input===document.activeElement));
    await mic.click();
    await f.locator('#allow-mic').click();
    assert.equal(await mic.evaluate(()=>window.starts),1);
    assert.equal(await f.locator('#state').textContent(),'LISTENING');
    await mic.click();
    assert.equal(await f.locator('#state').textContent(),'STANDBY');
});

// Compare the actual full-page PNG, including the iframe canvas. A tile limit
// catches local changes (e.g. a missing control) that a global limit can miss.
async function compareOrbitScreen(p,name){
    const folder=path.join(__dirname,'screenshots');
    const file=path.join(folder,name+'.png');
    const actual=await p.screenshot({animations:'disabled',caret:'hide'});
    if(process.env.UPDATE_ORBIT_SNAPSHOTS==='1'){
        fs.mkdirSync(folder,{recursive:true});
        fs.writeFileSync(file,actual);
        return;
    }
    const diff=await p.evaluate(async images=>{
        const [a,b]=await Promise.all(images.map(async data=>{
            const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
            const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
            const canvas=document.createElement('canvas');
            canvas.width=img.width;canvas.height=img.height;
            const ctx=canvas.getContext('2d');
            ctx.drawImage(img,0,0);
            return ctx.getImageData(0,0,img.width,img.height);
        }));
        if(a.width!==b.width||a.height!==b.height)return {sizeChanged:true};
        const cols=Math.ceil(a.width/80);
        const tiles=new Uint32Array(cols*Math.ceil(a.height/80));
        let changed=0;
        for(let i=0;i<a.data.length;i+=4){
            if(Math.abs(a.data[i]-b.data[i])<=45 && Math.abs(a.data[i+1]-b.data[i+1])<=45 &&
                Math.abs(a.data[i+2]-b.data[i+2])<=45)continue;
            const x=i/4%a.width,y=Math.floor(i/4/a.width);
            tiles[Math.floor(y/80)*cols+Math.floor(x/80)]++;
            changed++;
        }
        return {fraction:changed/(a.width*a.height),mostChangedTile:Math.max(...tiles)};
    },[fs.readFileSync(file,'base64'),actual.toString('base64')]);
    if(diff.fraction<=.008 && diff.mostChangedTile<=800)return;
    const out=path.join(__dirname,'../test-results',name+'-actual.png');
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,actual);
    assert.fail(name+' screenshot changed '+JSON.stringify(diff)+' (inspect '+out+')');
}

// Canvas 2D is what a browser without hardware WebGL2 shows, and WebGL2 what
// the others show; each renderer has its own reviewed baseline.
for(const [size,width,height] of [['desktop',1366,768],['phone',390,844]])for(const renderer of ['2d','webgl']){
    test('Orbit screenshot on '+size+' in '+(renderer==='2d'?'Canvas 2D':'WebGL2'),async t=>{
        const p=await visit(t,{viewport:{width,height},hasTouch:size==='phone'});
        // Exercise the real shader path on CI even with a software WebGL2 adapter.
        if(renderer==='webgl')await p.addInitScript(()=>{
            if(location.pathname.startsWith('/demos/orbit/'))history.replaceState(null,'','?renderer=webgl');
        });
        if(renderer==='2d')await p.addInitScript(()=>{
            if(!location.pathname.startsWith('/demos/orbit/'))return;
            const original=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:original.call(this,type,...rest)};
        });
        await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
        await p.click('#open-orbit');
        await p.locator('#assistant iframe.ready').waitFor();
        const f=p.frameLocator('#assistant iframe');
        await f.locator('#sky[data-ready]').waitFor({timeout:30000});
        const drawn=await f.locator('#sky').getAttribute('data-renderer');
        assert.equal(drawn,renderer);
        await f.locator('#ask').waitFor();
        await f.locator('body').evaluate(async()=>{
            await document.fonts.ready;
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        });
        assert.equal(await f.locator('nav button:visible').count(),0);
        assert.equal(await f.locator('#sound').textContent(),'Voice off');
        const name='orbit-'+size+(renderer==='webgl'?'-webgl':'');
        await compareOrbitScreen(p,name);
        await callTopics(f);
        assert.equal(await f.locator('nav button:visible').count(),5);
        // Its words come a phrase at a time and the last one stays. The example in the bar goes on changing, so it is held for the picture.
        await f.locator('#status').getByText(/Pick one, or just ask\.$/).waitFor({timeout:30000});
        await f.locator('#ask').evaluate(bar=>{bar.placeholder='What has he built?';Object.defineProperty(bar,'placeholder',{set(){}})});
        await compareOrbitScreen(p,name+'-topics');
    });
}

test('Orbit keeps the controls and topics on screen in phone landscape',async t=>{
    const p=await visit(t,{viewport:{width:844,height:390}},'/demos/orbit/');
    await p.locator('#ask').waitFor();
    await p.click('#sound');
    for(const [width,height] of [[844,390],[940,390],[568,320]]){
        await p.setViewportSize({width,height});
        const fits=async selector=>{
            for(const el of await p.locator(selector).all()){
                const r=await el.boundingBox();
                assert.ok(r && r.x>=0 && r.y>=0 && r.x+r.width<=width && r.y+r.height<=height,JSON.stringify([width,height,r]));
            }
        };
        await callTopics(p);
        await fits('nav.docked button, #exit, #ask');
        await p.locator('nav.docked button').last().click();
        await p.locator('#panel').waitFor();
        assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),height);
        await fits('#exit, #ask, #panel');
        await p.click('#close');
    }
});

test('Orbit boot runs six timed phases in order, waits for the scene, skips and shortens on repeat',async()=>{
    const {makeBoot,PHASES,END}=await import('../demos/orbit/boot.mjs');
    assert.deepEqual(PHASES,[['darkness',0,300],['attraction',300,900],['ignition',900,1500],
        ['expansion',1500,2200],['interface',2200,2800],['consciousness',2800,3500]]);
    // A simulated clock: frames of 16 ms unless a test says otherwise.
    function run(options={}){
        let now=0;
        const boot=makeBoot({...options,clock:()=>now});
        const seen=[];
        boot.on(name=>seen.push({name,elapsed:boot.elapsed,now}));
        return {boot,seen,get now(){return now},
            frames(n,ms=16){for(let i=0;i<n;i++){now+=ms;boot.step(ms)}},
            until(name,ms=16){for(let i=0;i<2000&&!seen.some(s=>s.name===name);i++){now+=ms;boot.step(ms)}}};
    }
    const order=['attraction','ignition','expansion','interface','consciousness','awake'];
    // The timeline holds in darkness until the scene can render.
    const first=run();
    first.frames(40);
    assert.equal(first.boot.phase,'darkness');
    assert.equal(first.boot.values.space,0);
    assert.equal(first.boot.hud,false);
    first.boot.ready();
    const start=first.now;
    first.until('awake');
    assert.deepEqual(first.seen.map(s=>s.name).filter(n=>n!=='hud'),order);
    for(const [name,from] of PHASES.slice(1)){
        const at=first.seen.find(s=>s.name===name).elapsed;
        assert.ok(at>=from&&at<from+17,name+' began at '+at);
    }
    // The HUD settles in with the interface phase, and the whole entrance takes 3.5 s.
    assert.equal(first.seen.findIndex(s=>s.name==='hud'),first.seen.findIndex(s=>s.name==='interface')-1);
    const total=first.seen.at(-1).now-start;
    assert.ok(total>=END&&total<END+40,'first visit took '+total);
    const {flash:over,...formed}=first.boot.values;
    assert.deepEqual([...new Set(Object.values(formed)),over],[1,0]);
    // The ignition flash peaks inside the ignition phase and is gone by its end.
    const flash=run();
    flash.boot.ready();
    let peak=0,peakAt=0;
    for(let i=0;i<120;i++){flash.frames(1);if(flash.boot.values.flash>peak){peak=flash.boot.values.flash;peakAt=flash.boot.elapsed}}
    assert.ok(peak>.5&&peakAt>900&&peakAt<1100,JSON.stringify([peak,peakAt]));
    flash.until('expansion');
    assert.equal(flash.boot.values.flash,0);
    // A repeat visit, or a slow start, plays the entrance in under half the time.
    for(const options of [{repeat:true},{}]){
        const brisk=run(options);
        if(!options.repeat)brisk.frames(100);
        brisk.boot.ready();
        const from=brisk.now;
        brisk.until('awake');
        const took=brisk.now-from;
        assert.ok(took>1500&&took<1700,JSON.stringify(options)+' took '+took);
        assert.equal(brisk.boot.brisk,true);
    }
    // A key or a tap plays the rest quickly, announcing every phase once.
    const skipped=run();
    skipped.boot.ready();
    skipped.until('attraction');
    skipped.boot.skip();
    const at=skipped.now;
    skipped.until('awake');
    assert.ok(skipped.now-at<500,'skip took '+(skipped.now-at));
    assert.deepEqual(skipped.seen.map(s=>s.name).filter(n=>n!=='hud'),order);
    // A frame of two seconds advances the timeline by at most 100 ms.
    const hitch=run();
    hitch.boot.ready();
    hitch.frames(1,2000);
    assert.ok(hitch.boot.elapsed<=100,'elapsed '+hitch.boot.elapsed);
    // The HUD appears three seconds after opening even if the scene never renders.
    const stuck=run();
    stuck.frames(186);
    assert.equal(stuck.boot.hud,false);
    stuck.frames(2);
    assert.equal(stuck.boot.hud,true);
    assert.equal(stuck.boot.phase,'darkness');
    // Finishing jumps to the end and still announces each phase once.
    const done=run();
    done.boot.finish();
    assert.deepEqual(done.seen.map(s=>s.name),['hud',...order]);
    done.boot.finish();done.frames(10);
    assert.equal(done.seen.length,7);
    // A held entrance stays at one moment and keeps the HUD hidden.
    const held=run({hold:1200});
    held.boot.ready();
    held.frames(400);
    assert.equal(held.boot.phase,'ignition');
    assert.equal(held.boot.elapsed,1200);
    assert.equal(held.boot.hud,false);
});

test('Orbit enters through its phases, shows the HUD at the interface and remembers the session',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    // Record every change of phase and HUD inside Orbit, with what is on screen.
    await p.addInitScript(()=>{
        if(!location.pathname.startsWith('/demos/orbit/'))return;
        window.phases=[];
        new MutationObserver(()=>{
            const body=document.body;
            if(!body?.dataset.phase)return;
            const look=selector=>+getComputedStyle(document.querySelector(selector)).opacity;
            window.phases.push({phase:body.dataset.phase,hud:!('booting' in body.dataset),at:performance.now(),
                state:document.getElementById('state').textContent,header:look('header'),tags:look('#sky nav')});
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-phase','data-booting']});
    });
    const enter=async()=>{
        await p.goto(origin+'/demos/orbit/');
        await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:12000});
        return p.evaluate(()=>window.phases);
    };
    const first=await enter();
    const names=first.map(r=>r.phase).filter((name,i,all)=>name!==all[i-1]);
    assert.deepEqual(names,['darkness','attraction','ignition','expansion','interface','consciousness','awake']);
    // The HUD and the topic tags are hidden at first and the beacon says so.
    assert.deepEqual([first[0].hud,first[0].header,first[0].tags,first[0].state],[false,0,0,'INITIALIZING']);
    // The HUD is revealed with the interface phase, before consciousness.
    const reveal=first.find(r=>r.hud);
    assert.ok(['expansion','interface'].includes(reveal.phase),reveal.phase);
    assert.equal(first.find(r=>r.phase==='interface').state,'INITIALIZING');
    assert.equal(await p.locator('#state').textContent(),'STANDBY');
    await p.waitForFunction(()=>+getComputedStyle(document.querySelector('header')).opacity===1);
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('orbit:awake')),'1');
    const firstTook=first.at(-1).at-first[0].at;
    assert.ok(firstTook>=3000,'first entrance took '+firstTook);
    // The same session enters again at a brisker pace.
    const again=await enter();
    const againTook=again.at(-1).at-again[0].at;
    assert.ok(againTook<firstTook*.7,'repeat took '+againTook+' after '+firstTook);
    // A key plays the rest of the entrance quickly.
    await p.evaluate(()=>sessionStorage.clear());
    await p.goto(origin+'/demos/orbit/');
    await p.waitForFunction(()=>['attraction','ignition'].includes(document.body.dataset.phase));
    const pressed=await p.evaluate(()=>performance.now());
    await p.keyboard.press('Shift');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    const rest=await p.evaluate(()=>window.phases.at(-1).at)-pressed;
    assert.ok(rest<1500,'skipping took '+rest);
});

test('Orbit greets for the time of day only once its network is conscious, and stays quiet when muted',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(()=>{
        if(!location.pathname.startsWith('/demos/orbit/'))return;
        new MutationObserver(()=>{
            if(document.body?.dataset.phase==='consciousness')parent.postMessage('conscious:'+(performance.timeOrigin+performance.now()),'*');
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-phase']});
    });
    const clips=[];
    p.on('request',request=>{if(request.url().endsWith('.mp3'))clips.push([request.url(),Date.now()])});
    await p.evaluate(()=>{window.conscious=0;addEventListener('message',e=>{if(String(e.data).startsWith('conscious:'))window.conscious=+e.data.slice(10)})});
    await p.click('#open-orbit');
    await p.waitForFunction(()=>window.conscious>0,null,{timeout:12000});
    await p.waitForTimeout(600);
    const conscious=await p.evaluate(()=>window.conscious);
    assert.equal(clips.length,1,JSON.stringify(clips));
    assert.match(clips[0][0],/good-(morning|afternoon|evening)\.mp3$/);
    assert.ok(clips[0][1]>=conscious-50,'the greeting started '+(conscious-clips[0][1])+' ms before consciousness');
    // Muted, Orbit enters without a word.
    const f=p.frameLocator('#assistant iframe');
    await f.locator('#sound').click();
    await f.locator('#exit').click();
    await p.locator('#assistant').waitFor({state:'hidden'});
    clips.length=0;
    await p.evaluate(()=>{window.conscious=0});
    await p.click('#open-orbit');
    await p.waitForFunction(()=>window.conscious>0,null,{timeout:12000});
    await p.waitForTimeout(600);
    assert.deepEqual(clips,[]);
});

test('Orbit with reduced motion starts awake with its HUD in place',async t=>{
    const p=await visit(t,{},'/demos/orbit/');
    assert.deepEqual(await p.evaluate(()=>[document.body.dataset.phase,'booting' in document.body.dataset,
        +getComputedStyle(document.querySelector('header')).opacity,+getComputedStyle(document.querySelector('#sky nav')).opacity]),['awake',false,1,1]);
    assert.equal(await p.locator('#state').textContent(),'STANDBY');
});

test('Orbit focuses a topic for 700 to 1200 ms and returns to the visitor\'s pose when it closes',async t=>{
    // Paused (reduced motion), the scene jumps: closing restores the exact pose.
    const still=await visit(t,{},'/demos/orbit/');
    const tags=still.locator('nav button');
    const rects=()=>tags.evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)]}));
    await callTopics(still);
    const before=await rects();
    await still.mouse.move(300,300);await still.mouse.down();await still.mouse.move(380,320);await still.mouse.up();
    const turned=await rects();
    assert.notDeepEqual(turned,before);
    await tags.nth(4).click();
    await still.click('#close');
    await callTopics(still);
    assert.deepEqual(await rects(),turned);
    // In motion, Orbit is focusing for as long as the camera glides.
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:12000});
    for(const i of [4,1]){
        await callTopics(p);
        await p.evaluate(()=>{
            window.focusLog=[];
            new MutationObserver(()=>window.focusLog.push([document.body.dataset.orbit,performance.now()]))
                .observe(document.body,{attributes:true,attributeFilter:['data-orbit']});
        });
        await p.locator('nav button').nth(i).click();
        await p.waitForFunction(()=>window.focusLog.some(([state])=>state==='idle'),null,{timeout:4000});
        const log=await p.evaluate(()=>window.focusLog);
        const from=log.find(([state])=>state==='focusing'),to=log.find(([state])=>state==='idle');
        assert.ok(from&&to,JSON.stringify(log));
        const took=to[1]-from[1];
        assert.ok(took>=650&&took<=1300,'focusing lasted '+took+' ms');
        await p.click('#close');
    }
});

test('Orbit camera leans for parallax, glides by turn size and restores the pose it left',async()=>{
    const {makeCamera,DISTANCE,FOCUS_DISTANCE}=await import('../demos/orbit/camera.mjs');
    const cam=makeCamera();
    Object.assign(cam,{scale:100,cx:500,cy:400});
    const at=(x,y,z)=>{cam.prepare();const out=new Float32Array(4);cam.project(x,y,z,out);return [...out]};
    const points=[[0,0,-3],[0,0,0],[0,0,3]];
    const still=points.map(p=>at(...p));
    cam.ox=.1;cam.oy=-.05;
    const leaned=points.map(p=>at(...p));
    // Nearer points move further, all the same way; the core is where coreX says.
    const shift=leaned.map((p,i)=>p[0]-still[i][0]);
    assert.ok(shift[0]<shift[1]&&shift[1]<shift[2]&&shift[2]<0,JSON.stringify(shift));
    assert.ok(leaned[0][1]-still[0][1]>leaned[2][1]-still[2][1]);
    assert.ok(Math.abs(cam.coreX-leaned[1][0])<1e-6&&Math.abs(cam.coreY-leaned[1][1])<1e-6);
    cam.ox=cam.oy=0;
    // A small turn glides in 700 ms, a half turn in 1200 ms.
    const start={yaw:cam.yaw,pitch:cam.pitch};
    // face() turns the direction to yaw atan2(x,z)-PI+side and keeps this pitch.
    const toward=(turn)=>{const a=cam.yaw+turn+Math.PI+.62;return [Math.sin(a),-cam.pitch/.42,Math.cos(a),-.62]};
    const small=cam.face(...toward(.05));
    assert.ok(small>=700&&small<720,'small turn '+small);
    cam.restore();cam.snap();
    const half=cam.face(...toward(Math.PI-.001));
    assert.ok(half>1190&&half<=1200,'half turn '+half);
    // The glide eases in and out, dollies closer and holds the topic.
    const turns=[];
    for(let t=0;t<half;t+=1000/60){const before=cam.yaw;cam.step(1/60);turns.push(Math.abs(cam.yaw-before))}
    assert.ok(turns[1]<turns[Math.floor(turns.length/2)]&&turns.at(-2)<turns[Math.floor(turns.length/2)]);
    assert.equal(cam.distance,FOCUS_DISTANCE);
    for(let i=0;i<120;i++)cam.step(1/60);
    // Closing glides back to the pose before the focus and drifts on from there.
    const back=cam.restore();
    assert.ok(back>=700&&back<=1200);
    for(let t=0;t<=back;t+=1000/60)cam.step(1/60);
    assert.ok(Math.abs(cam.yaw-start.yaw)<1e-9&&Math.abs(cam.pitch-start.pitch)<1e-9,JSON.stringify([cam.yaw,start.yaw]));
    assert.equal(cam.distance,DISTANCE);
    assert.equal(cam.aim,null);
    // A drag in between hands control to the visitor: nothing to restore.
    cam.face(1,0,0,-.62);
    cam.step(.2);
    cam.drag(30,0,.016);
    assert.equal(cam.restore(),0);
});

test('Orbit tap rings widen, hold, then fade, and the 2D renderer never downloads WebGL code',async t=>{
    const {tapRadius,tapFade,TAP_LIFE,MAX_TAPS}=await import('../demos/orbit/touch.mjs');
    assert.equal(MAX_TAPS,3);
    let last=-1;
    for(let age=0;age<=TAP_LIFE;age+=.05){
        const r=tapRadius(age);
        assert.ok(r>last,'the ring keeps widening');
        last=r;
    }
    assert.ok(tapRadius(TAP_LIFE)>300&&tapRadius(TAP_LIFE)<360);
    assert.equal(tapFade(0),1);
    assert.equal(tapFade(TAP_LIFE*.3),1);
    assert.ok(tapFade(TAP_LIFE*.65)>.3&&tapFade(TAP_LIFE*.65)<.7);
    assert.equal(tapFade(TAP_LIFE),0);
    const p=await visit(t,{reducedMotion:'no-preference'},'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:12000});
    // A tap on empty space opens nothing.
    const spot=await p.evaluate(()=>{
        for(let x=40;x<400;x+=30)for(let y=150;y<500;y+=30)if(document.elementFromPoint(x,y)?.matches('canvas'))return {x,y};
    });
    await p.mouse.click(spot.x,spot.y);
    assert.ok(await p.locator('#panel').isHidden());
    assert.equal(await p.locator('#sky').getAttribute('data-renderer'),'2d');
    const scripts=await p.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(path=>path.endsWith('.js')||path.endsWith('.mjs')));
    assert.deepEqual(scripts.filter(path=>path.includes('/three/')||path.includes('/orbit/gl/')),[]);
});

test('Orbit winds its threads into a figure of its own for each topic, and its core of lines returns to its heart',async t=>{
    const p=await visit(t,{},'/demos/orbit/?renderer=2d');
    const report=await p.evaluate(async()=>{
        const {BUILDERS,SECOND,LISTEN,still,wind}=await import('/demos/orbit/gl/figures.mjs');
        const {weave}=await import('/demos/orbit/gl/threads.mjs');
        const {R}=await import('/demos/orbit/gl/pulse.mjs');
        const {readPictures}=await import('/demos/orbit/pictures.mjs');
        await readPictures();
        const THREADS=220,STEPS=48,row=STEPS+2,near=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
        const read=(strokes,options)=>{
            const rows=wind(strokes,THREADS,STEPS,options),line=j=>Array.from({length:STEPS+1},(_,i)=>[...rows.subarray((j*row+i)*4,(j*row+i)*4+3)]);
            return {rows,threads:Array.from({length:THREADS},(_,j)=>line(j))};
        };
        const figures=[...BUILDERS.map(build=>build()),SECOND()].map(strokes=>{
            const {rows,threads}=read(strokes),shape=still(strokes),drawn=read(shape);
            // The first three fifths of the threads, which a lower tier draws, still pass everywhere along the figure.
            const part=new Set(drawn.threads.slice(0,THREADS*.6).flat().map(p=>p.map(v=>Math.round(v*8)).join())),steps=shape.flatMap(({points})=>points.map(p=>p.map(v=>Math.round(v*8))));
            const beside=([x,y,z])=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)if(part.has([x+a,y+b,z+c].join()))return true};
            return {finite:rows.every(Number.isFinite),
                // No thread jumps: its longest step is about as long as the others.
                even:Math.max(...threads.map(p=>{const d=p.slice(1).map((q,i)=>near(q,p[i]));return Math.max(...d)/(d.reduce((a,b)=>a+b)/d.length)})),
                moving:threads.filter((_,j)=>rows[(j*row+STEPS+1)*4]>0).length/THREADS,covered:steps.filter(beside).length/steps.length,
                widest:Math.max(...shape.flatMap(({points})=>points.map(p=>Math.hypot(...p)))),cells:[...new Set(drawn.threads.flat().map(p=>p.map(v=>Math.round(v*10)).join()))]};
        });
        const alike=[];
        figures.forEach(({cells:a},i)=>figures.slice(i+1).forEach(({cells:b})=>{const shared=a.filter(cell=>b.includes(cell)).length;alike.push(shared/(a.length+b.length-shared))}));
        const iris=read(LISTEN(THREADS),{most:Infinity}),plan={counts:{core:60,loose:8,far:5},seg:48},threads=weave(plan),again=weave(plan);
        return {alike,figures:figures.map(({cells,...figure})=>figure),
            // The iris: an angle, and a place between its opening (0) and its rim (1).
            iris:iris.threads.flat().every(([angle,place])=>angle>=0&&angle<=6.2832&&place>=0&&place<=1),
            same:JSON.stringify(threads.map(t=>[...t.points]))===JSON.stringify(again.map(t=>[...t.points])),
            finite:threads.every(t=>t.points.every(Number.isFinite)&&t.length>0),
            // Every step of a thread is as long as the others: it never jumps.
            even:Math.max(...threads.map(({points:p,length})=>{let most=0;for(let i=3;i<p.length;i+=3)most=Math.max(most,Math.hypot(p[i]-p[i-3],p[i+1]-p[i-2],p[i+2]-p[i-1]));return most/(length/48)})),
            // How far from the heart a line starts, ends and reaches, in radii.
            lines:threads.filter(t=>t.kind!=='far').map(({points:p,kind})=>{
                const far=i=>Math.hypot(p[i],p[i+1],p[i+2])/R;
                let most=0;for(let i=0;i<p.length;i+=3)most=Math.max(most,far(i));
                return {kind,starts:far(0),ends:far(p.length-3),most};
            })};
    });
    // One for each topic, and a second one for the second internship.
    assert.equal(report.figures.length,6);
    for(const figure of report.figures){
        assert.ok(figure.finite&&figure.moving>.3,'part of every figure goes on moving by itself: '+figure.moving);
        assert.ok(figure.even<2.2,'its threads are continuous: '+figure.even);
        assert.ok(figure.covered>.93,'any part of its threads draws all of it: '+figure.covered);
        assert.ok(figure.widest>1.2&&figure.widest<1.95,'a figure reaches '+figure.widest);
    }
    for(const share of report.alike)assert.ok(share<.35,'two figures look alike: '+share);
    assert.ok(report.iris);
    assert.ok(report.same&&report.finite,'the core is the same on every visit');
    assert.ok(report.even<1.6,'threads are continuous: '+report.even);
    for(const line of report.lines){
        // The lines rise from the heart, stay inside the core and return. Some leave at the poles.
        if(line.kind==='core')assert.ok(line.starts<.75&&line.ends<.75&&line.most<=1.02,JSON.stringify(line));
        else assert.ok(line.starts<.05&&line.ends>1.1,JSON.stringify(line));
    }
});

test('Orbit takes the form of a topic, carries its real content and becomes the web again on close',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:30000});
    const {topics,projects}=await import('../demos/orbit/knowledge.mjs');
    const settled=form=>p.waitForFunction(form=>{
        const {stage}=window.__orbitGL,u=stage.scene.getObjectByName('threads.lines').material.uniforms;
        return stage.mind.form===form&&u.morph.value===1;
    },form,{timeout:20000});
    await settled(-1);
    for(const i of [1,2,4,0]){
        await callTopics(p);
        await p.locator('nav button').nth(i).click();
        await settled(i);
        // Projects come on windows, and everything else on labels.
        const names=i?topics[i].labels.map(mark=>mark.label):projects.map(project=>project.title);
        await p.waitForFunction(n=>document.querySelectorAll('#marks>*').length===n,names.length,{timeout:5000});
        assert.deepEqual(await p.locator('#marks>*').allTextContents(),names);
    }
    // Projects: a window for each, and choosing one opens that project.
    await p.waitForFunction(n=>{
        const {stage}=window.__orbitGL;let shown=0;
        for(let i=0;i<n;i++)if(stage.scene.getObjectByName('window.'+i)?.visible)shown++;
        return shown===n;
    },projects.length,{timeout:20000});
    await p.locator('#marks button',{hasText:'LifeOS'}).evaluate(b=>b.click());
    assert.equal(await p.innerText('#content h2'),'LifeOS');
    // A question about AI opens Projects, where the AI work is.
    await p.fill('#ask','Show me his AI projects');
    await p.press('#ask','Enter');
    assert.equal(await p.innerText('#content h2'),'AI projects');
    assert.equal(await p.locator('nav button[aria-pressed=true]').textContent(),'Projects');
    // Changing one's mind half way never cuts a change short: it finishes, then the next begins.
    const jumps=await p.evaluate(async()=>{
        const {stage}=window.__orbitGL,u=stage.scene.getObjectByName('threads.lines').material.uniforms,tags=document.querySelectorAll('nav button');
        let last=u.morph.value,cut=0;
        const render=stage.render.bind(stage);
        stage.render=view=>{render(view);const m=u.morph.value;if(m<last&&last<1)cut++;last=m};
        for(const i of [2,3,1,4,3]){tags[i].click();await new Promise(done=>setTimeout(done,260))}
        stage.render=render;
        return cut;
    });
    assert.equal(jumps,0);
    await settled(3);
    await p.click('#close');
    await settled(-1);
    assert.equal(await p.locator('#marks>*').count(),0);
    // With reduced motion the core holds the form at once.
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    await askOrbit(p,'Where did he study?');
    await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(()=>{
        const {stage}=window.__orbitGL,u=stage.scene.getObjectByName('threads.lines').material.uniforms;
        return [stage.mind.form,stage.mind.shape,u.morph.value];
    }),[3,'form:3',1]);
});

test('AI Mode keeps its quality through single long frames, gives it up on a slow screen and takes it back with room to spare',async()=>{
    const {makeGovernor}=await import('../demos/orbit/quality.mjs');
    const run=(governor,seconds,frame)=>{const changes=[];let n=0;for(let clock=0;clock<seconds*1000;n++){const ms=frame(n);clock+=ms;const next=governor.frame(ms);if(next)changes.push([next,Math.round(clock/100)/10])}return changes};
    // Sixty frames a second with a long one every sixth, as measured on an integrated GPU with other programs open.
    assert.deepEqual(run(makeGovernor('medium'),19,n=>n%6?16.7:n%18?50:116).map(([tier])=>tier),['high'],'it even finds the room for the next tier');
    assert.deepEqual(run(makeGovernor('high'),19,n=>n%6?16.7:n%18?50:116),[]);
    // Forty frames a second: one step down after about three seconds, then the next.
    const down=run(makeGovernor('high'),8,()=>25);
    assert.deepEqual(down.map(([tier])=>tier),['medium','low']);
    assert.ok(down[0][1]>2&&down[0][1]<4,'the first step comes after '+down[0][1]+' s');
    // A screen that is too slow at every tier is paced evenly at thirty.
    const last=makeGovernor('low');run(last,5,()=>30);
    assert.equal(last.cap30,true);
});

test('Orbit\'s voice leaves the heart of the core in shells and its outer threads trail a turn, and both rest with reduced motion',async t=>{
    const p=await visit(t,{},'/demos/orbit/');
    const r=await p.evaluate(async()=>{
        const {makePulse,ECHO,SPAN}=await import('/demos/orbit/gl/pulse.mjs');
        // The pulse alone, driven by hand: a word that lasts a tenth of a second, then a turn.
        const drive=calm=>{
            const uTime={value:0},pulse=makePulse({},{shared:{uTime,uRatio:{value:1}},regions:Array.from({length:5},()=>({lit:0}))}),u=pulse.uniforms;
            const fx={energy:0,bands:[0,0,0],measured:false,mood:{listening:0,thinking:0,error:0},ripples:[],spectrum:null,signal:null,alarm:-1};
            const cam={scale:1,zoom:1,distance:900,yaw:0,pitch:0,cx:400,cy:300};
            const view={fx,cam,dt:1/60,t:0,W:800,H:600,gather:1,grow:1,reach:1,fade:1,focus:0,selected:-1,hovered:-1,pointer:[0,0,0],calm,paused:false};
            const run=seconds=>{for(let n=Math.round(seconds*60);n>0;n--){view.t+=view.dt;uTime.value=view.t;pulse.update(view)}};
            // Where in the row the loudness stands: 0 at the heart, 1 at the rim.
            const front=()=>{const row=[...u.echo.value],sum=row.reduce((a,b)=>a+b,0);return sum?row.reduce((a,b,i)=>a+b*i,0)/sum/ECHO:null};
            run(.5);fx.energy=1;run(.1);fx.energy=0;
            const early=front();run(SPAN*.5);const later=front();run(SPAN);const gone=front();
            const still=u.lag.value;let swing=0,back=0;
            for(let n=0;n<14;n++){cam.yaw+=.03;run(1/60);swing=Math.max(swing,Math.abs(u.lag.value))}
            const side=Math.sign(u.lag.value);
            for(let n=0;n<150;n++){run(1/60);back=Math.max(back,-side*u.lag.value)}
            return{early,later,gone,still,swing,back,end:Math.abs(u.lag.value)};
        };
        return{moving:drive(false),calm:drive(true)};
    });
    assert.ok(r.moving.early<.15&&r.moving.later>r.moving.early+.35,'a word travels outward: '+JSON.stringify(r.moving));
    assert.equal(r.moving.gone,null,'and leaves nothing behind');
    assert.equal(r.moving.still,0);
    assert.ok(r.moving.swing>.05&&r.moving.back>.005&&r.moving.back<r.moving.swing,'the shells follow late and swing past a little: '+JSON.stringify(r.moving));
    assert.ok(r.moving.end<.01,'then they come to rest: '+r.moving.end);
    assert.equal(r.calm.swing,0,'with reduced motion nothing trails');
});

test('The windows of the projects stand round the core without covering one another, on a desktop and on a phone',async t=>{
    for(const viewport of [{width:1280,height:720},{width:390,height:780}]){
        const p=await visit(t,{viewport,deviceScaleFactor:.3});
        await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
        await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
        await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
        for(const [question,count] of [['What has he built?',15],['Show me projects built with Laravel',3]]){
            await askOrbit(p,question);
            await p.waitForFunction(count=>{const {stage}=window.__orbitGL;let n=0;stage.scene.traverse(o=>{if(o.visible&&/^window\./.test(o.name))n++});return n===count},count,{timeout:10000});
            await p.waitForTimeout(200);
            const r=await p.evaluate(()=>{
                const {stage}=window.__orbitGL,V=stage.camera.position.constructor,boxes=[];
                stage.scene.updateMatrixWorld();
                stage.scene.traverse(o=>{
                    if(!o.visible||!/^window\./.test(o.name))return;
                    // The glass itself: the plane reaches a little past it for the glow.
                    const at=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>new V(x*.53,y*.53*534/768,0).applyMatrix4(o.matrixWorld).project(stage.camera)).map(v=>[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]);
                    boxes.push([Math.min(...at.map(a=>a[0])),Math.min(...at.map(a=>a[1])),Math.max(...at.map(a=>a[0])),Math.max(...at.map(a=>a[1]))]);
                });
                let cover=0;const area=b=>(b[2]-b[0])*(b[3]-b[1]);
                boxes.forEach((a,i)=>boxes.slice(i+1).forEach(b=>{const x=Math.min(a[2],b[2])-Math.max(a[0],b[0]),y=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(x>0&&y>0)cover=Math.max(cover,x*y/Math.min(area(a),area(b)))}));
                return{cover,outside:boxes.filter(b=>b[0]<0||b[1]<0||b[2]>innerWidth||b[3]>innerHeight).length};
            });
            assert.ok(r.cover<.04&&r.outside===0,question+' at '+viewport.width+': '+JSON.stringify(r));
        }
        await p.close();
    }
});

test('In the briefing the windows of a project stand clear of its figures, the core and the words',async t=>{
    const {default:cues}=await import('../demos/orbit/cues.mjs');
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    p.setDefaultTimeout(40000);
    await p.addInitScript(()=>sessionStorage.setItem('orbit:awake','1'));
    await p.addInitScript(heldVoice);
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&document.body.dataset.phase==='awake');
    await p.click('#view');
    await p.waitForFunction(()=>window.saying('briefing-1'));
    await p.evaluate(()=>window.track.onended());
    await p.waitForFunction(()=>window.saying('briefing-2'));
    await p.evaluate(s=>{window.second=s},cues['briefing-2'].figures[2]+.5);
    for(const [width,height] of [[1536,695],[1366,768],[1280,720],[1180,820],[1024,768]]){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(2200);
        const r=await p.evaluate(()=>{
            const {stage}=window.__orbitGL,V=stage.camera.position.constructor,windows=[];
            stage.scene.updateMatrixWorld();
            stage.scene.traverse(o=>{
                if(!o.visible||!/^window\./.test(o.name))return;
                const at=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>new V(x*.53,y*.53*534/768,0).applyMatrix4(o.matrixWorld).project(stage.camera)).map(v=>[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]);
                windows.push([Math.min(...at.map(a=>a[0])),Math.min(...at.map(a=>a[1])),Math.max(...at.map(a=>a[0])),Math.max(...at.map(a=>a[1]))].map(Math.round));
            });
            return{windows,figures:Math.round(document.getElementById('cards').getBoundingClientRect().right),words:Math.round(document.getElementById('status').getBoundingClientRect().top)};
        });
        assert.equal(r.windows.length,2);
        for(const [left,top,right,bottom] of r.windows)assert.ok(left>=r.figures&&right<=width&&top>=60&&bottom<=r.words&&right-left>=width*.08,width+'×'+height+': '+JSON.stringify(r));
    }
});

test('Orbit\'s spoken line steps aside for a card, and the question bar types no examples over the map',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    p.setDefaultTimeout(40000);
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=2d&mapRenderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await p.locator('#ask').fill('What has he built?');await p.locator('#ask').press('Enter');
    await p.locator('#panel').waitFor();
    // The card says it all; the line under the core would only repeat the state.
    await p.waitForFunction(()=>getComputedStyle(document.getElementById('status')).opacity==='0');
    await p.click('#close');
    await p.waitForFunction(()=>getComputedStyle(document.getElementById('status')).opacity==='1');
    await p.click('#journey');
    await p.locator('#atlas[open]').waitFor();
    await p.waitForFunction(()=>document.getElementById('ask').placeholder==='Next planet');
    const seen=await p.evaluate(async()=>{const seen=new Set();for(let n=0;n<16;n++){seen.add(document.getElementById('ask').placeholder);await new Promise(done=>setTimeout(done,100))}return[...seen]});
    assert.deepEqual(seen,['Next planet']);
});

test('Orbit pictures each technology, project and spoken figure from the site’s own icons',async t=>{
    const {signs,technologies,others,person,talk,topics,briefing}=await import('../demos/orbit/knowledge.mjs');
    const sheets=['images/tech.svg','demos/orbit/pictures.svg'].map(file=>fs.readFileSync(path.join(root,file),'utf8')).join('');
    const icons=[...topics[1].labels,...signs,...[...technologies,...others].map(item=>item.sign),...[...person,...talk].map(item=>item.picture).filter(picture=>picture?.icon)];
    assert.ok(icons.length>45);
    for(const {icon,label} of icons)assert.ok(sheets.includes(`<symbol id="${icon}"`),label||icon);
    const p=await visit(t,{deviceScaleFactor:.3});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    const shape=()=>p.evaluate(()=>window.__orbitGL.stage.mind.shape);
    await askOrbit(p,'What are his skills?');
    assert.equal(await shape(),'picture:react|');
    await askOrbit(p,'Tell me about LifeOS');
    await p.waitForFunction(()=>window.__orbitGL.stage.mind.shape==='picture:lifeos|');
    await p.click('#close');
    await p.waitForFunction(()=>window.__orbitGL.stage.mind.shape==='web');
    // Every figure of the briefing can be drawn, comma, point and percent sign included.
    const drawn=await p.evaluate(async figures=>{
        const {contours}=await import('/demos/orbit/pictures.mjs');
        return figures.map(text=>{const lines=contours({text});return {text,lines:lines.length,points:lines.flat().length,inside:lines.flat().every(([x,y])=>Math.abs(x)<=1.02&&Math.abs(y)<=1.02)}});
    },briefing.flatMap(step=>step.metrics.map(([figure])=>figure)));
    for(const {text,lines,points,inside} of drawn)assert.ok(lines>=text.length&&points>300&&inside,JSON.stringify({text,lines,points,inside}));
});

test('Orbit keeps a spoken conversation going until the microphone is turned off',async t=>{
    const p=await visit(t);
    await p.addInitScript(()=>{
        window.starts=0;
        window.SpeechRecognition=class {
            start(){window.starts++;window.input=this;this.onstart()}
            abort(){this.onend?.()}
        };
        try{localStorage.setItem('orbit:muted','true')}catch{}
    });
    await p.goto(origin+'/demos/orbit/');
    await p.click('#mic');
    await p.click('#allow-mic');
    await p.waitForFunction(()=>window.starts===1);
    const say=words=>p.evaluate(words=>{const result=[{transcript:words}];result.isFinal=true;window.input.onresult({resultIndex:0,results:[result]})},words);
    await say('what technologies does he use');
    assert.equal(await p.innerText('#content h2'),'Skills');
    // It listens again, with the answer still open.
    await p.waitForFunction(()=>window.starts===2,null,{timeout:4000});
    assert.equal(await p.innerText('#content h2'),'Skills');
    await say('how can I contact him');
    assert.equal(await p.innerText('#content h2'),'Contact');
    assert.equal(await p.locator('#mic').getAttribute('aria-label'),'Stop listening');
    await p.click('#mic');
    await p.waitForTimeout(700);
    assert.ok(await p.evaluate(()=>window.starts)<=3);
    const starts=await p.evaluate(()=>window.starts);
    await p.waitForTimeout(700);
    assert.equal(await p.evaluate(()=>window.starts),starts,'the microphone stays off');
    assert.equal(await p.locator('#mic').getAttribute('aria-label'),'Start voice input');
});

test('AI Mode builds its programs once, before its first frame',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    await p.addInitScript(()=>{
        const api=WebGL2RenderingContext.prototype,link=api.linkProgram;
        window.built=[];
        api.linkProgram=function(program){window.built.push(document.getElementById('sky').hasAttribute('data-ready'));return link.call(this,program)};
    });
    await p.goto(origin+'/demos/orbit/?renderer=webgl');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:30000});
    const built=await p.evaluate(()=>window.built);
    assert.ok(built.length>10,built.length+' programs');
    assert.equal(built.filter(Boolean).length,0,'programs built again while the scene was on show');
});

test('Orbit picks WebGL2 only in hardware and falls back to Canvas 2D when WebGL is missing or lost',async t=>{
    const problems=[];
    // A software renderer (Chromium's SwiftShader) gets Canvas 2D, without
    // downloading any WebGL code.
    const software=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try{
        const page=await software.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'});
        page.on('console',message=>{if(message.type()==='error')problems.push(message.text())});
        page.on('pageerror',error=>problems.push(error.message));
        await serve(page);
        await page.goto(origin+'/demos/orbit/');
        await page.locator('#sky[data-ready]').waitFor({timeout:30000});
        assert.equal(await page.locator('#sky').getAttribute('data-renderer'),'2d');
        assert.equal(await page.locator('#sky canvas').count(),1);
        const scripts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname));
        assert.deepEqual(scripts.filter(path=>path.includes('/three/')||path.includes('/orbit/gl/')),[]);
        // Insisted on, WebGL2 runs there too, compiles cleanly and starts at the low tier.
        await page.goto(origin+'/demos/orbit/?renderer=webgl');
        await page.locator('#sky[data-ready]').waitFor({timeout:60000});
        assert.deepEqual(await page.locator('#sky').evaluate(e=>[e.dataset.renderer,e.dataset.quality]),['webgl','low']);
    }finally{await software.close()}
    const p=await visit(t,{},'/demos/orbit/');
    p.on('console',message=>{if(message.type()==='error')problems.push(message.text())});
    const sky=p.locator('#sky');
    // This browser draws WebGL2 on its GPU where it has one.
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    const gpu=await p.evaluate(()=>{
        const gl=document.createElement('canvas').getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info');
        return gl?String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)):'none';
    });
    assert.equal(await sky.getAttribute('data-renderer'),/swiftshader|llvmpipe|none/i.test(gpu)?'2d':'webgl',gpu);
    await p.goto(origin+'/demos/orbit/?renderer=webgl');
    await p.waitForFunction(()=>'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    assert.equal(await sky.getAttribute('data-renderer'),'webgl');
    assert.ok(['low','medium','high'].includes(await sky.getAttribute('data-quality')));
    await askOrbit(p,'Where did he work?');
    assert.equal(await p.innerText('#content h2'),'Experience');
    // A lost context hands the scene to Canvas 2D without losing the answer.
    await p.evaluate(()=>document.querySelector('#sky canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForFunction(()=>document.getElementById('sky').dataset.renderer==='2d');
    assert.equal(await p.locator('#sky canvas').count(),1);
    assert.equal(await p.innerText('#content h2'),'Experience');
    await p.click('#close');
    await callTopics(p);
    await p.locator('nav button').nth(4).click();
    assert.equal(await p.innerText('#content h2'),'Contact');
    // Without WebGL2 at all, Orbit starts in 2D.
    await p.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:original.call(this,type,...rest)};
    });
    await p.goto(origin+'/demos/orbit/?renderer=webgl');
    await sky.locator('nav button').first().waitFor({state:'attached'});
    assert.equal(await sky.getAttribute('data-renderer'),'2d');
    assert.deepEqual(problems,[]);
});

test('Orbit with reduced motion plays calmly when asked and follows a change of the setting at once',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3},'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    await p.evaluate(()=>{
        const {stage}=window.__orbitGL,render=stage.render.bind(stage);
        stage.render=view=>{window.seen={calm:view.calm,paused:view.paused,t:view.t};return render(view)};
    });
    const look=()=>p.evaluate(()=>{
        const {stage}=window.__orbitGL,{x,y}=stage.camera.position;
        return {...window.seen,lean:Math.abs(x)+Math.abs(y),rings:stage.scene.getObjectByName('ripples').visible,
            form:stage.mind.form,morph:stage.scene.getObjectByName('threads.lines').material.uniforms.morph.value};
    });
    // Empty space, where a tap opens nothing.
    const spot=await p.evaluate(()=>{
        for(let x=40;x<400;x+=30)for(let y=150;y<500;y+=30)if(document.elementFromPoint(x,y)?.matches('canvas'))return {x,y};
    });
    assert.equal(await p.locator('#motion').textContent(),'▷');
    // Played anyway, the scene moves, but without parallax or tap rings, and changes form at once.
    await p.click('#motion');
    await p.mouse.move(spot.x,spot.y);
    await p.waitForTimeout(700);
    let now=await look();
    assert.deepEqual([now.calm,now.paused,now.t>.3,now.lean],[true,false,true,0]);
    await p.mouse.click(spot.x,spot.y);
    await p.waitForTimeout(120);
    assert.equal((await look()).rings,false);
    assert.ok(await p.locator('#panel').isHidden());
    await askOrbit(p,'Where did he work?');
    await p.waitForTimeout(500);
    now=await look();
    assert.deepEqual([now.form,now.morph],[2,1]);
    await p.click('#close');
    // Turning reduced motion off brings them back at once.
    // (Media query changes arrive with the next rendering update.)
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.waitForFunction(()=>window.seen.calm===false,null,{timeout:1000});
    assert.equal(await p.locator('#motion').textContent(),'II');
    await p.mouse.move(spot.x+5,spot.y);
    await p.waitForTimeout(700);
    now=await look();
    assert.deepEqual([now.calm,now.paused],[false,false]);
    assert.ok(now.lean>.02,'the camera leans '+now.lean);
    await p.mouse.click(spot.x,spot.y);
    await p.waitForTimeout(120);
    assert.equal((await look()).rings,true);
    // Turning it on again pauses the scene.
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(()=>document.getElementById('motion').textContent==='▷',null,{timeout:1000});
    assert.deepEqual([(await look()).paused,(await look()).calm],[true,true]);
});

test('Orbit turns, tilts and zooms from the keyboard, but not while the visitor types',async t=>{
    const p=await visit(t,{},'/demos/orbit/');
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    const scene=p.locator('#sky canvas');
    assert.equal(await scene.getAttribute('role'),'application');
    assert.match(await scene.getAttribute('aria-label'),/arrow keys/i);
    const rects=()=>p.locator('nav button').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)]}));
    await callTopics(p);
    const before=await rects();
    // Keys typed into the question stay there.
    await p.locator('#ask').focus();
    for(const key of ['ArrowRight','ArrowUp','0','+'])await p.keyboard.press(key);
    assert.equal(await p.locator('#ask').inputValue(),'0+');
    assert.deepEqual(await rects(),before);
    await p.locator('#ask').fill('');
    // Paused, every key shows its result at once.
    await scene.focus();
    await p.keyboard.press('ArrowRight');
    assert.notDeepEqual(await rects(),before);
    await p.keyboard.press('ArrowLeft');
    assert.deepEqual(await rects(),before);
    await p.keyboard.press('ArrowUp');
    const tilted=await rects();
    assert.notDeepEqual(tilted,before);
    // Zooming in moves the tags away from the nucleus.
    const spread=list=>list.reduce((sum,[x,y])=>sum+Math.hypot(x-600,y-376),0);
    await p.keyboard.press('+');
    assert.ok(spread(await rects())>spread(tilted)+30,'zooming in spreads the tags');
    // 0 levels the scene at full size again.
    await p.keyboard.press('0');
    assert.deepEqual(await rects(),before);
    assert.equal(await p.evaluate(()=>scrollY),0);
});

test('AI Mode opens and closes ten times without keeping GPU contexts, frames or memory',async t=>{
    const p=await visit(t,{viewport:{width:1366,height:768}});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    const warnings=[];
    p.on('console',message=>{if(message.type()!=='log'&&/webgl|context/i.test(message.text()))warnings.push(message.text())});
    const cdp=await p.context().newCDPSession(p);
    const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize};
    let start=0;
    for(let i=0;i<10;i++){
        await p.click('#open-orbit');
        await p.locator('#assistant iframe.ready').waitFor();
        const f=p.frameLocator('#assistant iframe');
        await f.locator('#sky[data-ready]').waitFor({timeout:30000});
        // Hold the scene's WebGL context, if it has one, to look at it after closing.
        const webgl=await p.evaluate(()=>{
            const canvas=document.querySelector('#assistant iframe').contentDocument.querySelector('#sky canvas');
            window.held=canvas.getContext('webgl2');
            return !!window.held;
        });
        await f.locator('#exit').click();
        await p.locator('#assistant').waitFor({state:'hidden'});
        assert.equal(await p.locator('#assistant iframe').count(),0);
        if(webgl)assert.equal(await p.evaluate(()=>window.held.isContextLost()),true,'cycle '+(i+1)+' left its GPU context alive');
        await p.evaluate(()=>{window.held=null});
        if(i===0)start=await heap();
    }
    const grown=(await heap())-start;
    assert.ok(grown<4e6,'the heap grew by '+(grown/1e6).toFixed(1)+' MB over nine more visits');
    assert.deepEqual(warnings,[]);
});

test('Orbit lets its GPU go when the page is left, even when kept for the back button, and restarts if restored',async t=>{
    const p=await visit(t,{},'/demos/orbit/?renderer=webgl');
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    // Kept in the back-forward cache, a page stays attached: Orbit releases the context itself.
    assert.equal(await p.evaluate(()=>{
        const gl=document.querySelector('#sky canvas').getContext('webgl2');
        dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
        return gl.isContextLost();
    }),true);
    // Restored from that cache, it starts again from scratch.
    await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await p.waitForFunction(()=>performance.getEntriesByType('navigation')[0]?.type==='reload',null,{timeout:10000});
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    assert.equal(await p.evaluate(()=>document.querySelector('#sky canvas').getContext('webgl2').isContextLost()),false);
});

test('Orbit draws nothing while its page is hidden and carries on when it is shown',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:30000});
    await p.evaluate(()=>{
        const {stage}=window.__orbitGL,render=stage.render.bind(stage);
        window.renderedFrames=0;stage.render=view=>{window.renderedFrames++;return render(view)};
    });
    const counted=async ms=>{const from=await p.evaluate(()=>window.renderedFrames);await p.waitForTimeout(ms);return (await p.evaluate(()=>window.renderedFrames))-from};
    assert.ok(await counted(400)>5);
    const show=hidden=>p.evaluate(hidden=>{
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
        Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});
        document.dispatchEvent(new Event('visibilitychange'));
    },hidden);
    await show(true);
    await p.waitForTimeout(50);
    assert.equal(await counted(600),0);
    await show(false);
    assert.ok(await counted(400)>5);
});

test('Orbit tags carry facts about their topics, never figures from the animation',async t=>{
    const {captions,projects,internships,topics}=await import('../demos/orbit/knowledge.mjs');
    assert.equal(captions.length,topics.length);
    assert.equal(captions[0],projects.length+' projects');
    assert.ok(captions[2].startsWith(internships.length+' internships'));
    for(const text of captions)assert.doesNotMatch(text,/%|neuron|firing|cpu|load|confidence|accuracy/i);
    const p=await visit(t,{},'/demos/orbit/');
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    const shown=()=>p.locator('nav button').evaluateAll(buttons=>buttons.map(b=>getComputedStyle(b,'::after').content));
    assert.deepEqual(await shown(),captions.map(text=>JSON.stringify(text)));
});

test('Orbit wears one blue, gold for what has just arrived, and coral only for an error',async()=>{
    const {tones,ice}=await import('../demos/orbit/palette.mjs');
    assert.deepEqual(tones,Array(5).fill(ice));
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),hue=([r,g,b])=>{
        const most=Math.max(r,g,b),least=Math.min(r,g,b),d=most-least;
        return d?{turn:((most===r?(g-b)/d+6:most===g?(b-r)/d+2:(r-g)/d+4)%6)*60,strength:d/255}:{turn:0,strength:0};
    };
    // Text in the topics' colour is easy to read on the dark panels.
    const light=hex=>rgb(hex).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
    assert.ok((light(ice)+.05)/(light('#070c16')+.05)>7);
    const folder=path.join(__dirname,'../demos/orbit'),files=fs.readdirSync(folder,{recursive:true}).filter(file=>/\.(mjs|css)$/.test(file));
    assert.ok(files.length>30);
    const gold=new Set();
    for(const file of files)for(const [hex] of fs.readFileSync(path.join(folder,file),'utf8').matchAll(/#[0-9a-f]{6}/gi)){
        const {turn,strength}=hue(rgb(hex)),warm=turn>=33&&turn<=42;
        if(warm&&strength>=.16)gold.add(hex.toLowerCase());
        assert.ok(strength<.16||turn>=195&&turn<=245||warm||hex.toLowerCase()==='#ff9988',file+' uses '+hex);
    }
    assert.ok(gold.size<=3,'one gold is enough: '+[...gold]);
});

test('Orbit shows a seed of light where the core will ignite while WebGL compiles',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    // Hold the scene's code back, as a slow network or a cold GPU would.
    await p.route('**/orbit/gl/scene.mjs',async route=>{await new Promise(done=>setTimeout(done,1500));await route.fallback()});
    await p.goto(origin+'/demos/orbit/?renderer=webgl');
    await p.waitForTimeout(500);
    const seed=()=>p.evaluate(()=>{
        const s=getComputedStyle(document.getElementById('sky'),'::before');
        return {opacity:+s.opacity,x:parseFloat(s.left),y:parseFloat(s.top),pulse:s.animationName};
    });
    const waiting=await seed();
    assert.equal(await p.locator('#sky').getAttribute('data-ready'),null);
    assert.ok(waiting.opacity>.3,'the seed shows while the scene compiles');
    assert.equal(waiting.pulse,'seed');
    // It sits where the nucleus will appear (centred, 47% down on desktops).
    assert.ok(Math.abs(waiting.x-600)<2&&Math.abs(waiting.y-800*.47)<2,JSON.stringify(waiting));
    await p.locator('#sky[data-ready]').waitFor({timeout:30000});
    await p.waitForFunction(()=>+getComputedStyle(document.getElementById('sky'),'::before').opacity===0,null,{timeout:2000});
    // Canvas 2D draws at once and never needs it.
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.locator('#sky[data-ready]').waitFor();
    assert.equal((await seed()).opacity,0);
});

test('Star Map filters real projects, inspects a planet and returns from the horizon',async t=>{
    const p=await visit(t);
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
    await p.selectOption('#atlas .technology','Python');
    assert.deepEqual(await p.locator('.world:not(.dim)').allTextContents(),['NEXUS','ATHAR','DevBrain AI','Sentinel AI','GENESIS','Security Lab']);
    await p.click('#atlas .inspect');
    assert.equal(await p.getAttribute('#atlas','data-view'),'planet');
    await p.click('#atlas .forward');
    assert.equal(await p.innerText('.field-notes h3'),'ATHAR');
    assert.equal(await p.locator('.field-notes a').first().getAttribute('href'),'/projects/athar/');
    await p.keyboard.press('Escape');
    await p.click('.horizon');
    assert.equal(await p.getAttribute('#atlas','data-view'),'hole');
    assert.ok(await p.isHidden('.launch'));
    await p.click('#atlas .inspect');
    assert.equal(await p.innerText('.coordinates h3'),'ATHAR');
    assert.equal(await p.inputValue('#atlas .technology'),'Python');
    await p.click('.map-reset');
    assert.equal(await p.locator('.world.dim').count(),0);
});

test('Star Map still opens project galleries when the drawing module cannot load',async t=>{
    const p=await visit(t);
    await p.route('**/planets.js',r=>r.abort());
    await p.click('.hero [data-map]');
    await p.getByText('Browse projects with the arrows').waitFor();
    await p.click('#atlas .forward');
    assert.equal(await p.innerText('.coordinates h3'),'ATHAR');
    await p.click('#atlas .launch');
    await p.locator('#viewer[open]').waitFor();
});

// Software rendering is slow, so these scenes are small and drawn on request.
test('The 3D Star Map visits worlds, follows a technology and gives everything back on close',async t=>{
    const p=await visit(t,{viewport:{width:900,height:560},deviceScaleFactor:.3},'/?mapRenderer=webgl');
    p.setDefaultTimeout(40000);
    await p.click('.hero [data-map]');
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    await p.locator('#atlas.galaxy .deep [data-ui=stage] canvas').waitFor();
    assert.equal(await p.locator('#system').isVisible(),false);
    assert.equal(await ui('labels').locator('button').count(),15);
    // The click that opened the map left the pointer over a world, which lights it like a match.
    await p.mouse.move(2,2);
    await ui('tech').selectOption('Laravel');
    await p.waitForFunction(()=>document.querySelectorAll('.deep [data-ui=labels] .on').length===3);
    await p.keyboard.press('ArrowRight');
    await p.locator('.deep[data-mode=world]').waitFor();
    assert.equal(await ui('name').innerText(),'LifeOS');
    assert.equal(await ui('topic').innerText(),'Productivity');
    assert.equal(await p.locator('.deep [data-ui=bar] i').count(),15);
    assert.equal(await p.locator('.deep [data-ui=bar] .on').count(),1,'one mark lit for one world explored');
    assert.equal(await ui('study').getAttribute('href'),'/projects/lifeos/');
    assert.equal(await ui('seen').innerText(),'1 of 15 worlds explored');
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(()=>document.querySelector('.deep [data-ui=name]').textContent==='AutoSphere');
    await p.locator('.deep[data-mode=world]').waitFor();
    await ui('go').click();
    await p.locator('#viewer[open]').waitFor();
    assert.equal(await p.locator('#viewer-title').innerText(),'AutoSphere');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.locator('.deep[data-mode=map]').waitFor();
    await p.click('.map-close');
    // The dialog hides first; its close event then clears the scene.
    await p.locator('.map-head .map-close').waitFor({state:'attached'});
    assert.equal(await p.locator('.deep, #atlas.galaxy').count(),0);
    assert.equal(await p.locator('.map-head .map-close').count(),1);
    assert.ok(await p.evaluate(()=>document.activeElement.matches('.hero [data-map]')));
});

// The 3D map with its scene exposed, drawn only when a test asks for a frame.
async function starMap(t,options={}){
    const p=await visit(t,{viewport:{width:900,height:560},deviceScaleFactor:.3,...options},'/?mapRenderer=webgl&mapInspect');
    p.setDefaultTimeout(40000);
    // A shader that fails to compile is reported on the console, not thrown.
    const broken=[];
    p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/i.test(m.text()))broken.push(m.text())});
    t.after(()=>assert.deepEqual(broken,[]));
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>window.__starMap?.ready);
    await p.evaluate(()=>{
        window.realFrame=window.requestAnimationFrame;
        window.requestAnimationFrame=()=>0;
        // Steps of the scene, moved but not painted, and the most the camera moved and turned in one.
        // paint() draws one and waits for the GPU, so that every program in use has been compiled.
        window.paint=()=>{const s=window.__starMap;s.frame(0);s.renderer.getContext().finish()};
        window.advance=(seconds,dt=.05)=>{
            const s=window.__starMap,log={move:0,turn:0,low:1e9};
            for(let n=Math.round(seconds/dt);n>0;n--){
                const at=s.camera.position.clone(),facing=s.camera.quaternion.clone();
                s.frame(dt,false);
                log.move=Math.max(log.move,at.distanceTo(s.camera.position));
                log.turn=Math.max(log.turn,facing.angleTo(s.camera.quaternion));
                log.low=Math.min(log.low,s.camera.position.length());
            }
            return log;
        };
        window.key=(key,type='keydown')=>document.body.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
    });
    return p;
}

test('The 3D Star Map opens out of the dark, lights the hole, raises the worlds one by one and can be skipped',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    assert.ok(await p.locator('.deep.opening').count());
    assert.ok(await ui('skip').isVisible());
    assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.deep [data-ui=labels]')).pointerEvents),'none');
    // Dark first, then the hole, then the inner worlds before the outer ones.
    const early=await p.evaluate(()=>{advance(.6);const s=__starMap;return{hush:s.U.hush.value,rise:s.list.map(w=>w.rise)}});
    assert.equal(early.hush,0);
    assert.ok(early.rise.every(r=>r===0));
    const mid=await p.evaluate(()=>{advance(2.6);const s=__starMap;
        return{hush:s.U.hush.value,opening:s.opening,rise:s.list.map(w=>[w.L.orbit,w.rise]).sort((a,b)=>a[0]-b[0]).map(w=>w[1])}});
    assert.equal(mid.hush,1);
    assert.ok(mid.opening);
    assert.ok(mid.rise[0]>0&&mid.rise.at(-1)===0,'the nearest world rises first: '+mid.rise);
    assert.deepEqual(mid.rise,[...mid.rise].sort((a,b)=>b-a));
    // A key runs the rest at once, without a jump of the camera.
    const end=await p.evaluate(()=>{key('x');const log=advance(1);const s=__starMap;
        return{...log,opening:s.opening,rise:s.list.map(w=>w.rise),opened:sessionStorage.getItem('map:opened')}});
    assert.equal(end.opening,false);
    assert.ok(end.rise.every(r=>r===1));
    assert.ok(end.move<6,'the camera glides to its place: '+end.move);
    assert.equal(end.opened,'1');
    assert.equal(await p.locator('.deep.opening').count(),0);
    assert.ok(await ui('skip').isHidden());
    // Fly is pointed out until it has been used once.
    assert.match(await ui('coach').innerText(),/press P or Fly/);
    assert.ok(await p.locator('.deep.invite').count());
    await p.evaluate(()=>{key('p');advance(.1)});
    assert.equal(await p.evaluate(()=>__starMap.flyer.state.launching),true);
    assert.equal(await p.locator('.deep.invite').count(),0);
    assert.ok(await ui('coach').isHidden());
    assert.equal(await p.evaluate(()=>localStorage.getItem('map:flown')),'1');
    // A key cuts the launch short too.
    assert.equal(await p.evaluate(()=>{key('x');advance(.6);return __starMap.flyer.state.launching}),false);
    await p.evaluate(()=>paint());
});

test('The Star Map saves its view as a picture: the galaxy with its names, or the world on show in the middle',async t=>{
    const p=await starMap(t);
    await p.evaluate(()=>{advance(.5);paint()});
    const save=async()=>{
        const [file]=await Promise.all([p.waitForEvent('download'),p.click('.deep [data-ui=photo]')]);
        const picture='data:image/jpeg;base64,'+fs.readFileSync(await file.path(),'base64');
        return{name:file.suggestedFilename(),...await p.evaluate(async picture=>{
            const image=new Image();image.src=picture;await image.decode();
            const sheet=document.createElement('canvas'),pen=sheet.getContext('2d'),{width,height}=image;
            sheet.width=width;sheet.height=height;pen.drawImage(image,0,0);
            const light=(x,y,w,h)=>{const d=pen.getImageData(width*x,height*y,width*w,height*h).data;let sum=0;d.forEach((n,i)=>{if(i%4<3)sum+=n});return sum/d.length*4/3};
            const stage=document.querySelector('.deep [data-ui=stage] canvas');
            return{size:[width,height],stage:[stage.width,stage.height],middle:light(.35,.3,.3,.4),caption:light(.03,.86,.25,.1),corner:light(.45,.94,.1,.04)};
        },picture)};
    };
    const galaxy=await save();
    assert.equal(galaxy.name,'star-map.jpg');
    assert.deepEqual(galaxy.size,galaxy.stage);
    assert.ok(galaxy.middle>25,'the light of the disk is in it: '+galaxy.middle);
    assert.ok(galaxy.caption>galaxy.corner+8,'and the caption: '+[galaxy.caption,galaxy.corner]);
    assert.equal(await p.textContent('.deep [data-ui=hint]'),'Saved as star-map.jpg');
    await p.evaluate(()=>{const s=__starMap;s.visit(s.list.findIndex(w=>w.p.slug==='assas'));advance(4);paint()});
    assert.equal((await save()).name,'star-map-assas.jpg');
    // The world goes back beside its panel with the next frame.
    assert.ok(await p.evaluate(()=>{advance(.1);const {view}=__starMap.camera;return view.enabled&&view.offsetX>0}));
    // The button keeps the keyboard's focus, and can be pressed again.
    await p.locator('.deep [data-ui=photo]').focus();
    const [again]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
    assert.equal(again.suggestedFilename(),'star-map-assas.jpg');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.ui),'photo');
});

test('Star Map jump waits for a push, leaves the hatch and reaches a new project on capture',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const result=await p.evaluate(()=>{
        const s=__starMap;
        s.skipIntro();advance(1.2);s.seen.add(0);
        key('j');key('j','keyup');advance(.4);
        const {rig,hero,deck,suit}=s.jumper,door=deck.children[0];
        const start=door.position.x;
        advance(1.1);paint();
        const open=door.position.x;
        advance(8);
        const waiting=s.jumper.stage==='deck'&&suit.elapsed===0;
        key(' ');advance(.8);
        const charge=s.jumper.charge;
        key(' ','keyup');advance(1.55);paint();
        const mid={mode:s.mode,deck:deck.visible,stage:s.jumper.stage,
            separate:rig.visible&&rig.parent.isScene,moved:hero.position.distanceTo(deck.position)>.5,
            followingPhysics:hero.position.distanceTo(suit.position)<.001};
        advance(11);
        return {start,open,waiting,charge,mid,mode:s.mode,seen:[...s.seen],selected:s.selected,
            hit:suit.contact?.type,hidden:!rig.visible,skip:document.querySelector('[data-ui=eva]').hidden};
    });
    assert.ok(result.open<result.start-.8,'the doors slide apart before launch');
    assert.ok(result.waiting&&result.charge>.6);
    assert.deepEqual(result.mid,{mode:'fall',deck:false,stage:'space',separate:true,moved:true,followingPhysics:true});
    assert.equal(result.hit,'horizon');
    assert.equal(result.mode,'world');
    assert.deepEqual(result.seen,[0,result.selected]);
    assert.ok(result.hidden&&result.skip);
});

test('A jump changes neither the light nor the colours of the map, and its hatch opens on the hole',async t=>{
    const p=await starMap(t,{viewport:{width:480,height:300},deviceScaleFactor:1,reducedMotion:'no-preference'});
    const r=await p.evaluate(()=>{
        const s=__starMap,scene=s.camera.parent,gl=s.renderer.getContext();
        s.skipIntro();advance(1.2);s.pilot();advance(3.2);
        // The hole, the worlds and the stars from one fixed place, without the ship or the astronaut in front of them.
        const eye=s.camera.clone();eye.clear();eye.clearViewOffset();eye.position.set(13,5,17);eye.lookAt(0,0,0);
        const look=()=>{
            const shown=[s.flyer.ship,s.jumper?.rig].filter(o=>o?.visible);
            for(const o of shown)o.visible=false;
            s.renderer.setRenderTarget(null);s.renderer.render(scene,eye);
            const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,data=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            for(const o of shown)o.visible=true;
            const mean=(x0,x1,y0,y1)=>{const sum=[0,0,0];let n=0;for(let y=Math.floor(y0*h);y<y1*h;y++)for(let x=Math.floor(x0*w);x<x1*w;x++,n++)for(let c=0;c<3;c++)sum[c]+=data[(y*w+x)*4+c];return sum.map(v=>v/n)};
            return{stars:s.renderer.info.render.points,all:mean(0,1,0,1),hole:mean(.3,.7,.3,.7),fill:s.U.fill.value,trace:s.U.trace.value};
        };
        advance(1);const flight=look();
        key('j');key('j','keyup');advance(2.2);const deck=look(),hatch=s.jumper.deck;
        const out=s.camera.position.clone().set(0,0,-1).applyQuaternion(hatch.quaternion).dot(hatch.position.clone().normalize());
        key(' ');advance(.6);key(' ','keyup');advance(1.2);const suit=look();
        return{flight,deck,suit,out,stage:s.jumper.stage};
    });
    assert.equal(r.stage,'space');
    assert.ok(r.out<-.99,'the hatch opens on the hole: '+r.out);
    assert.ok(r.flight.hole[0]>r.flight.hole[2]*1.2,'the disk is warm: '+r.flight.hole);
    for(const view of [r.deck,r.suit]){
        assert.equal(view.stars,r.flight.stars,'no star comes or goes');
        assert.ok(Math.abs(view.fill-r.flight.fill)<.005&&Math.abs(view.trace-r.flight.trace)<.02,JSON.stringify(view));
        for(const part of ['all','hole'])for(let c=0;c<3;c++)
            assert.ok(Math.abs(view[part][c]-r.flight[part][c])<Math.max(3,r.flight[part][c]*.08),part+' keeps its colour: '+r.flight[part]+' → '+view[part]);
    }
});

test('The ring of light round the shadow of the hole is one even line, where light is just not caught',async t=>{
    const p=await starMap(t,{viewport:{width:480,height:480},deviceScaleFactor:1});
    const views=await p.evaluate(()=>{
        const s=__starMap,scene=s.camera.parent,gl=s.renderer.getContext(),hole=scene.children.find(o=>o.look);
        for(const o of scene.children)if(o!==hole)o.visible=false;
        const out=[];
        for(const [far,half] of [[30,10],[12,21]]){
            // From straight above the disk leaves the ring free all the way round.
            const eye=s.camera.clone();eye.clear();eye.clearViewOffset();eye.fov=half*2;eye.aspect=1;eye.updateProjectionMatrix();eye.position.set(0,far,.001);eye.lookAt(0,0,0);
            hole.look(far);s.renderer.setRenderTarget(null);s.renderer.render(scene,eye);
            const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,data=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            // Light bends from 7 units inward. There a ray that passes 2.573 from the middle is the last to be caught.
            const edge=Math.tan(Math.asin(2.573/far))/Math.tan(half*Math.PI/180)*h/2;
            const at=(a,d)=>data[(Math.round(h/2-.5+Math.sin(a)*d)*w+Math.round(w/2-.5+Math.cos(a)*d))*4];
            const ring=[];let dark=0,fall=0;
            for(let n=0;n<180;n++){
                const a=n/90*Math.PI;let best=0;
                for(let d=edge-2;d<=edge+2;d+=.5)best=Math.max(best,at(a,d));
                ring.push(best);dark=Math.max(dark,at(a,edge*.7));
                // From the dark the light only grows until it reaches the line: no second edge inside it.
                for(let d=edge-14;d<edge-1;d++)fall=Math.max(fall,at(a,d)-at(a,d+1));
            }
            out.push({far,edge,low:Math.min(...ring),high:Math.max(...ring),dark,fall});
        }
        return out;
    });
    for(const r of views){
        assert.ok(r.dark<12,'the shadow is dark: '+JSON.stringify(r));
        assert.ok(r.low>60&&r.low>r.high*.6,'no gaps and no beads: '+JSON.stringify(r));
        assert.ok(r.fall<14,'one edge, not two: '+JSON.stringify(r));
    }
});

test('Star Map jump can fly past the core, coast and engage a return burn',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const r=await p.evaluate(()=>{
        const s=__starMap;
        s.skipIntro();advance(1.2);
        key('j');key('j','keyup');advance(1.3);
        key(' ');key(' ','keyup');advance(1.35);
        key('ArrowRight');advance(.45);key('ArrowRight','keyup');
        key('c');key('c','keyup');advance(1.5);
        const a=s.jumper,side=a.side&&a.thrust===0;
        advance(8);
        const coasting=a.stage==='space'&&a.suit.elapsed>10&&!a.suit.contact;
        key('g');key('g','keyup');advance(.3);
        const returning=a.assist&&a.thrust>0;
        advance(16);
        return {side,coasting,returning,hit:a.suit.contact?.type,mode:s.mode};
    });
    assert.deepEqual(r,{side:true,coasting:true,returning:true,hit:'horizon',mode:'world'});
});

test('Jump also works at the controls of the ship, with interruption, skip and replay on a phone',async t=>{
    const p=await starMap(t,{viewport:{width:390,height:844},hasTouch:true,reducedMotion:'no-preference'});
    const result=await p.evaluate(()=>{
        const s=__starMap,jump=document.querySelector('.deep [data-ui=dive]');
        s.pilot();advance(3.1);
        const before=s.flyer.ship.position.clone(),drift=s.flyer.vel.clone();
        const box=jump.getBoundingClientRect();
        jump.click();advance(1.35);
        const {rig,suit}=s.jumper;
        const flight=s.mode==='fall'&&rig.visible&&!s.flyer.ship.visible&&
            suit.position.distanceTo(before)<.47&&suit.velocity.equals(drift);
        document.querySelector('[data-ui=exterior]').click();advance(.3);
        const outside=s.jumper.side&&s.flyer.ship.visible&&s.jumper.deck.visible;
        const button=document.querySelector('[data-ui=push]');
        const finger=type=>button.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:7,bubbles:true}));
        finger('pointerdown');advance(.35);finger('pointercancel');advance(.5);
        const stayed=s.jumper.stage==='deck'&&!s.jumper.held&&s.jumper.charge===0;
        finger('pointerdown');advance(.55);finger('pointerup');advance(.85);
        const airborne=s.jumper.stage==='space'&&suit.velocity.distanceTo(drift)>1&&s.flyer.ship.visible;
        const buttons=document.querySelector('[data-ui=jets]').getBoundingClientRect();
        s.home();advance(2.2);
        const cancelled=s.mode==='map'&&!rig.visible;
        jump.click();advance(3.8);
        const usedAgain=rig.visible&&s.jumper.rig===rig&&s.jumper.stage==='deck'&&s.jumper.deck.visible;
        document.querySelector('[data-ui=skipJump]').click();advance(.2);
        return {flight,outside,stayed,airborne,cancelled,usedAgain,mode:s.mode,width:box.width,right:box.right,
            fits:buttons.left>=0&&buttons.right<=390&&buttons.width>0,hidden:!rig.visible};
    });
    assert.ok(result.width>44&&result.right<=390&&result.fits,JSON.stringify(result));
    for(const k of ['flight','outside','stayed','airborne','cancelled','usedAgain','hidden'])assert.ok(result[k],k);
    assert.equal(result.mode,'world');
});

test('Jump with reduced motion visits a project without playing the dive',async t=>{
    const p=await starMap(t);
    assert.deepEqual(await p.evaluate(()=>{
        key('j');advance(.1);
        const s=__starMap;
        return [s.mode,s.seen.size,!!s.jumper];
    }),['world',1,false]);
});

test('Fly mode launches from behind the ship, flies with weight, shows its instruments and lands on a project',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    await p.evaluate(()=>{__starMap.skipIntro();advance(1.2)});
    // Launch: no control until the camera is behind the ship and the engines have lit.
    const launch=await p.evaluate(()=>{
        const s=__starMap;s.pilot();
        const during={launching:s.flyer.state.launching,hud:document.querySelector('.deep [data-ui=hud]').classList.contains('on')};
        const heading=s.flyer.nose.rotation.y;
        document.querySelector('.deep canvas').dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:880,clientY:280,bubbles:true}));
        const log=advance(1),still=s.flyer.state.launching&&heading===s.flyer.nose.rotation.y;
        const rest=advance(2);log.move=Math.max(log.move,rest.move);paint();
        const f=s.flyer,ahead=f.nose.getWorldDirection(s.camera.position.clone()).negate(),behind=s.camera.position.clone().sub(f.ship.position);
        // In lengths of the ship, which flies small beside the worlds.
        const size=f.ship.scale.x;
        return{during,log,still,launching:f.state.launching,along:behind.dot(ahead)/size,gap:behind.length()/size,shown:f.ship.visible,size,least:Math.min(...s.list.map(w=>w.r))};
    });
    assert.deepEqual(launch.during,{launching:true,hud:false});
    assert.ok(launch.still,'the mouse does not steer during the launch');
    assert.ok(launch.log.move<1.2,'the camera swings without a jump: '+launch.log.move);
    assert.equal(launch.launching,false);
    assert.ok(launch.size*1.2<launch.least/2,'the ship is small beside the smallest world');
    assert.ok(launch.shown&&launch.along<-1.5&&launch.gap>2&&launch.gap<5,'the camera sits behind the ship: '+JSON.stringify(launch));
    assert.ok(await ui('hud').evaluate(e=>e.classList.contains('on')));
    // Weight: thrust builds, the hull banks into a turn and levels again, boost widens the view.
    const flight=await p.evaluate(()=>{
        // Out in the open, clear of the worlds and the hole.
        const s=__starMap,f=s.flyer,clear=()=>{f.nose.position.set(30,12,-40);f.nose.rotation.set(0,Math.PI,0)};
        clear();key('s');advance(2.5);const stopped=f.state.speed;key('s','keyup');
        clear();key('w');advance(.1);const first=f.state.speed;advance(3);const cruise=f.state.speed,fov=s.camera.fov;
        clear();key('ArrowRight');advance(1.2);const bank=f.bank;key('ArrowRight','keyup');advance(3);const level=f.bank;
        clear();key('Shift');advance(2.5);const fast=f.state.speed,wide=s.camera.fov;key('Shift','keyup');key('w','keyup');
        return{first,cruise,fov,bank,level,fast,wide,stopped};
    });
    assert.ok(flight.first<flight.cruise*.5&&flight.cruise>8,'thrust builds up: '+JSON.stringify(flight));
    assert.ok(flight.bank<-.25&&Math.abs(flight.level)<.05,'banks and levels: '+JSON.stringify(flight));
    assert.ok(flight.fast>flight.cruise*1.6&&flight.wide>flight.fov+8,'boost is faster and wider: '+JSON.stringify(flight));
    assert.ok(flight.stopped<1,'S brakes');
    // Instruments: speed, the nearest world and its distance, a chart, an arrow to a world out of view, the hole's warning.
    const names=await p.evaluate(()=>__starMap.list.map(w=>w.p.name));
    await p.evaluate(()=>{key('w');advance(1)});
    assert.match(await ui('speed').locator('b').innerText(),/^\d{3}$/);
    assert.notEqual(await ui('speed').locator('b').innerText(),'000');
    assert.ok(names.includes(await ui('near').locator('b').innerText()));
    assert.match(await ui('near').locator('span').innerText(),/^\d+\.\d u$/);
    assert.ok(await ui('marks').locator('i').evaluateAll(all=>all.filter(i=>Number(i.style.opacity)>0).length)>=1);
    assert.ok(names.includes(await ui('marks').locator('span').innerText()),'the arrow names the world it points to');
    // The chart is turned so that the way ahead is up: a world straight ahead of the ship is drawn above it.
    const chart=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,c=document.querySelector('.deep [data-ui=radar]'),g=c.getContext('2d');
        const ink=()=>{const d=g.getImageData(0,0,c.width,c.height).data,bright=(x,y)=>{const i=(Math.round(y)*c.width+Math.round(x))*4;return d[i]+d[i+1]+d[i+2]};const m=c.width/2,R=m-6*c.width/c.clientWidth;return{core:bright(m,m),bright,m,R}};
        f.nose.position.set(20,0,0);f.vel.set(0,0,0);f.nose.rotation.set(0,Math.PI/2,0);advance(.05);
        const a=ink(),at=f.nose.position;
        // Heading for the hole from 20 units away: the ship stands below the middle of the chart.
        const below=a.bright(a.m,a.m+at.length()/26*a.R);
        return{on:c.classList.contains('on'),core:a.core,below};
    });
    assert.ok(chart.on&&chart.core<60&&chart.below>500,'the hole is in the middle and the ship below it: '+JSON.stringify(chart));
    assert.equal(await ui('alarm').innerText(),'');
    await p.evaluate(()=>{key('w','keyup');__starMap.flyer.nose.position.set(8,0,0);__starMap.flyer.vel.set(0,0,0);advance(.05)});
    assert.equal(await ui('alarm').innerText(),'Gravity well');
    await p.evaluate(()=>{__starMap.flyer.nose.position.set(4.6,0,0);__starMap.flyer.vel.set(0,0,0);advance(.05)});
    assert.equal(await ui('alarm').innerText(),'Event horizon. Pull away');
    assert.ok(await ui('hud').evaluate(e=>e.classList.contains('danger')));
    // Landing: an approach along a curve, a touchdown, and the project opens.
    const world=await p.evaluate(()=>{const s=__starMap,w=s.list[3];s.flyer.vel.set(0,0,0);s.flyer.nose.position.copy(w.pos).multiplyScalar(1.18);advance(.1);return w.p.name});
    assert.equal(await ui('land').innerText(),'Land on '+world);
    const landing=await p.evaluate(()=>{
        const s=__starMap,w=s.list[3];key('Enter');
        const started={mode:s.mode,landing:s.flyer.landing};
        const from=s.flyer.ship.position.distanceTo(w.pos);advance(1.8);const half=s.flyer.ship.position.distanceTo(w.pos),scale=s.flyer.ship.scale.x;
        paint();const log=advance(1.2);paint();
        return{started,from,half,scale,r:w.r,log,mode:s.mode,ship:s.flyer.ship.visible,ring:w.g.children.length};
    });
    assert.deepEqual(landing.started,{mode:'travel',landing:true});
    assert.ok(landing.half<landing.from&&landing.half>landing.r&&landing.scale<1,'the ship comes down: '+JSON.stringify(landing));
    assert.equal(landing.mode,'world');
    assert.equal(landing.ship,true,'the ship stands on the world it landed on');
    assert.ok(landing.log.move<1.5,'the camera follows the landing without a jump: '+landing.log.move);
    await p.evaluate(()=>{window.requestAnimationFrame=window.realFrame;__starMap.wake()});
    await p.locator('#viewer[open]').waitFor();
    assert.equal(await p.locator('#viewer-title').innerText(),world);
});

test('Fly mode on a phone steers with a stick, boosts with a button and starts at once with reduced motion',async t=>{
    const p=await starMap(t,{viewport:{width:390,height:780},hasTouch:true,isMobile:true});
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    // Reduced motion: no opening and no launch film.
    assert.equal(await p.evaluate(()=>__starMap.opening),false);
    assert.ok(await ui('pad').isHidden());
    await ui('fly').tap();
    await p.evaluate(()=>advance(.1));
    assert.equal(await p.evaluate(()=>__starMap.flyer.state.launching),false);
    assert.ok(await ui('stick').isVisible());
    assert.ok(await ui('boost').isVisible());
    assert.match(await ui('hint').innerText(),/Stick steers/);
    assert.equal(await ui('alarm').innerText(),'','a tall screen starts its flight inside the map');
    assert.ok(await ui('radar').evaluate(c=>c.classList.contains('on')));
    for(const name of ['stick','boost']){
        const box=await ui(name).boundingBox();
        assert.ok(box.width>=88&&box.height>=88&&box.x>=0&&box.x+box.width<=390&&box.y+box.height<=780,name+' is a thumb-sized target on screen');
    }
    const pad=await p.evaluate(()=>{
        const s=__starMap,stick=document.querySelector('.deep [data-ui=stick]'),boost=document.querySelector('.deep [data-ui=boost]'),r=stick.getBoundingClientRect();
        const send=(el,type,x,y,id)=>el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true}));
        const cx=r.left+r.width/2,cy=r.top+r.height/2,heading=s.flyer.nose.rotation.y;
        send(stick,'pointerdown',cx,cy,11);send(stick,'pointermove',cx+60,cy-10,11);
        // Two thumbs at once.
        send(boost,'pointerdown',0,0,12);
        const held={x:s.flyer.pad.x,y:s.flyer.pad.y,boost:s.flyer.pad.boost,knob:stick.firstElementChild.style.transform};
        advance(1.5);const turned=s.flyer.nose.rotation.y-heading,fast=s.flyer.throttle;
        send(stick,'pointerup',cx+60,cy-10,11);send(boost,'pointerup',0,0,12);
        return{held,turned,fast,after:{...s.flyer.pad}};
    });
    assert.ok(pad.held.x>.8&&pad.held.y>0&&pad.held.boost&&pad.held.knob.includes('translate'),JSON.stringify(pad));
    assert.ok(pad.turned<-.3,'the stick turns the ship right');
    assert.ok(pad.fast>1.5,'boost opens the throttle');
    // Without a throttle the ship cruises by itself; Brake stops it, and the autopilot leaves it waiting beside its world.
    const calm=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,slow=document.querySelector('.deep [data-ui=slow]');
        const press=type=>slow.dispatchEvent(new PointerEvent(type,{pointerId:13,pointerType:'touch',bubbles:true,cancelable:true}));
        f.nose.position.set(30,12,-40);f.nose.rotation.set(0,Math.PI,0);advance(2);const cruise=f.state.speed;press('pointerdown');advance(2);const stopped=f.state.speed;press('pointerup');
        document.querySelector('.deep [data-ui=auto]').click();let n=0;while(f.state.course>=0&&n++<400)s.frame(.05,false);advance(5);
        return{cruise,stopped,close:f.state.close,parked:f.state.parked};
    });
    assert.ok(calm.cruise>4&&calm.stopped<.6&&calm.close&&calm.parked,JSON.stringify(calm));
    assert.deepEqual(pad.after,{x:0,y:0,boost:false,brake:false});
});

test('The ship has mass: it glides, flies the same at any frame rate, stops at the ground and cannot outrun the hole for ever',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const r=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,out={};
        const begin=()=>{if(s.mode==='map'){s.pilot();advance(3)}};
        // Facing out of the well (1) or into it (-1), at rest.
        const at=(R,facing,held,seconds)=>{
            if(s.mode!=='pilot'){s.home();advance(2.6);begin()}
            f.nose.position.set(0,0,R);f.nose.rotation.set(0,facing>0?Math.PI:0,0);f.vel.set(0,0,0);
            held.forEach(k=>key(k));
            for(let n=0;n<seconds*30&&s.mode==='pilot';n++)s.frame(1/30,false);
            held.forEach(k=>key(k,'keyup'));
            return{mode:s.mode,R:f.state.R,speed:f.state.speed};
        };
        s.skipIntro();advance(1.2);begin();
        // The same three seconds of a turn under thrust, at sixty and at twelve frames a second.
        const turn=dt=>{
            at(40,1,[],3);f.nose.position.set(30,12,-40);f.nose.rotation.set(0,Math.PI,0);f.vel.set(0,0,0);
            key('w');key('ArrowRight');for(let n=Math.round(3/dt);n>0;n--)s.frame(dt,false);key('w','keyup');key('ArrowRight','keyup');
            return f.nose.position.toArray();
        };
        out.fast=turn(1/60);out.slow=turn(1/12);
        // Let go of the throttle: it carries on.
        f.nose.position.set(30,12,-40);f.nose.rotation.set(0,Math.PI,0);f.vel.set(0,0,0);key('w');advance(2);key('w','keyup');
        const cruise=f.state.speed;advance(1);out.glide=f.state.speed/cruise;
        // Flat out at a world: the hull stops at its ground.
        const w=s.list[2];f.nose.position.copy(w.pos).multiplyScalar(1.6);f.nose.rotation.set(-Math.asin(w.pos.y/w.pos.length()),Math.atan2(w.pos.x,w.pos.z),0);f.vel.set(0,0,0);
        key('Shift');let low=9;for(let n=0;n<40&&s.mode==='pilot';n++){s.frame(.1,false);low=Math.min(low,f.nose.position.distanceTo(w.pos)-w.r)}key('Shift','keyup');out.ground=low;
        out.drift=at(6,1,[],1.2);out.hold=at(7,1,['s'],3);
        out.near=at(4,1,['w'],2);out.edge=at(2.4,1,['w'],2);out.boost=at(2.4,1,['Shift'],2);
        return out;
    });
    for(let i=0;i<3;i++)assert.ok(Math.abs(r.fast[i]-r.slow[i])<.05,'the same flight at 60 and 12 frames a second: '+JSON.stringify([r.fast,r.slow]));
    assert.ok(r.glide>.65&&r.glide<1,'it glides on: '+r.glide);
    assert.ok(r.ground>.1&&r.ground<.6,'it reaches the ground and stays out of it: '+r.ground);
    assert.ok(r.drift.R<5.9,'the hole pulls a ship that does nothing: '+JSON.stringify(r.drift));
    assert.ok(Math.abs(r.hold.R-7)<.15,'the brake holds it in place: '+JSON.stringify(r.hold));
    assert.ok(r.near.mode==='pilot'&&r.near.R>8,'cruise power leaves from 4: '+JSON.stringify(r.near));
    assert.equal(r.edge.mode,'fall','cruise power is not enough at 2.4');
    assert.ok(r.boost.mode==='pilot'&&r.boost.R>8,'full boost still is: '+JSON.stringify(r.boost));
});

test('Near the hole the ship is warned, its clock slows, and it goes in ahead of a camera that looks back',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    await p.evaluate(()=>{
        const s=__starMap,f=s.flyer;s.skipIntro();advance(1.2);s.pilot();advance(3);
        window.put=R=>{f.nose.position.set(R,0,0);f.vel.set(0,0,0);s.frame(.001,false)};
        put(30);
    });
    assert.ok(await ui('time').evaluate(e=>!e.classList.contains('on')),'far out both clocks agree');
    await p.evaluate(()=>put(4));
    assert.ok(await ui('time').evaluate(e=>e.classList.contains('on')));
    assert.equal(await ui('time').locator('b').innerText(),Math.sqrt(1-1/4).toFixed(2)+'×');
    await p.evaluate(()=>put(2.9));
    assert.equal(await ui('alarm').innerText(),'Full boost, or you are in');
    const r=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,outward=()=>s.camera.getWorldDirection(s.camera.position.clone()).dot(s.camera.position.clone().normalize());
        put(2.05);s.frame(.05,false);
        const into={mode:s.mode,ship:f.ship.visible,look:outward()};
        advance(.6);const ahead=f.ship.position.length()<s.camera.position.length();
        advance(1.4);const back=outward(),gone=!f.ship.visible;
        // Leaving half way, then falling again to the end.
        s.home();const left=!f.ship.visible;advance(2.6);s.pilot();advance(3);put(2.05);advance(4.6);const flash=s.mode;advance(2.6);
        return{into,ahead,back,gone,left,flash,mode:s.mode,seen:s.seen.size,ship:f.ship.visible};
    });
    assert.equal(r.into.mode,'fall');
    assert.ok(r.into.ship&&r.ahead&&r.gone,'the ship goes in first: '+JSON.stringify(r));
    assert.ok(r.back>.4,'the camera has turned to look out: '+r.back);
    assert.ok(r.left);
    assert.deepEqual([r.mode,r.seen,r.ship],['world',1,false]);
    await p.evaluate(()=>paint());
});

test('The autopilot flies to a world round the hole, waits beside it and gives the ship back to any hand',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const ui=name=>p.locator(`.deep [data-ui=${name}]`);
    assert.ok(await ui('auto').isHidden());
    await p.evaluate(()=>{
        const s=__starMap;s.skipIntro();advance(1.2);s.pilot();advance(3);
        window.course=(i,from)=>{
            const f=s.flyer;if(from){f.nose.position.set(...from);f.vel.set(0,0,0)}
            document.querySelectorAll('.deep [data-ui=labels] button')[i].click();
            let time=0,low=99,ground=9,early=false;while(f.state.course>=0&&time<20&&s.mode==='pilot'){s.frame(.05,false);time+=.05;low=Math.min(low,f.state.R);ground=Math.min(ground,f.state.dist);if(f.state.course>=0&&!document.querySelector('.deep [data-ui=land]').hidden)early=true}
            // How far off the middle of the view the world is when the ship gets there, in degrees.
            const d=s.list[i].pos.clone().applyMatrix4(s.camera.matrixWorldInverse),off=Math.acos(-d.z/d.length())*180/Math.PI;
            return{time,low,ground,off,early,mode:s.mode,near:f.state.near,close:f.state.close,speed:f.state.speed};
        };
    });
    assert.match(await ui('auto').innerText(),/^Autopilot to /);
    // From the far side of the hole to worlds all round it.
    const trips=await p.evaluate(()=>__starMap.list.map((w,i)=>course(i,[-w.pos.x*1.1,2,-w.pos.z*1.1])));
    trips.forEach((trip,i)=>assert.ok(trip.mode==='pilot'&&trip.near===i&&trip.close&&trip.time<15&&trip.low>5.5&&trip.ground>.15&&trip.speed<1.5,'to world '+i+': '+JSON.stringify(trip)));
    // The nose comes round to the world on the way in, so it is in sight on arrival; the way down is offered then, and not before.
    assert.ok(trips.every(trip=>trip.off<20),'in sight on arrival: '+trips.map(trip=>Math.round(trip.off)));
    assert.ok(trips.every(trip=>!trip.early),'Land waits for the arrival');
    // It stays beside the world and turned to it, and the way down is one key.
    const wait=await p.evaluate(()=>{advance(6);const f=__starMap.flyer,w=__starMap.list[f.state.near],to=w.pos.clone().sub(f.nose.position).normalize();return{close:f.state.close,facing:-f.nose.getWorldDirection(w.pos.clone()).dot(to)}});
    assert.ok(wait.close&&wait.facing>.97,JSON.stringify(wait));
    assert.match(await ui('land').innerText(),/^Land on /);
    // T sets off for a world not seen yet, a key on the stick takes over, and the button does both.
    const hands=await p.evaluate(()=>{
        const f=__starMap.flyer,button=document.querySelector('.deep [data-ui=auto]'),log=[];
        key('t');advance(.2);log.push(f.state.course>=0,button.textContent);key('ArrowLeft');advance(.1);key('ArrowLeft','keyup');log.push(f.state.course);
        button.click();log.push(f.state.course>=0);button.click();log.push(f.state.course);return log;
    });
    assert.deepEqual(hands,[true,'Autopilot on. Take over',-1,true,-1]);
    await p.evaluate(()=>paint());
});

for(const [screen,options] of [['a laptop',{viewport:{width:1536,height:695}}],['a phone',{viewport:{width:390,height:780},isMobile:true,hasTouch:true}],['a phone on its side',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}]])
test('In flight on '+screen+' nothing stands on anything else: controls, instruments, names, the arrow and the ship',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference',...options});
    const r=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,root=document.querySelector('.deep'),ui=name=>root.querySelector(`[data-ui=${name}]`),V=s.camera.position.constructor,hits=[],views=[];let arrows=0,names=0,landed=0;
        s.skipIntro();advance(1.2);s.pilot();advance(3.2);
        const look=label=>{
            const all=[];
            for(const name of ['tools','frame','radar','time','speed','near','auto','land','hint','stick','slow','boost']){const n=ui(name),b=n.getBoundingClientRect();if(b.width&&!(name==='hint'&&root.matches('.settled,.thumbs.landable'))&&!(name==='time'&&!n.classList.contains('on')))all.push([name,b])}
            const sign=ui('marks').querySelector('span');if(+sign.style.opacity){arrows++;all.push(['arrow to '+sign.textContent,sign.getBoundingClientRect()],['arrow',ui('marks').querySelector('i').getBoundingClientRect()])}
            for(const b of ui('labels').children)if(+b.style.opacity){names++;all.push(['name '+b.textContent,b.getBoundingClientRect()])}
            // The hull, as a box round its body on the screen.
            const mid=f.ship.getWorldPosition(new V()).project(s.camera),x=(mid.x+1)*innerWidth/2,y=(1-mid.y)*innerHeight/2,hull=innerHeight*.05;all.push(['ship',{left:x-hull,right:x+hull,top:y-hull*.6,bottom:y+hull*.6}]);
            if(!ui('land').hidden)landed++;
            for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const [a,m]=all[i],[b,n]=all[j];if(a.startsWith('arrow')&&b.startsWith('arrow')||b==='ship'&&/^name|^arrow/.test(a))continue;if(m.left<n.right-1&&n.left<m.right-1&&m.top<n.bottom-1&&n.top<m.bottom-1)hits.push(label+': '+a+' / '+b)}
            for(const [name,b] of all)if(b.left<-1||b.right>innerWidth+1||b.top<-1||b.bottom>innerHeight+1)hits.push(label+': '+name+' leaves the screen');
        };
        // All round from two places among the worlds, at three heights of the nose.
        for(const [px,py,pz] of [[16,2,-9],[-11,1,13]])for(const tilt of [-.35,0,.35])for(let n=0;n<8;n++){f.nose.position.set(px,py,pz);f.vel.set(0,0,0);f.nose.rotation.set(tilt,n*Math.PI/4,0);advance(1.4);look([px,tilt,n].join(' '))}
        // Beside a world, where the way down is offered.
        for(const i of [3,0]){f.plot(i);advance(9);look('beside '+i)}
        return{hits,arrows,names,landed};
    });
    assert.deepEqual(r.hits,[]);
    assert.ok(r.arrows>20&&r.names>10&&r.landed>=2,JSON.stringify(r));
});

test('Flying works on French and Arabic keyboards, and a mouse that leaves the sky stops steering',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const r=await p.evaluate(()=>{
        const s=__starMap,f=s.flyer,sky=document.querySelector('.deep canvas');
        const press=(key,code,type='keydown')=>document.body.dispatchEvent(new KeyboardEvent(type,{key,code,bubbles:true}));
        const rest=()=>{f.nose.position.set(30,12,-40);f.nose.rotation.set(0,Math.PI,0);f.vel.set(0,0,0);advance(.1)};
        const mouse=(type,x,y)=>sky.dispatchEvent(new PointerEvent(type,{pointerType:'mouse',clientX:x,clientY:y,bubbles:true}));
        s.skipIntro();advance(1.2);press('ح','KeyP');const opened=s.mode;advance(3);
        const speed={};for(const [name,key,code] of [['azerty','z','KeyW'],['arabic','ص','KeyW'],['printed','w','KeyZ']]){rest();press(key,code);advance(1);press(key,code,'keyup');speed[name]=f.state.speed}
        rest();mouse('pointermove',450,280);advance(.1);for(let n=1;n<9;n++)mouse('pointermove',450+n*45,280);advance(.8);const turning=Math.abs(f.bank);
        mouse('pointerleave',820,40);advance(2.5);
        return{opened,speed,turning,after:Math.abs(f.bank)};
    });
    assert.equal(r.opened,'pilot');
    for(const [name,speed] of Object.entries(r.speed))assert.ok(speed>7,name+' thrusts: '+speed);
    assert.ok(r.turning>.2&&r.after<.03,'the turn ends when the mouse is gone: '+JSON.stringify(r));
});

test('The worlds of the Star Map are painted once and the sharp copy of a visited one is given back',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const r=await p.evaluate(()=>{
        const s=__starMap,textures=()=>s.renderer.info.memory.textures;s.skipIntro();advance(1.2);paint();
        const bare=s.list.filter(w=>w.own.skin.value.image.width<256).length,widths=[],held=[];
        for(const i of [0,4,7,1]){s.visit(i);advance(1);for(let n=0;n<12;n++)paint();widths.push(s.list[i].own.skin.value.image.width/s.list[i].base.skin.image.width);held.push(textures())}
        s.home();advance(2.6);
        return{bare,widths,held,sharp:s.list.filter(w=>w.sharp).length};
    });
    assert.equal(r.bare,0,'every world wears its skin on the first picture');
    assert.deepEqual(r.widths,[2,2,2,2]);
    assert.ok(Math.max(...r.held)-r.held[1]<=1,'nothing piles up: '+r.held);
    assert.equal(r.sharp,1);
});

test('Star Map labels never overlap, whatever the angle, the filter or the screen',async t=>{
    for(const viewport of [{width:900,height:560},{width:390,height:780}]){
        const p=await starMap(t,{viewport});
        const worst=await p.evaluate(()=>{
            const s=__starMap,UP=s.camera.up,boxes=()=>[...document.querySelectorAll('.deep [data-ui=labels] button')].filter(b=>b.style.visibility==='visible').map(b=>b.getBoundingClientRect());
            let hits=0,seen=0,most=0,over=0;
            const check=()=>{
                const all=boxes();seen+=all.length;most=Math.max(most,all.length);
                for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
                    const a=all[i],b=all[j];
                    if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)hits++;
                }
                // Nor does a name stand on the shadow of the hole, or on a world nearer than its own.
                const W=innerWidth,H=innerHeight,cam=s.camera,scale=H/2/Math.tan(cam.fov*Math.PI/360),spot=(pos,r)=>{const v=pos.clone().project(cam),d=-pos.clone().applyMatrix4(cam.matrixWorldInverse).z;return{x:(v.x+1)/2*W,y:(1-v.y)/2*H,r:r*scale/d,d}};
                const hole=spot(cam.position.clone().set(0,0,0),2.2),globes=s.list.map(w=>spot(w.pos,w.r*.9)),covers=(o,b)=>Math.hypot(Math.max(b.left-o.x,o.x-b.right,0),Math.max(b.top-o.y,o.y-b.bottom,0))<o.r;
                document.querySelectorAll('.deep [data-ui=labels] button').forEach((label,i)=>{
                    if(label.style.visibility!=='visible')return;
                    const b=label.getBoundingClientRect();
                    if(covers(hole,b)||globes.some((o,j)=>j!==i&&o.d<globes[i].d-.5&&covers(o,b)))over++;
                });
            };
            for(let n=0;n<40;n++){
                s.camera.position.applyAxisAngle(UP,Math.PI*2/40);
                s.camera.position.y=n%2?8:30;
                advance(.05);check();
            }
            s.setTech('Laravel',false);
            for(let n=0;n<12;n++){s.camera.position.applyAxisAngle(UP,Math.PI/6);advance(.05);check()}
            return{hits,seen,most,over};
        });
        assert.equal(worst.hits,0);
        assert.equal(worst.over,0,'a name hides the hole or a nearer world '+worst.over+' times');
        assert.ok(worst.most>=5&&worst.seen>150,'labels are still shown: '+JSON.stringify(worst));
        await p.close();
    }
});

test('Travel between worlds keeps clear of the hole and never jumps the camera',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const trips=await p.evaluate(()=>{
        const s=__starMap;s.skipIntro();advance(1.2);
        const out=[];
        // Opposite sides of the hole, neighbours, and a change of mind half way.
        for(const [to,stop] of [[0,3.2],[5,3.2],[2,1],[8,3.2],[1,3.2]]){
            s.visit(to);const log=advance(stop);
            const arrived=s.mode==='world',rest=arrived?advance(.3):null;
            out.push({to,arrived,...log,settle:rest?.move});
        }
        s.home();out.push({to:'home',...advance(2.4),arrived:s.mode==='map'&&!s.flight});
        return out;
    });
    for(const trip of trips){
        assert.ok(trip.move<5,'no jump on the way to '+trip.to+': '+trip.move);
        assert.ok(trip.turn<.5,'no snap of the view on the way to '+trip.to+': '+trip.turn);
        assert.ok(trip.low>7.5,'the path to '+trip.to+' clears the hole: '+trip.low);
        if(trip.settle!==undefined)assert.ok(trip.settle<.15,'the camera rests on arrival at '+trip.to+': '+trip.settle);
    }
    assert.deepEqual(trips.map(t=>t.arrived),[true,true,false,true,true,true]);
});

test('No trip between any two worlds goes through a third one or snaps the view, on a wide and a tall screen',async t=>{
    for(const viewport of [{width:900,height:560},{width:390,height:780}]){
        const p=await starMap(t,{viewport,reducedMotion:'no-preference'});
        const worst=await p.evaluate(()=>{
            const s=__starMap,out={trips:0,turn:0,ground:9,low:99,which:''};s.skipIntro();advance(1.2);
            const ground=()=>Math.min(...s.list.map(w=>s.camera.position.distanceTo(w.pos)-w.r));
            for(let a=0;a<s.list.length;a++)for(let b=0;b<s.list.length;b++)if(a!==b){
                s.visit(a);advance(3.2);s.visit(b);out.trips++;
                for(let n=0;n<16;n++){const log=advance(.2),near=ground();out.turn=Math.max(out.turn,log.turn);out.low=Math.min(out.low,log.low);if(near<out.ground)out.ground=near,out.which=a+' to '+b}
            }
            return out;
        });
        assert.equal(worst.trips,210);
        assert.ok(worst.turn<.5&&worst.ground>.2&&worst.low>8,JSON.stringify(worst));
        await p.close();
    }
});

test('During a stay the camera turns at the same pace on any screen, and swings back before it drifts into a neighbour or the disk of the hole',async t=>{
    const p=await starMap(t,{reducedMotion:'no-preference'});
    const {stays,turned,low}=await p.evaluate(()=>{
        const s=__starMap,stays=[];let low=99;s.skipIntro();advance(1.2);
        // Twenty seconds at every world, as Orbit talks about it, at eight moments of the galaxy.
        for(let round=0;round<8;round++){
            s.home();advance(2.4);advance(40,.1);
            for(let i=0;i<s.list.length;i++){
                s.visit(i);advance(3.2);let near=9,where='';
                for(let n=0;n<40;n++){low=Math.min(low,advance(.5,1/60).low);for(const w of s.list)if(w!==s.list[i]){const d=s.camera.position.distanceTo(w.pos)/w.r;if(d<near)near=d,where=w.p.name}}
                stays.push([s.list[i].p.name,+near.toFixed(2),where]);
            }
        }
        // Five seconds round the hole at 20 frames a second, and at 120.
        const turned=[1/20,1/120].map(dt=>{
            s.home();advance(2.4);s.gaze();advance(8);advance(1,dt);const angle=()=>Math.atan2(s.camera.position.x,s.camera.position.z),from=angle();
            advance(5,dt);return Math.abs(Math.atan2(Math.sin(angle()-from),Math.cos(angle()-from)));
        });
        return{stays,turned,low};
    });
    // The air of a world ends at 1.16 of its radius.
    assert.equal(stays.length,120);
    for(const [name,near,other] of stays)assert.ok(near>1.2,`beside ${name} the camera came to ${near} of ${other}`);
    assert.ok(low>7.5,'the camera keeps out of the disk of the hole: '+low);
    assert.ok(turned[0]>.05&&Math.abs(turned[0]-turned[1])<.01,'turned '+turned);
});

test('The 3D Star Map follows a change of screen shape and of the motion setting, and gives its GPU back every time',async t=>{
    const p=await starMap(t);
    // Turned on its side, an untouched map glides back to show the whole galaxy; a view set by hand is left alone.
    const wide=await p.evaluate(()=>__starMap.camera.position.length());
    await p.setViewportSize({width:420,height:780});
    await p.waitForFunction(()=>{advance(.1);return !__starMap.flight&&__starMap.camera.position.length()>60});
    const tall=await p.evaluate(()=>__starMap.camera.position.length());
    assert.ok(tall>wide+15,'a tall screen stands further back: '+wide+' → '+tall);
    await p.mouse.move(60,700);
    await p.mouse.down();
    await p.mouse.move(120,690,{steps:3});
    await p.mouse.up();
    await p.evaluate(()=>advance(.2));
    await p.setViewportSize({width:900,height:560});
    await p.waitForFunction(()=>__starMap.renderer.domElement.clientWidth===900);
    const kept=await p.evaluate(()=>{advance(.3);return{far:__starMap.camera.position.length(),mode:__starMap.mode}});
    assert.equal(kept.mode,'map');
    assert.ok(Math.abs(kept.far-tall)<1,'a view turned by hand keeps its distance: '+kept.far);
    await p.close();

    // Reduced motion, switched on during the opening, ends it at once.
    const q=await visit(t,{viewport:{width:900,height:560},deviceScaleFactor:.3,reducedMotion:'no-preference'},'/?mapRenderer=webgl&mapInspect');
    q.setDefaultTimeout(40000);
    await q.addInitScript(()=>{
        // Every WebGL context the page makes.
        window.made=[];
        const real=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(kind,...rest){
            const context=real.call(this,kind,...rest);
            if(context&&/webgl/.test(kind)&&!window.made.includes(context))window.made.push(context);
            return context;
        };
    });
    await q.reload();
    await q.click('.hero [data-map]');
    await q.locator('.deep.opening').waitFor();
    await q.emulateMedia({reducedMotion:'reduce'});
    await q.waitForFunction(()=>window.__starMap&&!window.__starMap.opening);
    assert.equal(await q.locator('.deep.opening').count(),0);
    await q.emulateMedia({reducedMotion:'no-preference'});
    // Opened and closed five times, nothing of the scene is left: no canvas, no hook, and every context it made is lost.
    for(let n=0;n<5;n++){
        await q.click('.map-close');
        await q.waitForFunction(()=>!document.querySelector('.deep')&&!window.__starMap);
        await q.click('.hero [data-map]');
        await q.waitForFunction(()=>!!window.__starMap);
    }
    await q.click('.map-close');
    await q.waitForFunction(()=>!document.querySelector('.deep')&&!window.__starMap);
    const left=await q.evaluate(()=>{
        const gone=window.made.filter(c=>!c.canvas.isConnected);
        return{gone:gone.length,alive:gone.filter(c=>!c.isContextLost()).length,canvases:document.querySelectorAll('#atlas canvas').length};
    });
    assert.ok(left.gone>=6,'six scenes were made and removed: '+JSON.stringify(left));
    assert.equal(left.alive,0);
});

test('About stops drawing the workshop behind an open dialog and carries on when it closes',async t=>{
    const p=await visit(t,{reducedMotion:'no-preference'});
    p.setDefaultTimeout(40000);
    await p.addInitScript(()=>{
        window.draws=0;
        for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
            const real=WebGL2RenderingContext.prototype[name];
            WebGL2RenderingContext.prototype[name]=function(...args){if(this.canvas.closest?.('.workshop'))window.draws++;return real.apply(this,args)};
        }
    });
    await p.goto(origin+'/?workshopRenderer=webgl#about');
    await p.locator('.workshop.live canvas').waitFor();
    const drawn=async()=>{const from=await p.evaluate(()=>window.draws);await p.waitForTimeout(700);return await p.evaluate(()=>window.draws)-from};
    assert.ok(await drawn()>0,'the workshop is alive in view');
    await p.keyboard.press('m');
    await p.locator('#atlas[open]').waitFor();
    await p.waitForTimeout(300);
    assert.equal(await drawn(),0,'nothing is drawn behind the map');
    await p.keyboard.press('Escape');
    await p.locator('#atlas[open]').waitFor({state:'detached'}).catch(()=>{});
    await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
    assert.ok(await drawn()>0,'it carries on once the map has closed');
});

test('The 3D Star Map falls back to the chart when its scene cannot load',async t=>{
    const p=await visit(t,{},'/?mapRenderer=webgl');
    await p.route('**/space/galaxy.mjs',r=>r.abort());
    await p.click('.hero [data-map]');
    await p.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
    assert.equal(await p.locator('#atlas.galaxy').count(),0);
    await p.click('#atlas .forward');
    assert.equal(await p.innerText('.coordinates h3'),'ATHAR');
});

test('Orbit guides the 3D Star Map with the same commands',async t=>{
    const p=await visit(t,{viewport:{width:900,height:560},deviceScaleFactor:.3});
    p.setDefaultTimeout(40000);
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.goto(origin+'/demos/orbit/?renderer=2d&mapRenderer=webgl');
    const ask=async q=>{await p.locator('#ask').fill(q);await p.locator('#ask').press('Enter')};
    const name=()=>p.locator('.deep [data-ui=name]').textContent();
    // In AI Mode the same words are answered in place, with a way to the map.
    await ask('Show me projects built with Laravel');
    assert.equal(await p.innerText('#content h2'),'Laravel');
    await p.locator('#content button',{hasText:'Explore in Star Map'}).click();
    await p.locator('.deep [data-ui=stage] canvas').waitFor();
    assert.equal(await p.locator('.deep [data-ui=tech]').inputValue(),'Laravel');
    await ask('Next planet');
    assert.equal(await name(),'LifeOS');
    await ask('Take me to Sentinel AI');
    assert.equal(await name(),'Sentinel AI');
    assert.equal(await p.locator('#atlas').getAttribute('data-view'),'planet');
    await ask('Explore the black hole');
    assert.equal(await p.locator('#atlas').getAttribute('data-view'),'hole');
    await ask('Take me back to AI Mode');
    await p.locator('main #ask').waitFor();
    assert.equal(await p.locator('.deep').count(),0);
});

test('About answers each technology with real projects and opens them in Star Map',async t=>{
    const p=await visit(t,{},'/#about');
    const {projects}=await import('../demos/orbit/knowledge.mjs');
    const sprite=fs.readFileSync(path.join(root,'images/tech.svg'),'utf8');
    for(const use of await p.locator('#about use').evaluateAll(all=>all.map(u=>u.getAttribute('href')))){
        assert.ok(sprite.includes(`<symbol id="${use.split('#')[1]}"`),use);
    }
    // Every tile leads to a project or says where the skill comes from.
    for(const tile of await p.locator('.belt ul:not([aria-hidden]) button').all()){
        await tile.click();
        assert.equal(await tile.getAttribute('aria-pressed'),'true');
        const links=await p.locator('.proof a').count();
        assert.ok(links||await tile.getAttribute('data-note'),await tile.innerText());
        assert.ok(links<=projects.length);
    }
    await p.locator('.belt ul:not([aria-hidden]) button',{hasText:'Laravel'}).click();
    assert.deepEqual(await p.locator('.proof a').allTextContents(),['LifeOS','AutoSphere','Food Relay']);
    await p.click('.proof button');
    await p.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
    assert.deepEqual(await p.locator('.world:not(.dim)').allTextContents(),['LifeOS','AutoSphere','Food Relay']);
    await p.click('.map-close');
    await p.locator('#atlas').waitFor({state:'hidden'});
    assert.equal(await p.locator('.path li').count(),5);
});

test('About rolls its rows only while moving, and fits a phone',async t=>{
    const p=await visit(t,{viewport:{width:390,height:844},reducedMotion:'no-preference'},'/#about');
    await p.locator('.belt').first().scrollIntoViewIfNeeded();
    const x=()=>p.locator('.belt .track').first().evaluate(el=>el.getBoundingClientRect().x);
    const first=await x();
    await p.waitForFunction(from=>Math.abs(document.querySelector('.belt .track').getBoundingClientRect().x-from)>4,first);
    await p.evaluate(()=>document.documentElement.classList.add('paused'));
    assert.equal(await p.locator('.belt [aria-hidden=true] button:visible').count(),0);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});

test('AI-Guided Space Exploration accepts speech and text, follows filters and restores Orbit',async t=>{
    const p=await visit(t,{viewport:{width:390,height:844},hasTouch:true});
    await p.addInitScript(()=>{
        window.SpeechRecognition=class {
            start(){
                this.onstart();
                const result=Object.assign([{transcript:'Orbit, take me on a journey'}],{isFinal:true});
                this.onresult({resultIndex:0,results:[result]});
            }
            abort(){this.onend?.()}
        };
    });
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.click('#open-orbit');
    const f=p.frameLocator('#assistant iframe');
    await f.locator('#mic').click();
    await f.locator('#allow-mic').click();
    await f.locator('#atlas[open] .tour-switch[aria-pressed=true]').waitFor();
    const ask=async q=>{await f.locator('#ask').fill(q);await f.locator('#ask').press('Enter')};
    const matches=()=>f.locator('.world:not(.dim)').allTextContents();
    await f.locator('#status').getByText(/Fifteen projects/).waitFor();
    await ask('Show me projects built with Laravel');
    assert.deepEqual(await matches(),['LifeOS','AutoSphere','Food Relay']);
    assert.equal(await f.locator('.tour-switch').textContent(),'Start tour');
    await ask('Next planet');
    assert.equal(await f.locator('.coordinates h3').textContent(),'AutoSphere');
    await ask('Explore the black hole');
    assert.equal(await f.locator('#atlas').getAttribute('data-view'),'hole');
    await f.locator('.inspect').click();
    assert.equal(await f.locator('.coordinates h3').textContent(),'AutoSphere');
    await ask("Show me Walid’s AI projects");
    assert.deepEqual(await matches(),['NEXUS','ATHAR','DevBrain AI','Sentinel AI','NotebookCW']);
    await ask('Take me to Sentinel AI');
    assert.equal(await f.locator('.field-notes h3').textContent(),'Sentinel AI');
    assert.equal(await f.locator('#atlas').evaluate(m=>m.scrollWidth-m.clientWidth),0);
    await ask('Take me back to AI Mode');
    await f.locator('main #ask').waitFor();
    assert.equal(await f.locator('header #sound').textContent(),'Voice off');
    assert.equal(await f.locator('nav button:visible').count(),0);
    await ask('Open DevBrain AI');
    await f.locator('#content button').click();
    assert.equal(await f.locator('.field-notes h3').textContent(),'DevBrain AI');
    assert.equal(await f.locator('#atlas').count(),1);
    await ask('Where did he study?');
    await f.locator('main #ask').waitFor();
    assert.equal(await f.locator('#content h2').innerText(),'Education');
});

test('Guided tour follows the actual end of each recording and stops on a new command',async t=>{
    const p=await visit(t);
    await p.addInitScript(()=>{
        window.played=[];
        HTMLMediaElement.prototype.play=function(){
            window.track=this;
            window.played.push(this.src.split('/').pop());
            this.onplaying?.();
            return Promise.resolve();
        };
    });
    await p.goto(origin+'/demos/orbit/');
    await p.click('#journey');
    await p.waitForFunction(()=>window.played.at(-1)==='departure.mp3');
    await p.evaluate(()=>window.track.onended());
    await p.waitForFunction(()=>window.played.at(-1)==='nexus.mp3');
    const stopped=await p.evaluateHandle(()=>window.track.onended);
    await p.fill('#ask','Explore the black hole');
    await p.press('#ask','Enter');
    await p.evaluate(finish=>finish(),stopped);
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(()=>window.played.at(-1)),'horizon.mp3');
    await p.click('.map-close');
    await p.waitForFunction(()=>window.played.at(-1)==='return.mp3');
    const levels=(await import('../demos/orbit/levels.mjs')).default;
    for(const key of ['departure','return','connections','horizon','ai-route']){
        assert.ok(levels[key].length>20);
        assert.ok(fs.statSync(path.join(root,'demos/orbit/voice',key+'.mp3')).size>5000);
    }
});

// The words once stood one under the other here, over the map, and pushed the question bar off the screen.
test('What Orbit says on the Star Map stands in lines above its question bar, which keeps its place',async t=>{
    const {moments}=await import('../demos/orbit/words.mjs'),{projects}=await import('../demos/orbit/knowledge.mjs');
    for(const [kind,width,height] of [['webgl',1366,768],['webgl',390,780],['2d',1366,768],['2d',390,844],['2d',844,390]]){
        const where=kind+' '+width+'×'+height,p=await visit(t,{viewport:{width,height},deviceScaleFactor:kind==='webgl'?.3:1,reducedMotion:'no-preference'});
        p.setDefaultTimeout(40000);
        await p.addInitScript(()=>{sessionStorage.setItem('orbit:awake','1');localStorage.setItem('map:flown','1')});
        await p.addInitScript(heldVoice);
        await p.goto(origin+'/demos/orbit/?renderer=2d&mapRenderer='+kind);
        await p.waitForFunction(()=>document.body.dataset.phase==='awake');
        await p.click('#journey');
        await p.waitForFunction(()=>window.saying('departure')&&document.querySelector('#atlas')?.open);
        let place;
        const look=async(clip,second)=>{
            await p.evaluate(s=>{window.second=s},second);
            await p.waitForTimeout(kind==='webgl'?900:450);
            const seen=await p.evaluate(()=>{
                const box=r=>['left','top','right','bottom'].map(side=>Math.round(r[side])),line=document.getElementById('status'),spans=[...line.querySelectorAll('span')],words=spans.map(w=>w.getBoundingClientRect());
                // A word on its way in stands a little lower than its line.
                return{words:words.length,lines:new Set(spans.map(w=>w.offsetTop)).size,left:Math.min(...words.map(r=>r.left)),right:Math.max(...words.map(r=>r.right)),top:Math.min(...words.map(r=>r.top)),bottom:Math.max(...words.map(r=>r.bottom)),
                    bar:box(document.querySelector('.flight-deck form').getBoundingClientRect()),view:[innerWidth,innerHeight],said:line.textContent};
            }),why=where+' '+clip+' '+second+': '+JSON.stringify(seen);
            place??=[seen.bar[1],seen.bar[3]];
            assert.deepEqual([seen.bar[1],seen.bar[3]],place,'the bar moved: '+why);
            assert.ok(seen.bar[3]<=seen.view[1]&&seen.bar[0]>=0&&seen.bar[2]<=seen.view[0],'the bar is on the screen: '+why);
            assert.ok(seen.lines<=(width<460?3:2)&&seen.words>seen.lines*2,'words in lines: '+why);
            assert.ok(seen.bottom<=seen.bar[1]+1&&seen.left>=0&&seen.right<=seen.view[0]&&seen.top>0,'above the bar: '+why);
        };
        for(const second of [.4,2.2,4.4,6])await look('departure',second);
        await p.evaluate(()=>window.track.onended());
        await p.waitForFunction(()=>window.saying('nexus'));
        if(kind==='webgl')await p.waitForFunction(()=>document.querySelector('.deep').dataset.mode==='world');
        const beside=kind==='webgl'&&width>820,facts=()=>p.evaluate(()=>[...document.querySelectorAll('.deep [data-ui=facts] span.on')].map(s=>s.textContent));
        await look('nexus',1);
        if(kind==='webgl')assert.deepEqual(await facts(),[]);
        // Beside a world on a wide screen its facts come out one by one as they are named, clear of each other and of everything else.
        for(const [n,at] of moments(projects.find(p=>p.title==='NEXUS')).slice(2).entries()){await look('nexus',at+.2);assert.equal((await facts()).length,beside?n+1:0,where+' '+at)}
        if(!beside){await p.close();continue}
        assert.deepEqual(await facts(),['Whole tasks','Asks permission','Checks each step','Works offline']);
        await p.waitForTimeout(900);
        const boxes=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.deep [data-ui=facts] span'),document.querySelector('.deep .who'),document.querySelector('.deep [data-ui=panel]'),document.querySelector('#atlas .map-close,.deep [data-ui=close]'),document.getElementById('status')].filter(Boolean).map((e,i)=>{const r=e.getBoundingClientRect();return[i+' '+e.textContent.slice(0,16),[r.left,r.top,r.right,r.bottom].map(Math.round)]})));
        const all=Object.entries(boxes);
        all.forEach(([name,a],i)=>{
            assert.ok(a[0]>=0&&a[1]>=0&&a[2]<=width&&a[3]<=height,name+' '+a);
            for(const [other,b] of all.slice(i+1))assert.ok(a[2]<=b[0]||b[2]<=a[0]||a[3]<=b[1]||b[3]<=a[1],name+' lies over '+other+' '+JSON.stringify(boxes));
        });
        // They belong to the world on show, and go with it.
        await p.evaluate(()=>document.querySelector('.deep [data-ui=back]')?.click());
        await p.waitForFunction(()=>!document.querySelector('.deep [data-ui=facts] span'));
        await p.close();
    }
});

test('What the visitor does by hand in the guided map ends the tour, and Orbit falls silent',async t=>{
    const p=await visit(t,{viewport:{width:1000,height:600},deviceScaleFactor:.3,reducedMotion:'no-preference'});
    p.setDefaultTimeout(40000);
    await p.addInitScript(()=>{sessionStorage.setItem('orbit:awake','1');localStorage.setItem('map:flown','1')});
    await p.addInitScript(heldVoice);
    await p.goto(origin+'/demos/orbit/?renderer=2d&mapRenderer=webgl');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await p.click('#journey');
    const state=()=>p.evaluate(()=>[document.querySelector('.deep').dataset.mode,document.querySelector('.tour-switch').textContent,document.getElementById('status').textContent]);
    const mode=name=>p.waitForFunction(name=>document.querySelector('.deep')?.dataset.mode===name,name);
    const begin=async()=>{await p.waitForFunction(()=>window.saying('departure')&&document.querySelector('.deep canvas'));return p.evaluateHandle(()=>window.track.onended)};
    // Before, the tour went on by itself and took the visitor out of the ship.
    let ended=await begin();
    await p.locator('.deep [data-ui=fly]').click();
    assert.deepEqual(await state(),['pilot','Start tour','The ship is yours · Name a world and Orbit takes you there']);
    await p.evaluate(ended=>ended(),ended);
    await p.waitForTimeout(700);
    assert.equal((await state())[0],'pilot');
    await p.locator('.deep [data-ui=leave]').click();
    await mode('map');
    assert.equal((await state())[2],'Select a planet or ask Orbit');
    // The same beside a world: back to the galaxy, and no next stop.
    await p.click('.tour-switch');
    await p.evaluate(ended=>ended(),await (ended=await begin(),ended));
    await p.waitForFunction(()=>window.saying('nexus'));
    await mode('world');
    ended=await p.evaluateHandle(()=>window.track.onended);
    await p.locator('.deep [data-ui=back]').click();
    assert.deepEqual(await state(),['map','Start tour','Select a planet or ask Orbit']);
    await p.evaluate(ended=>ended(),ended);
    await p.waitForTimeout(700);
    assert.equal((await state())[0],'map');
    // A jump brings the visitor to another world, which Orbit then presents.
    await p.locator('.deep [data-ui=dive]').click();
    assert.deepEqual((await state()).slice(0,2),['fall','Start tour']);
    assert.equal((await state())[2],'');
});

for(const [size,width,height] of [['desktop',1366,768],['phone',390,844]]){
    test('Star Map screenshot on '+size,async t=>{
        const p=await visit(t,{viewport:{width,height},hasTouch:size==='phone'});
        await p.click('.hero [data-map]');
        await p.mouse.move(0,0);
        await p.waitForFunction(()=>!!document.querySelector('.world')?.style.transform);
        await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#atlas img')].map(i=>i.decode()))});
        await p.locator('#system canvas[data-galaxy]').waitFor();
        await compareOrbitScreen(p,'star-map-'+size);
    });
}

test('Animated journey waits for its first sky, suspends Orbit and releases the map on return',async t=>{
    const p=await visit(t,{viewport:{width:960,height:620},reducedMotion:'no-preference'});
    await p.evaluate(()=>{
        localStorage.setItem('orbit:muted','true');
        sessionStorage.setItem('orbit:awake','1');
    });
    await p.goto(origin+'/demos/orbit/?renderer=2d');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake');
    await p.evaluate(()=>{
        const clear=CanvasRenderingContext2D.prototype.clearRect;
        window.mapFrames=window.brainFrames=0;
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(...args){
            if(this.canvas.parentElement?.id==='sky')window.brainFrames++;
            return draw.apply(this,args);
        };
        CanvasRenderingContext2D.prototype.clearRect=function(...args){
            if(this.canvas.parentElement?.id==='system')window.mapFrames++;
            return clear.apply(this,args);
        };
    });
    let release;
    const pending=new Promise(resolve=>{release=resolve});
    await p.route('**/planets.js',async r=>{await pending;await r.fallback()});
    await p.click('#journey');
    try{
        await p.waitForFunction(()=>document.querySelector('#atlas.boarding')?.open);
        assert.equal(await p.locator('#atlas').evaluate(m=>getComputedStyle(m).opacity),'0');
    }finally{release()}
    await p.waitForFunction(()=>window.mapFrames>=3);
    const start=await p.evaluate(()=>window.brainFrames);
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(()=>window.brainFrames),start);
    await p.click('.map-close');
    await p.waitForFunction(n=>window.brainFrames>n,start);
    const frames=await p.evaluate(()=>window.mapFrames);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(()=>window.mapFrames),frames);
    assert.equal(await p.locator('#system canvas').evaluate(c=>c.width),1);
});
test('Orbit meets an error with a coral flare that fades, and a calm scene only with the tint',async t=>{
    const p=await visit(t,{deviceScaleFactor:.3,reducedMotion:'no-preference'});
    await p.evaluate(()=>localStorage.setItem('orbit:muted','true'));
    await p.route('https://api.github.com/**',route=>route.abort());
    const rings=()=>p.evaluate(()=>{
        const u=window.__orbitGL.stage.scene.getObjectByName('rings').material.uniforms;
        return {flash:u.uFlash.value,tint:'#'+u.uMood.value.getHexString(),weight:u.uMoodWeight.value};
    });
    const fail=async()=>{
        await p.click('#stats');
        await p.waitForFunction(()=>document.body.dataset.state==='error',null,{timeout:8000});
        return Date.now();
    };
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>document.body.dataset.phase==='awake',null,{timeout:30000});
    await fail();
    // The flare peaks on the first frames after the error and has faded by 400 ms.
    const flare=await p.evaluate(()=>new Promise(resolve=>{
        const u=window.__orbitGL.stage.scene.getObjectByName('rings').material.uniforms,start=performance.now();
        let peak=0;
        (function watch(){peak=Math.max(peak,u.uFlash.value);performance.now()-start<400?requestAnimationFrame(watch):resolve(peak)})();
    }));
    const first=await rings();
    assert.ok(flare>.25,'the rings flare at the error: '+flare);
    assert.deepEqual([first.tint,first.weight>.8],['#ff9988',true]);
    await p.waitForTimeout(1600);
    const later=await rings();
    assert.ok(later.flash<.05,'the flare fades: '+later.flash);
    assert.equal(later.tint,'#ff9988');
    // Reduced motion, played anyway: the tint, without the flare.
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(origin+'/demos/orbit/?renderer=webgl&glprofile');
    await p.waitForFunction(()=>window.__orbitGL&&'ready' in document.getElementById('sky').dataset,null,{timeout:30000});
    await p.click('#motion');
    await fail();
    await p.waitForTimeout(400);
    const calm=await rings();
    assert.equal(calm.flash,0);
    assert.equal(calm.tint,'#ff9988');
});

// Leaving AI Mode: the interface folds away, the topic
// tags fade, the network falls into the core, which leaves a point of light that
// flares and goes out. Deep space does not fall in.
for(const renderer of ['webgl','2d'])test('Leaving Orbit implodes the network into a point of light in '+(renderer==='2d'?'Canvas 2D':'WebGL2'),async t=>{
    const p=await visit(t,{viewport:{width:1366,height:768},reducedMotion:'no-preference'});
    if(renderer==='2d')await p.addInitScript(()=>{
        if(!location.pathname.startsWith('/demos/orbit/'))return;
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:original.call(this,type,...rest)};
    });
    await p.evaluate(()=>{localStorage.setItem('orbit:muted','true');window.closing=[]});
    await p.click('#open-orbit');
    // ?glprofile is how a test reaches the WebGL stage; the portfolio opens Orbit without it.
    await p.evaluate(()=>{document.querySelector('#assistant iframe').src='/demos/orbit/?glprofile'});
    const f=p.frameLocator('#assistant iframe');
    await f.locator('body[data-phase=awake]').waitFor({timeout:30000});
    await f.locator('#sky[data-ready]').waitFor({timeout:30000});
    const drawn=await f.locator('#sky').getAttribute('data-renderer');
    if(renderer==='webgl'&&drawn!=='webgl')return t.skip('this browser renders WebGL2 in software, so Orbit draws in 2D');
    assert.equal(drawn,renderer);
    await askOrbit(f,'Where did he work?');
    await p.waitForTimeout(1500);
    const frame=p.frames().find(x=>x.url().includes('/demos/orbit/'));
    // Orbit reports each frame to the portfolio, which outlives it.
    const open=await frame.evaluate(()=>{
        const log=parent.closing,ui=document.querySelector('.console');
        const stage=window.__orbitGL?.stage;
        if(stage){
            const render=stage.render.bind(stage);
            stage.render=view=>{
                const drawn=render(view);
                if(view.leaving){
                    log.push({at:performance.now(),ui:+getComputedStyle(ui).opacity,
                        focal:stage.camera.projectionMatrix.elements[0]*view.W/2,
                        distant:stage.distant.projection.elements[0]*view.W/2,
                        flash:view.flash,point:stage.hud.getObjectByName('point').material.opacity,
                        labels:document.querySelectorAll('#marks>*').length});
                }
                return drawn;
            };
            return stage.camera.projectionMatrix.elements[0]*stage.width/2;
        }
        // In 2D the point of light is the one 256-pixel sprite drawn additively.
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(image,x,y,w,h){
            if(image.width===256&&this.globalCompositeOperation==='lighter')
                log.push({at:performance.now(),ui:+getComputedStyle(ui).opacity,point:this.globalAlpha,x:x+w/2,y:y+h/2});
            return draw.apply(this,arguments);
        };
        return null;
    });
    await f.locator('#exit').click();
    await p.locator('#assistant').waitFor({state:'hidden',timeout:5000});
    const log=await p.evaluate(()=>window.closing);
    assert.ok(log.length>=3,'frames recorded while leaving: '+log.length);
    // The point flares, with the interface already gone.
    const peak=log.reduce((a,b)=>b.point>a.point?b:a);
    assert.ok(peak.point>.5,'the point of light reaches '+peak.point);
    assert.ok(peak.ui<.1,'the interface has folded away: '+peak.ui);
    if(renderer==='2d'){
        assert.ok(peak.x>1366*.2&&peak.x<1366*.8&&peak.y>768*.3&&peak.y<768*.65,'the point is at the core: '+[peak.x,peak.y]);
        return;
    }
    assert.ok(log.length>=8,'frames while leaving: '+log.length);
    // The labels around the core are gone before it flares.
    assert.equal(peak.labels,0);
    // The network falls toward the core: its view shrinks to a few percent,
    // and the point flares once it is below a third. Deep space stays.
    const smallest=Math.min(...log.map(f=>f.focal));
    assert.ok(smallest<open*.06,'the view shrank to '+(smallest/open*100).toFixed(1)+'%');
    assert.ok(peak.focal<open*.3,'the point flares when the network is at '+(peak.focal/open*100).toFixed(1)+'%');
    for(const f of log)assert.ok(Math.abs(f.distant/open-1)<.01,'deep space moved: '+f.distant/open);
    assert.ok(Math.max(...log.map(f=>f.flash))>.5);
    assert.equal(log.at(-1).point,0);
    const took=log.at(-1).at-log[0].at;
    assert.ok(took>350&&took<700,'the collapse took '+Math.round(took)+' ms');
});

// The hero's WC emblem turns 3D on a hardware GPU: the mark is extruded at
// the heart of the reactor, which keeps every rail, the flat mark fades beneath
// it, and the emblem leaves as the visitor scrolls into the work. A software
// renderer keeps the flat emblem and never downloads three.js on the homepage.
test('the 3D emblem takes the reactor over rail by rail and hands it back as the visitor scrolls',async t=>{
    const p=await visit(t,{viewport:{width:900,height:640},reducedMotion:'no-preference'});
    // Let the scene run on this machine, whatever draws it.
    await p.route('**/js/gpu.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export const hardware=()=>true;'}));
    await p.reload();
    await p.waitForFunction(()=>document.documentElement.classList.contains('emblem')&&state.emblem>.99,null,{timeout:30000});
    // Both place their rails with the same lines, so nothing jumps between them.
    const shared=await p.evaluate(()=>window.reactorRail);
    assert.match(shared,/vec3 rail\(float band, float r, float u\)/);
    for(const file of ['js/reactor.js','js/emblem-rings.mjs'])assert.ok(fs.readFileSync(path.join(root,file),'utf8').includes('${window.reactorRail}'),file);
    // Scrolling into the work fades the emblem out, and the sky draws its reactor again.
    await p.evaluate(()=>scrollTo({top:innerHeight*.2,behavior:'instant'}));
    await p.waitForFunction(()=>state.journey>.15&&state.emblem===0,null,{timeout:10000});
    assert.equal(await p.locator('#emblem').evaluate(canvas=>canvas.style.visibility),'hidden');
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await p.waitForFunction(()=>state.emblem>.99,null,{timeout:10000});
});

test('the hero emblem turns 3D on a hardware GPU and stays flat on a software renderer',async t=>{
    const p=await visit(t,{viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    const gpu=await p.evaluate(()=>{
        const gl=document.createElement('canvas').getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info');
        return gl?String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)):'none';
    });
    if(/swiftshader|llvmpipe|none/i.test(gpu))return t.skip('this browser renders WebGL2 in software');
    await p.waitForFunction(()=>document.documentElement.classList.contains('emblem'),null,{timeout:20000});
    const canvas=p.locator('#emblem');
    assert.equal(await canvas.getAttribute('aria-hidden'),'true');
    await p.waitForFunction(()=>Number(getComputedStyle(document.getElementById('emblem')).opacity)>.95,null,{timeout:5000});
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('.portal'),'::after').opacity==='0',null,{timeout:5000});
    // The portal stays the link to the work, above the emblem.
    assert.ok(await p.locator('.portal').evaluate(portal=>{
        const {x,y,width,height}=portal.getBoundingClientRect();
        return document.elementFromPoint(x+width/2,y+height/2).closest('.portal')===portal;
    }));
    // Its canvas covers only the lens, centred on it.
    const box=await p.evaluate(()=>{
        const a=document.getElementById('emblem').getBoundingClientRect(),b=document.querySelector('.portal').getBoundingClientRect();
        return {dx:a.x+a.width/2-(b.x+b.width/2),dy:a.y+a.height/2-(b.y+b.height/2),share:a.width*a.height/(innerWidth*innerHeight)};
    });
    assert.ok(Math.abs(box.dx)<1.5&&Math.abs(box.dy)<1.5&&box.share<.4,JSON.stringify(box));
    await p.evaluate(()=>document.getElementById('devbrain-ai').scrollIntoView());
    await p.waitForFunction(()=>getComputedStyle(document.getElementById('emblem')).visibility==='hidden');
    const software=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try{
        const page=await software.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        await serve(page);
        await page.goto(origin+'/');
        await page.locator('#cosmos').waitFor({state:'visible',timeout:30000});
        await page.waitForTimeout(2500);
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('emblem')),false);
        assert.equal(await page.locator('#emblem').count(),0);
        const scripts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname));
        assert.deepEqual(scripts.filter(path=>path.includes('/three/')||path.includes('emblem-scene')),[]);
        assert.ok(await page.locator('.portal').evaluate(portal=>getComputedStyle(portal,'::after').opacity!=='0'));
        assert.deepEqual(errors,[]);
    }finally{await software.close()}
});

// The stars, the station and the meteors are drawn on the graphics card, and on
// a 2D canvas where there is none or while it is lost. Both do the same sum.
test('the stars look the same from the graphics card as from the 2D canvas, which steps in when the card is lost',async t=>{
    const p=await visit(t,{viewport:{width:900,height:640}});
    assert.ok(await p.evaluate(()=>!starlight&&!document.querySelector('#dust').hidden),'without a graphics card the 2D canvas keeps them');
    await p.route('**/js/gpu.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export const hardware=()=>true;'}));
    await p.reload();
    await p.waitForFunction(()=>starlight?.ready,null,{timeout:30000});
    // Nothing else on show, and the scene stands still, so both draw one moment. The station is not beside the lens.
    await p.addStyleTag({content:'body>:not(.sky),.sky>:not(#stars,#dust){visibility:hidden!important}'});
    const picture=async()=>{
        await p.evaluate(()=>{state.probeTime=2;schedule();return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))});
        return (await p.screenshot()).toString('base64');
    };
    const card=await picture();
    assert.ok(await p.locator('#dust').isHidden(),'the 2D canvas is out of the way');
    await p.evaluate(()=>{window.lost=document.querySelector('#stars').getContext('webgl2').getExtension('WEBGL_lose_context');lost.loseContext()});
    await p.waitForFunction(()=>!starlight.ready);
    const sheet=await picture();
    assert.ok(await p.locator('#dust').isVisible()&&await p.locator('#stars').isHidden());
    const {off,far,light}=await p.evaluate(async images=>{
        const [a,b]=await Promise.all(images.map(async data=>{
            const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
            const c=new OffscreenCanvas(img.width,img.height).getContext('2d');c.drawImage(img,0,0);
            return c.getImageData(0,0,img.width,img.height).data;
        }));
        let off=0,far=0,x=0,y=0;
        for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i]);off+=d;far+=d>90;x+=a[i];y+=b[i]}
        return {off:off/a.length*4,far:far/a.length*4,light:x/y};
    },[card,sheet]);
    assert.ok(off<.6&&far<.0006&&Math.abs(light-1)<.06,JSON.stringify({off,far,light}));
    await p.evaluate(()=>lost.restoreContext());
    await p.waitForFunction(()=>starlight.ready,null,{timeout:30000});
    await picture();
    assert.ok(await p.locator('#dust').isHidden()&&await p.locator('#stars').isVisible());
});

test('the homepage draws fewer pixels on a screen that falls behind and takes them back once it keeps up',async t=>{
    const p=await visit(t);
    await p.waitForFunction(()=>pace);
    // Frames of so many milliseconds, for so many seconds.
    const frames=(ms,seconds)=>p.evaluate(([ms,seconds])=>{settled=0;last=1;for(let i=0;i<seconds*1000/ms;i++)judge(ms);return [state.budget,state.sharp]},[ms,seconds]);
    assert.deepEqual(await frames(16.7,10),[1250000,1]);
    const [slow,sharp]=await frames(60,10);
    assert.ok(slow<700000&&sharp>=.5,slow+' at '+sharp);
    assert.deepEqual(await frames(16.7,30),[1250000,1]);
    // A phone draws every other frame of its screen, so 33 ms is on time there.
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>state.width===390);
    assert.deepEqual(await frames(33.4,20),[610000,1]);
});

test('phones and small laptops get pictures cut to size, and every cut is up to date',async t=>{
    const {cards,origin:stamp}=require('../tools/cards.cjs'),folder=path.join(__dirname,'../images/cards');
    const made=JSON.parse(fs.readFileSync(path.join(folder,'sources.json'),'utf8')),list=cards();
    for(const card of list)assert.equal(made[card.name],stamp(card),card.name+' is out of date: run node tools/cards.cjs');
    assert.deepEqual(fs.readdirSync(folder).sort(),[...list.map(card=>card.name+'.webp'),'sources.json'].sort());
    // Which file each picture took: the name of a cut, or `whole`.
    const taken=async options=>{
        const p=await visit(t,options);
        return p.evaluate(async()=>{
            const all={};
            for(const [part,selector] of Object.entries({tab:'.modules img',scene:'.display img',cover:'.window img',phone:'.cover .phone img'}))
                for(const img of document.querySelectorAll(selector)){
                    img.loading='eager';await img.decode();
                    const slug=(img.closest('a[data-entry]')?.dataset.entry||img.closest('article').id).replace(/^(info|card)-/,'');
                    (all[slug]??={})[part]=img.currentSrc.match(/images\/cards\/(.+)\.webp$/)?.[1].replace(slug,'cut')||'whole';
                }
            return all;
        });
    };
    const small=await taken({viewport:{width:360,height:800},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    assert.deepEqual(small.nexus,{tab:'cut',scene:'cut-cover',cover:'whole',phone:'cut-phone'});
    // Its scene enlarges a part of the screenshot.
    assert.deepEqual(small['devbrain-ai'],{tab:'cut',scene:'whole',cover:'whole',phone:'cut-phone'});
    const laptop=await taken({viewport:{width:1366,height:768}});
    assert.deepEqual(laptop.athar,{tab:'cut-cover',scene:'cut-cover',cover:'cut-cover',phone:'cut-phone'});
    assert.equal(laptop.genesis.cover,'whole','a cover that enlarges a part keeps the whole file');
    const sharp=await taken({viewport:{width:1440,height:900},deviceScaleFactor:2});
    assert.deepEqual(sharp.lifeos,{tab:'whole',scene:'whole',cover:'whole',phone:'cut-phone'});
    // The desk's picture waits until the visitor comes near.
    assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/<figure class="workshop"><img src="[^"]+" [^>]*loading="lazy"/);
});

test('ATHAR shows its pictures and its code, and neither map gives it a live demo', async t => {
    const p = await visit(t, {viewport:{width:1366,height:768}}, '/#archive');
    const actions = p.locator('#card-athar > .actions a');
    assert.deepEqual(await actions.allTextContents(), ['Case study','GitHub']);
    assert.deepEqual(await p.locator('#athar .actions a').allTextContents(), ['Case study','GitHub']);
    // The homepage reads its projects from the index, Orbit from the file that the build writes.
    await p.click('.hero [data-map]');
    await p.locator('.world[aria-label=ATHAR]').click();
    await p.click('.inspect');
    assert.equal(await p.innerText('.field-notes h3'), 'ATHAR');
    assert.deepEqual(await p.locator('.field-notes a').allTextContents(), ['Case study','GitHub']);
    const {destinations} = JSON.parse(fs.readFileSync(path.join(root,'demos/orbit/expedition.json'),'utf8'));
    assert.equal(destinations.find(d => d.slug === 'athar').live, undefined);
    assert.equal(destinations.filter(d => d.live).length, 6);
});

test('AMAN opens from its case page, explains a risky SMS and keeps the text local', async t => {
    const p = await visit(t, {viewport:{width:390,height:844}}, '/projects/aman/');
    await p.click('.case-head [href="/demos/aman/"]');
    await p.locator('.field textarea').waitFor();
    await p.waitForLoadState('networkidle');
    const requests = [];
    p.on('request', r => requests.push(r.url()));
    await p.click('.samples button:first-of-type');
    await p.click('.scan .primary');
    assert.equal(await p.innerText('.verdict h2'), 'High risk');
    assert.equal(await p.innerText('.hosts code'), 'parcel.example');
    assert.deepEqual(requests, []);
    await p.selectOption('.language select','1');
    await p.locator('html[dir=rtl]').waitFor({state:'attached'});
    assert.equal(await p.innerText('.verdict h2'), 'الخطر كبير');
});
