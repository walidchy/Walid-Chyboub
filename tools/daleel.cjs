// Refresh the live copy of Daleel, its gallery and its preview from a local checkout.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const demo = path.join(root, 'demos/daleel');
const images = path.join(root, 'images/galleries/daleel');
const files = ['index.html', 'style.css', 'app.js', 'doors.js', 'guides.js', 'services.js', 'tools.js', 'planner.js', 'key.js', 'qrcode.js', 'transfer.js', 'counter.js', 'letters.js', 'sw.js', 'mark.svg', 'favicon.ico', 'apple-touch-icon.png',
    'icon-192.png', 'icon-512.png', 'site.webmanifest', 'share.jpg', 'fonts/alexandria-latin.woff2',
    'fonts/alexandria-arabic.woff2', 'fonts/readex-latin.woff2', 'fonts/readex-arabic.woff2'];
const types = {html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml', woff2:'font/woff2'};

// What the visitor of each picture has already ticked.
const started = {'first-adult':['form','identity'], train:['route','time','ticket'], concours:['posting']};
const renewal = {...started, 'renew-adult':['form','identity','previous']};
const frames = {
    directory: {},
    checklist: {guide:'passport', kind:'renew', lists:renewal},
    darija: {guide:'passport', kind:'renew', lists:renewal, lang:'ary', counter:true},
    mobile: {guide:'passport', kind:'renew', lists:renewal, lang:'ary', phone:true},
    jobs: {folder:true, lists:{...started, rnp:['household','prerequest']}},
    train: {guide:'train', lang:'ary'},
    night: {guide:'telecom', letter:true, night:true},
    street: {lists:{...started, 'first-adult':['form','identity','photo'], chikaya:['facts'], consulat:['locate','request','visit']},
        lang:'ary', night:true, keyFinder:true}
};

async function refresh(source) {
    if (!source) throw Error('Usage: node tools/daleel.cjs <path-to-Daleel>');
    if (!files.every(file => fs.existsSync(path.join(source, file)))) throw Error('Incomplete Daleel source directory');
    fs.rmSync(demo, {recursive:true, force:true});
    for (const file of files) {
        fs.mkdirSync(path.dirname(path.join(demo, file)), {recursive:true});
        fs.copyFileSync(path.join(source, file), path.join(demo, file));
    }
    fs.mkdirSync(images, {recursive:true});

    const server = http.createServer((req, res) => {
        const file = req.url === '/' ? 'index.html' : req.url.slice(1);
        if (!files.includes(file)) return res.writeHead(404).end();
        res.writeHead(200, {'Content-Type':types[path.extname(file).slice(1)] || 'application/octet-stream'});
        res.end(fs.readFileSync(path.join(demo, file)));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    try {
        for (const [key, {guide = '', kind = 'first', lang = 'fr', lists = started, night, phone, folder, letter, keyFinder, counter}] of Object.entries(frames)) {
            const context = await browser.newContext({
                reducedMotion:'reduce', colorScheme:night ? 'dark' : 'light', serviceWorkers:'block',
                viewport:phone ? {width:390,height:844} : {width:1440,height:900}, deviceScaleFactor:phone ? 2 : 1
            });
            const state = {kind, guardian:'adult', lang, checked:[], lists,
                plan:folder ? ['rnp','rsu','aides'] : []};
            await context.addInitScript(value => localStorage.setItem('daleel.passport.v1', value), JSON.stringify(state));
            const page = await context.newPage();
            await page.goto('http://127.0.0.1:'+server.address().port+'/#'+guide);
            await page.waitForSelector(guide ? '#items input' : '#cards .tile', {timeout:5000});
            if (folder) await page.click('#folder');
            if (letter) {
                await page.click('#writer summary');
                await page.fill('#draft-facts','Ma connexion a été interrompue trois fois cette semaine.');
                await page.fill('#draft-goal','Je souhaite un rétablissement du service et une vérification de la facture.');
                await page.locator('#writer').evaluate(el => el.scrollIntoView());
            }
            if (counter) await page.click('#show-counter');
            if (keyFinder) {
                await page.click('#unlock');
                await page.click('#key-list [value=lost]');
                await page.check('#key-list [value=opposition]');
                await page.check('#key-list [value=perte]');
                await page.click('#key-next');
            }
            await page.evaluate(() => document.fonts.ready);
            const session = await context.newCDPSession(page);
            const {width, height} = await page.evaluate(() => ({
                width:innerWidth, height:innerWidth < 600 ? document.documentElement.scrollHeight : innerHeight
            }));
            const save = async (file, scale, quality) => {
                const {data} = await session.send('Page.captureScreenshot', {
                    format:'webp', quality, captureBeyondViewport:true, clip:{x:0,y:0,width,height,scale}
                });
                fs.writeFileSync(file, Buffer.from(data,'base64'));
            };
            await save(path.join(images,key+'.webp'), phone ? 2 : 1, 88);
            await save(path.join(images,key+'-thumb.webp'), (phone ? 88 : 186)/width, 80);
            if (key === 'directory') await save(path.join(root,'images/previews/daleel.webp'), 800/width, 86);
            await context.close();
        }
    } finally {
        await browser.close();
        server.close();
    }
}

refresh(process.argv[2]).catch(error => { console.error(error); process.exitCode=1; });
