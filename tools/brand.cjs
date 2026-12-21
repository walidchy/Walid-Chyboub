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
        write('favicon.png', await render('brand/avatar.svg', 180));
        write('brand/avatar.png', await render('brand/avatar.svg', 512));
        write('images/event-horizon.jpg', await render('brand/social.svg', 1200, 630, true));
    } finally {
        await browser.close();
    }
}

exportBrand().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
