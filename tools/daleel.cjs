// Refresh the standalone demo and gallery from a local Daleel checkout.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const demo = path.join(root, 'demos/daleel');
const images = path.join(root, 'images/galleries/daleel');
const files = ['index.html', 'style.css', 'app.js', 'sw.js', 'mark.svg', 'medina.svg'];

async function refresh(source) {
    if (!source) throw Error('Usage: node tools/daleel.cjs <path-to-Daleel>');
    if (!files.every(file => fs.existsSync(path.join(source, file)))) {
        throw Error('Incomplete Daleel source directory');
    }
    fs.mkdirSync(demo, {recursive:true});
    fs.mkdirSync(images, {recursive:true});
    for (const file of files) fs.copyFileSync(path.join(source,file), path.join(demo,file));

    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    try {
        const page = await browser.newPage({reducedMotion:'reduce', viewport:{width:1240,height:920}});
        const session = await page.context().newCDPSession(page);
        await page.goto(pathToFileURL(path.join(demo,'index.html')).href);
        await page.evaluate(() => document.fonts.ready);
        const check = i => page.locator('#items input').nth(i).check();
        async function capture(key) {
            await page.evaluate(() => window.scrollTo(0,0));
            const {width,height} = await page.evaluate(() => ({
                width:innerWidth, height:document.documentElement.scrollHeight
            }));
            async function save(name, scale, quality) {
                const {data} = await session.send('Page.captureScreenshot', {
                    format:'webp', quality, captureBeyondViewport:true,
                    clip:{x:0,y:0,width,height,scale}
                });
                fs.writeFileSync(name,Buffer.from(data,'base64'));
            }
            await save(path.join(images,key+'.webp'), 1, 94);
            await save(path.join(images,key+'-thumb.webp'), 185/width, 78);
            if (key==='directory') await save(path.join(root,'images/previews/daleel.webp'), 780/width, 86);
        }
        await capture('directory');
        await page.click('[href="#passport"]');
        await check(0);
        await capture('checklist');
        await page.selectOption('#kind','renew');
        await page.click('#language');
        await check(1);
        await check(3);
        await capture('darija');
        await page.setViewportSize({width:390,height:844});
        await page.click('#remaining');
        await capture('mobile');
        await page.setViewportSize({width:1240,height:920});
        await page.click('#language');
        await page.click('#all');
        await check(0);
        await check(2);
        await capture('complete');
        await page.click('#back');
        await page.click('[href="#concours"]');
        await check(0);
        await capture('jobs');
        await page.click('#back');
        await page.click('[href="#train"]');
        await page.click('#language');
        await capture('train');
    } finally {
        await browser.close();
    }
}

refresh(process.argv[2]).catch(error => { console.error(error); process.exitCode=1; });
