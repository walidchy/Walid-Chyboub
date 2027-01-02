// Refresh the live copy of Assas's trial page, its gallery and its preview from a local checkout.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const demo = path.join(root, 'demos/assas');
const images = path.join(root, 'images/galleries/assas');
const site = process.argv[2] && path.resolve(process.argv[2], 'web/public');
const screens = process.argv[2] && path.resolve(process.argv[2], 'docs/screens');
const types = {html:'text/html', css:'text/css', js:'text/javascript', json:'application/json', svg:'image/svg+xml', png:'image/png', woff2:'font/woff2', txt:'text/plain'};

// The trial is a page of the Assas site. Here it stands alone, so its addresses become relative.
const pages = ['index.html', 'try.css', 'try.js', 'rules.js', 'words.js', 'scenes.js', 'questions.json'];
const shared = ['icon.svg', 'icon.png', 'share.png', ...fs.existsSync(path.join(site || '', 'fonts')) ? fs.readdirSync(path.join(site, 'fonts')).map(name => 'fonts/'+name) : []];
const alone = html => html.replaceAll('"/try/', '"').replaceAll('"/fonts/', '"fonts/').replaceAll('"/share.png"', '"https://walidchyboub.com/demos/assas/share.png"')
    .replaceAll(/"\/(icon\.(?:svg|png))"/g, '"$1"').replace('class="brand" href="/"', 'class="brand" href="./"');

function copy() {
    fs.rmSync(demo, {recursive:true, force:true});
    fs.mkdirSync(path.join(demo, 'fonts'), {recursive:true});
    for (const file of pages) fs.copyFileSync(path.join(site, 'try', file), path.join(demo, file));
    for (const file of shared) fs.copyFileSync(path.join(site, file), path.join(demo, file));
    const page = alone(fs.readFileSync(path.join(demo, 'index.html'), 'utf8'));
    if (/(?:href|src)="\//.test(page)) throw Error('The trial page still asks for a file of the Assas site');
    fs.writeFileSync(path.join(demo, 'index.html'), page);
}

// A few of the real screens of the Android app side by side, in the alley of its guard.
const wall = names => `<!DOCTYPE html><meta charset="utf-8"><style>
    body { margin:0; width:1440px; height:900px; display:flex; align-items:center; justify-content:center; gap:28px; background:radial-gradient(circle at 50% 46%,#3a2260,#1b1036 62%); overflow:hidden }
    body::after { content:''; position:absolute; inset:auto 0 0; height:150px; z-index:-1; background:linear-gradient(#8a3a26 0 62%,#6f2b1d 62%) }
    img { width:${names.length > 3 ? 286 : 318}px; border:9px solid #0b0618; border-radius:38px; box-shadow:0 30px 60px #0b061899 }
    img:nth-child(odd) { translate:0 -18px } img:nth-child(even) { translate:0 18px }</style>`
    + names.map(name => `<img src="/screens/${name}.png">`).join('');

async function pictures() {
    fs.mkdirSync(images, {recursive:true});
    const walls = {'/app':wall(['guard-1-intro','guard-2-maths','guard-6-passed','guard-9-night']), '/parents':wall(['parent-3-home','parent-4-rules','parent-5-report'])};
    const server = http.createServer((req, res) => {
        const at = new URL(req.url, 'http://x').pathname;
        if (walls[at]) return res.writeHead(200, {'Content-Type':'text/html'}).end(walls[at]);
        const file = at.startsWith('/screens/') ? path.join(screens, path.basename(at)) : path.join(at.startsWith('/site/') ? site : demo, at.replace('/site/', '/').replace(/\/$/, '/index.html'));
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
        res.writeHead(200, {'Content-Type':types[path.extname(file).slice(1)] || 'application/octet-stream'}).end(fs.readFileSync(file));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:'+server.address().port;
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    const encoder = await browser.newPage();
    async function save(key, png, quality = .88) {
        const write = async (file, width, q) => fs.writeFileSync(file, Buffer.from(await encoder.evaluate(async ([data, width, q]) => {
            const image = new Image(); image.src = 'data:image/png;base64,'+data; await image.decode();
            const canvas = document.createElement('canvas'), by = width/image.width; canvas.width = width; canvas.height = Math.round(image.height*by);
            const pen = canvas.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(image, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/webp', q).split(',')[1];
        }, [png.toString('base64'), width, q]), 'base64'));
        const wide = key !== 'phone';
        await write(path.join(images, key+'.webp'), wide ? 1440 : 780, quality);
        await write(path.join(images, key+'-thumb.webp'), wide ? 186 : 88, .8);
        if (key === 'door') await write(path.join(root, 'images/previews/assas.webp'), 800, .86);
    }
    try {
        const visit = async address => {
            const page = await browser.newPage({viewport:{width:1440,height:900}, reducedMotion:'reduce', locale:'en'});
            await page.goto(origin+address, {waitUntil:'networkidle'});
            await page.evaluate(() => document.fonts.ready);
            return page;
        };
        const still = async (page, key) => { await page.mouse.move(1, 1); await page.waitForTimeout(700); await save(key, await page.screenshot()); };

        // The child's side of the trial: the door, a question, an answer that was wrong, then the night.
        const trial = await visit('/?lang=en');
        await trial.click('[data-app=cat]');
        await trial.waitForSelector('[data-act=start]');
        await still(trial, 'door');
        await trial.click('[data-act=start]');
        await trial.waitForSelector('.choices button');
        const right = await trial.evaluate(async () => {
            const asked = document.querySelector('.ask').textContent.trim(), sum = /^(\d+) ([×÷+−]) (\d+) = \?$/.exec(asked);
            if (sum) { const [a, b] = [+sum[1], +sum[3]]; return String({'×':a*b, '÷':a/b, '+':a+b, '−':a-b}[sum[2]]); }
            return Object.values(await (await fetch('questions.json')).json()).flat().find(item => item.q === asked).choices[0];
        });
        for (const button of await trial.$$('.choices button')) if ((await button.textContent()) !== right) { await button.click(); break; }
        await still(trial, 'question');
        await trial.close();
        const night = await visit('/?lang=en');
        await night.click('#bedtime');
        await night.click('[data-app=clips]');
        await still(night, 'night');
        await night.close();

        for (const key of ['app', 'parents']) { const page = await visit('/'+key); await still(page, key); await page.close(); }
        await save('phone', fs.readFileSync(path.join(screens, 'android-14-question.png')));
    } finally { await browser.close(); server.close(); }
}

if (!site || !pages.every(file => fs.existsSync(path.join(site, 'try', file)))) throw Error('Usage: node tools/assas.cjs <path-to-assas>');
copy();
pictures().then(() => console.log('Copied the trial to demos/assas and took the pictures of its gallery.'));
