// Cuts the small pictures that the homepage shows instead of whole screenshots: the five featured cards as they
// stand on a phone, and each project's cover at half size with the phone in front of it. Run from the repository root
// with CHROMIUM_PATH and playwright-core, again whenever one of those screenshots or its part on show (--view in
// index.html) changes: node tools/cards.cjs. sources.json keeps what each was cut from, and a test compares it with
// the galleries.
const { chromium } = require('playwright-core');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..'), folder = path.join(root,'images/cards');

// Every picture to cut: its name, the screenshot, the edges that are left out (top, right, bottom, left) and its width.
function cards() {
    const page = fs.readFileSync(path.join(root,'index.html'),'utf8');
    const tabs = page.match(/<nav class="modules"[\s\S]*?<\/nav>/)[0];
    const featured = [...tabs.matchAll(/data-entry="info-([\w-]+)"[^>]*--view:inset\(([\d. %]+)\)[\s\S]*?<img[^>]* src="([^"]+)"/g)]
        .map(([,slug,view,source]) => ({name:slug,source,width:420,edges:view.split(' ').map(edge => parseFloat(edge)/100)}));
    const covers = [...page.matchAll(/data-gallery="([\w-]+)"[^>]*>\s*<img[^>]* data-full="([^"]+)"/g)].map(([,slug,source]) => ({name:slug+'-cover',source,half:true}));
    // A phone stands .49 as wide as it is tall and shows the top of its screen (.phone img in css/style.css).
    const phones = [...page.matchAll(/data-gallery="([\w-]+)"[^>]*>\s*<img[^>]* data-full="([^"]+)\/[\w-]+\.webp" data-phone="([\w-]+)"/g)]
        .map(([,slug,gallery,frame]) => ({name:slug+'-phone',source:gallery+'/'+frame+'.webp',width:288,shape:.49}));
    return [...featured,...covers,...phones];
}
// What a card was cut from, to tell an old one.
function origin({source,edges='',width='half'}) {
    return createHash('sha256').update(fs.readFileSync(path.join(root,source))).update([edges,width].join()).digest('hex').slice(0,16);
}
module.exports = {cards,origin};

async function cut() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}), sources = {};
    try {
        const page = await browser.newPage();
        fs.mkdirSync(folder,{recursive:true});
        for (const card of cards()) {
            const url = 'data:image/webp;base64,'+fs.readFileSync(path.join(root,card.source),'base64');
            const file = await page.evaluate(async ([url,{edges:[top,right,bottom,left] = [0,0,0,0],width,shape,half}]) => {
                const image = new Image();
                image.src = url;
                await image.decode();
                const {naturalWidth:w,naturalHeight:h} = image, part = [w*left,h*top,w*(1-left-right),h*(1-top-bottom)];
                if (shape) part[3] = Math.min(part[3],part[2]/shape);
                const canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
                canvas.width = half ? w/2 : Math.min(width,part[2]);
                canvas.height = Math.round(canvas.width*part[3]/part[2]);
                // Half a screenshot is made the way the browser halves one before it draws it smaller still: four pixels into one.
                pen.imageSmoothingQuality = half ? 'medium' : 'high';
                pen.drawImage(image,...part,0,0,canvas.width,canvas.height);
                return canvas.toDataURL('image/webp',half ? .9 : .84).split(',')[1];
            },[url,card]);
            const bytes = Buffer.from(file,'base64');
            fs.writeFileSync(path.join(folder,card.name+'.webp'),bytes);
            sources[card.name] = origin(card);
            console.log(card.name,(bytes.length/1024).toFixed(1)+' KB');
        }
        fs.writeFileSync(path.join(folder,'sources.json'),JSON.stringify(sources,null,2)+'\n');
    } finally {
        await browser.close();
    }
}
if (require.main === module) cut();
