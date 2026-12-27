// Refresh the self-contained AMAN demo and capture its real browser screens.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const demo = path.join(root,'demos/aman');
const gallery = path.join(root,'images/galleries/aman');
const build = process.argv[2] && path.resolve(process.argv[2],'dist-demo');

async function refresh() {
    if (!build || !['index.html','aman.svg','theme.js','ocr/eng.traineddata.gz','ocr/core.js','ocr/ara.traineddata.gz','ocr/fra.traineddata.gz','THIRD_PARTY.txt'].every(file=>fs.existsSync(path.join(build,file)))) {
        throw Error('Run npm run build:demo in AMAN, then node tools/aman.cjs <path-to-aman>');
    }
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
        // The tiled wall is drawn with WebGL2, in software where there is no GPU.
        args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try {
        const page = await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
        const prefix = 'https://portfolio.test/demos/aman/';
        await page.route('**/*', route => {
            const url = route.request().url();
            if (!url.startsWith(prefix)) return route.abort();
            const file = path.resolve(build,url.slice(prefix.length) || 'index.html');
            if (!file.startsWith(build+path.sep)) return route.abort();
            return route.fulfill({path:file});
        });
        fs.mkdirSync(gallery,{recursive:true});
        const session = await page.context().newCDPSession(page);
        async function capture(key) {
            await page.evaluate(async () => { window.scrollTo(0,0); await document.fonts.ready; });
            await page.waitForTimeout(400);
            await page.mouse.move(1,1);
            const {width,height}=page.viewportSize();
            async function write(file,scale,quality) {
                const {data} = await session.send('Page.captureScreenshot',{format:'webp',quality,
                    captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale}});
                fs.writeFileSync(file,Buffer.from(data,'base64'));
            }
            await write(path.join(gallery,key+'.webp'), key==='phone'?2:1,90);
            await write(path.join(gallery,key+'-thumb.webp'), (key==='phone'?88:186)/width,80);
            if(key==='home') await write(path.join(root,'images/previews/aman.webp'),.5,88);
        }
        await page.goto(prefix,{waitUntil:'networkidle'});
        await page.locator('.field textarea').waitFor();
        await page.locator('html[lang=en]').waitFor({state:'attached'});
        await page.locator('canvas.wall').waitFor();
        await capture('home');
        await page.click('.samples button:first-of-type');
        await page.click('.scan .primary');
        await page.locator('.verdict').waitFor();
        await capture('result');
        await page.click('nav a[href="#trade"]');
        await page.locator('.choices button').nth(1).click();
        await page.locator('.pair').first().locator('button').last().click();
        await page.locator('.pair').nth(1).locator('button').first().click();
        await capture('trade');
        await page.click('nav a[href="#radar"]');
        await page.locator('.cards').waitFor();
        await capture('radar');
        await page.click('nav a[href="#family"]');
        await page.locator('.option').nth(1).click();
        await capture('family');
        await page.click('nav a[href="#scan"]');
        await page.setViewportSize({width:390,height:844});
        await page.click('.theme');
        await page.locator('html[data-theme=night]').waitFor({state:'attached'});
        await page.waitForLoadState('networkidle');
        await capture('phone');
    } finally {
        await browser.close();
    }
    if(fs.existsSync(demo)) fs.rmSync(demo,{recursive:true});
    fs.cpSync(build,demo,{recursive:true});
}
refresh().catch(error => {console.error(error);process.exitCode=1;});
