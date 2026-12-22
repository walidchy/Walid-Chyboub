// Render transparent SVGs at the target pixel grid. Run with the browser test dependencies.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const root = path.resolve(__dirname, '..');

function ico(entries) {
    // ICONDIR, one 16-byte ICONDIRENTRY per frame, then PNG data.
    const header = Buffer.alloc(6 + 16 * entries.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(entries.length, 4);
    let offset = header.length;
    entries.forEach(({size, bytes}, i) => {
        const start = 6 + i * 16;
        header[start] = header[start+1] = size;
        header.writeUInt16LE(1, start+4);
        header.writeUInt16LE(32, start+6);
        header.writeUInt32LE(bytes.length, start+8);
        header.writeUInt32LE(offset, start+12);
        offset += bytes.length;
    });
    return Buffer.concat([header, ...entries.map(entry => entry.bytes)]);
}

// Optional standalone handoff. Use a new or empty folder to protect prior exports.
async function makeKit(page, render, destination) {
    const folder = path.resolve(destination);
    fs.mkdirSync(folder, {recursive:true});
    if (fs.readdirSync(folder).length) throw Error('Choose an empty folder for the WC kit');
    const output = file => path.join(folder, file);
    for (const file of ['brand', 'fonts', 'css/fonts.css', 'favicon.svg', 'favicon.ico', 'favicon.png']) {
        fs.cpSync(path.join(root, file), output(file), {recursive:true});
    }
    fs.copyFileSync(path.join(root, 'images/event-horizon.jpg'), output('social.jpg'));
    fs.mkdirSync(output('png'));
    for (const [asset, width, height] of [
        ['wc', 1650, 1060], ['wc-light', 1650, 1060],
        ['wc-ink', 1650, 1060], ['wc-white', 1650, 1060],
        ['horizontal', 2430, 360], ['horizontal-light', 2430, 360],
        ['wordmark', 2080, 200], ['github', 2400, 676]
    ]) {
        const bytes = await render('brand/'+asset+'.svg', width, height);
        fs.writeFileSync(output('png/'+asset+'.png'), bytes);
    }
    await page.setViewportSize({width:1100, height:900});
    const guide = require('node:url').pathToFileURL(output('brand/guide.html'));
    await page.goto(guide.href);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, img => img.decode()));
    });
    await page.screenshot({path:output('WC-guide.png'), fullPage:true});
    // Do not embed local file paths in the portable PDF.
    await page.evaluate(() => {
        for (const link of document.querySelectorAll('a[href]')) {
            if (link.protocol === 'file:') link.removeAttribute('href');
        }
    });
    await page.emulateMedia({media:'print'});
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.pdf({path:output('WC-guide.pdf'), width:'1100px', height:(height+2)+'px',
        printBackground:true, tagged:true});
}

async function exportBrand() {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    try {
        const page = await browser.newPage({ deviceScaleFactor: 1 });
        async function render(file, width, height = width, jpeg = false) {
            const svg = fs.readFileSync(path.join(root, file), 'base64');
            await page.setViewportSize({width, height});
            await page.setContent('<style>body{margin:0}img{display:block;width:100%;height:100%}</style>' +
                '<img src="data:image/svg+xml;base64,' + svg + '">');
            await page.evaluate(() => document.images[0].decode());
            return page.screenshot(jpeg ? {type:'jpeg', quality:96} : {omitBackground:true});
        }
        function write(file, data) {
            fs.writeFileSync(path.join(root, file), data);
        }
        const frames = [];
        for (const size of [16, 32, 48]) {
            const bytes = await render('favicon.svg', size);
            frames.push({size, bytes});
            write('brand/favicon-' + size + '.png', bytes);
        }
        write('favicon.ico', ico(frames));
        if (process.argv[2] === '--icons') return;
        write('favicon.png', await render('brand/avatar.svg', 180));
        write('brand/avatar.png', await render('brand/avatar.svg', 512));
        write('images/event-horizon.jpg', await render('brand/social.svg', 1200, 630, true));
        if (process.argv[2]) await makeKit(page, render, process.argv[2]);
    } finally {
        await browser.close();
    }
}

exportBrand().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
