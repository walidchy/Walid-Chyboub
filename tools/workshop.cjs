// Renders the About workshop's still pictures from the live scene, one per
// project on the big screen: node tools/workshop.cjs [width]
// Run from the repository root with CHROMIUM_PATH and playwright-core, again
// whenever js/workshop/ or one of the three previews changes.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const origin = 'https://portfolio.test', root = path.resolve(__dirname,'..');
const PROJECTS = ['devbrain-ai','sentinel-ai','lifeos'];
// The monitors show the same pictures as the project index.
const page = fs.readFileSync(path.join(root,'index.html'),'utf8');
const PICTURES = PROJECTS.map(slug => '/'+page.match(new RegExp('data-gallery="'+slug+'">\\s*<img[^>]* src="([^"]+)"'))[1]);
const width = Number(process.argv[2]) || 1200, height = width*.8;

async function render() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
    try {
        const tab = await browser.newPage({viewport:{width:400,height:320}});
        tab.on('pageerror',error => { throw error; });
        await tab.route('**/*',route => {
            const {pathname} = new URL(route.request().url());
            if (pathname === '/') return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
            return route.fulfill({path:path.join(root,pathname)});
        });
        await tab.goto(origin+'/');
        // Drawn at twice the size, then halved for smooth edges.
        const pictures = await tab.evaluate(async ([sources,w,h]) => {
            const {createWorkshop} = await import('/js/workshop/scene.mjs');
            const canvas = document.querySelector('canvas');
            const stage = await createWorkshop(canvas,{pictures:sources,shadows:4096});
            await stage.ready;
            stage.size(w,h,2);
            const out = document.createElement('canvas'), files = [];
            out.width = w; out.height = h;
            const pen = out.getContext('2d');
            pen.imageSmoothingQuality = 'high';
            for (const i of sources.keys()) {
                stage.select(i);
                stage.render();
                pen.clearRect(0,0,w,h);
                pen.drawImage(canvas,0,0,w,h);
                files.push(out.toDataURL('image/webp',.86).split(',')[1]);
            }
            return {files,marks:[stage.above('dev'),stage.above('cat')]};
        },[PICTURES,width,height]);
        fs.mkdirSync(path.join(root,'images/workshop'),{recursive:true});
        for (const [i,slug] of PROJECTS.entries()) {
            const file = Buffer.from(pictures.files[i],'base64');
            fs.writeFileSync(path.join(root,'images/workshop',slug+'.webp'),file);
            console.log(slug,Math.round(file.length/1024)+' KB');
        }
        // HEAD and CAT in js/workshop.mjs must match these.
        console.log('speech bubbles at',pictures.marks.map(m => m.map(v => v.toFixed(3)).join(' ')).join(' and '));
    } finally {
        await browser.close();
    }
}
render();
