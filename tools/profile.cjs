// Build first. Run with the same playwright-core and CHROMIUM_PATH as the browser suite.
const {chromium} = require('playwright-core');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
const origin = 'https://portfolio.test';

function observe() {
    const data = window.sample = {tasks:[], scripts:[]};
    new PerformanceObserver(list => {
        for (const {startTime,duration} of list.getEntries()) {
            if (startTime < 4000) data.tasks.push({startTime,duration});
        }
    }).observe({type:'longtask',buffered:true});
    if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) {
        new PerformanceObserver(list => {
            for (const frame of list.getEntries()) {
                for (const {sourceURL,sourceFunctionName,startTime,duration} of frame.scripts) {
                    if (duration >= 20 && startTime < 4000) data.scripts.push({
                        file:sourceURL.split('/').pop(),fn:sourceFunctionName,startTime,duration
                    });
                }
            }
        }).observe({type:'long-animation-frame',buffered:true});
    }
    data.cls = 0;
    new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput && entry.startTime < 4000) data.cls += entry.value;
        }
    }).observe({type:'layout-shift',buffered:true});
    requestAnimationFrame(function check() {
        const panel = document.querySelector('#startup');
        if (document.readyState !== 'loading' && panel && panel.hidden &&
            (getComputedStyle(panel).display === 'none' || getComputedStyle(panel).visibility === 'hidden')) {
            data.clear = performance.now();
        } else if (performance.now() < 4000) requestAnimationFrame(check);
    });
    function timeFirst(proto, method, key, match = () => true) {
        const original = proto[method];
        proto[method] = function (...args) {
            if (!match(...args)) return original.apply(this,args);
            proto[method] = original;
            const start = performance.now();
            const result = original.apply(this,args);
            data[key] = {start, duration:performance.now()-start};
            return result;
        };
    }
    timeFirst(HTMLCanvasElement.prototype,'getContext','context',type => type === 'webgl2');
    const gl = WebGL2RenderingContext.prototype;
    timeFirst(gl,'getShaderParameter','shaderCheck');
    timeFirst(gl,'getProgramParameter','programCheck');
    timeFirst(gl,'drawArraysInstanced','reactor');
    addEventListener('orbit:paint', () => data.orbit = performance.now(), {once:true});
}

async function sample() {
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH, args:['--enable-unsafe-swiftshader']
    });
    try {
        const page = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'no-preference'});
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
            if (url.origin !== origin || !file.startsWith(root + path.sep)) return route.abort();
            return route.fulfill({path:file});
        });
        await page.addInitScript(observe);
        await page.goto(origin);
        await page.waitForFunction(() => performance.now() >= 4000 && window.sample.orbit);
        return await page.evaluate(() => ({
            browser:navigator.userAgent,
            fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
            dcl:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
            ...window.sample
        }));
    } finally {
        await browser.close();
    }
}

async function main() {
    const runs = [];
    for (let i=0;i<Number(process.argv[2] || 5);i++) runs.push(await sample());
    const median = values => {
        const sorted = values.sort((a,b) => a-b);
        const mid = Math.floor(sorted.length/2);
        return (sorted[mid] + sorted[sorted.length-1-mid])/2;
    };
    const summary = {};
    for (const run of runs) {
        run.longest = Math.max(0,...run.tasks.map(t => t.duration));
        run.firstDraw = run.reactor?.start;
    }
    for (const key of ['fcp','dcl','clear','orbit','firstDraw','longest','cls']) {
        const values = runs.map(run => run[key]);
        summary[key] = values.length && values.every(Number.isFinite) ? median(values) : null;
    }
    console.log(JSON.stringify({summary,runs},null,2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
