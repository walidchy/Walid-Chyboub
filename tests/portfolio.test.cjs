// Run with Node and playwright-core installed. CHROMIUM_PATH can point to a local browser.
// node --test tests/portfolio.test.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright-core');
const origin = 'https://portfolio.test';
const root = path.resolve(__dirname, '..');
let browser;

before(async () => {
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
        const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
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

test('project filters, keyboard navigation and all full-resolution images', async t => {
    const p = await visit(t);
    await p.click('header [href="#archive"]');
    for (const [filter, count] of [['live',2], ['ai',4], ['all',9]]) {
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
    assert.equal(total, 37);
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
