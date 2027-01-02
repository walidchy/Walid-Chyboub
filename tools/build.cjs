// Generate the public site from the same entries that drive the in-page viewer.
// Run from the repository root with Node 20 or newer. No network access is needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname,'..');
const testing = process.argv.includes('--test-output');
const out = testing ? process.cwd() : path.join(root,'dist');
if (testing) assert.deepEqual(fs.readdirSync(out), [], 'Tests require an empty output directory');
const origin = 'https://walidchyboub.com';
const source = fs.readFileSync(path.join(root,'index.html'),'utf8');
function write(file, body) {
    const target = path.join(out,file);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.writeFileSync(target, body);
}

function read(block, pattern) {
    const match = block.match(pattern);
    assert.ok(match, 'Missing case-study element '+pattern);
    return match[1];
}
function attr(block,key) {
    return read(block,new RegExp('\\b'+key+'="([^"]*)"'));
}

// The sheets of a page travel as one file. It is named after its content, so a browser that
// has it never asks for it again (see vercel.json).
function sheet(name, files) {
    const css = files.map(file => fs.readFileSync(path.join(root,'css',file+'.css'),'utf8')).join('\n');
    const file = 'css/'+name+'.'+createHash('sha256').update(css).digest('hex').slice(0,12)+'.css';
    write(file, css);
    return file;
}

const galleries = require('../js/galleries.js');
for (const [slug, frames] of Object.entries(galleries)) {
    assert.ok(frames.length >= 5 && frames.length <= 10, slug+' needs five to ten frames');
    assert.equal(new Set(frames.map(([key]) => key)).size, frames.length, slug+' duplicate screen');
    const payloads = [];
    for (const [key, caption] of frames) {
        for (const suffix of ['.webp','-thumb.webp']) {
            const file = path.join(root,'images','galleries',slug,key+suffix);
            const bytes = fs.readFileSync(file);
            assert.ok(!payloads.some(other => other.equals(bytes)),file+' duplicates another image');
            payloads.push(bytes);
            assert.equal(bytes.toString('ascii',0,4),'RIFF',file);
            assert.equal(bytes.toString('ascii',8,12),'WEBP',file);
            assert.equal(bytes.readUInt32LE(4)+8,bytes.length,file+' is truncated');
        }
        assert.match(key, /^[a-z0-9-]+$/);
        assert.ok(caption.trim(), slug+'/'+key+' needs a caption');
    }
}

const filters = new Set([...source.matchAll(/data-filter="([^"]+)"/g)].map(match => match[1]));
// Keep old direct links valid. A changed screenshot, thumbnail or preview gives
// every surface of the opted-in gallery a fresh, content-addressed URL.
const publishedFolders = {};
const projects = [...source.matchAll(/<details id="[^"]+"[\s\S]*?<\/details>/g)].map(([block]) => {
    const slug = attr(block,'id').replace(/^info-/,'');
    assert.match(slug,/^[\w-]+$/);
    const types = attr(block,'data-type').split(' ');
    assert.equal(new Set(types).size, types.length, slug+' repeats a filter');
    assert.ok(types.every(type => type !== 'all' && filters.has(type)),slug+' unknown filter');
    const name = read(block,/<strong>(.*?)<\/strong>/);
    const topic = read(block,/<span>([^<]*)<\/span><\/summary>/);
    const summary = attr(block,'data-summary');
    const tone = attr(block,'data-tone');
    const image = attr(block,'data-full');
    assert.ok(fs.existsSync(path.join(root,image)),image);
    const gallery = attr(block,'data-gallery');
    assert.equal(gallery,slug);
    assert.ok(galleries[slug], 'Missing gallery for '+slug);
    assert.equal(image,'images/galleries/'+slug+'/'+galleries[slug][0][0]+'.webp');
    const phone = block.match(/data-phone="([^"]+)"/)?.[1];
    if (phone) assert.ok(galleries[slug].some(([key]) => key === phone),slug+' phone view is not a gallery capture');
    for (const card of phone ? ['cover','phone'] : ['cover']) assert.ok(fs.existsSync(path.join(root,'images/cards',slug+'-'+card+'.webp')),slug+' has no '+card+' picture: run node tools/cards.cjs');
    const preview = attr(block,'src');
    assert.ok(fs.existsSync(path.join(root,preview)),slug+' preview missing');
    const folder = 'images/galleries/'+slug+'/';
    if (block.includes('data-versioned')) {
        const digest = createHash('sha256');
        digest.update(fs.readFileSync(path.join(root,preview)));
        for (const [key] of galleries[slug]) {
            for (const suffix of ['.webp','-thumb.webp']) {
                digest.update(key+suffix).update(fs.readFileSync(path.join(root,folder,key+suffix)));
            }
        }
        publishedFolders[slug] = folder+'v'+digest.digest('hex').slice(0,12)+'/';
    }
    const year = block.match(/data-year="(\d+)"/)?.[1];
    const intro = read(block,/<p>(.*?)<\/p>/);
    const links = read(block,/<div class="actions">(.*?)<\/div>/);
    assert.equal(types.includes('live'),links.includes('>Live demo</a>'),slug+' demo link mismatch');
    const features = read(block,/(<h4>Main features<\/h4>\s*<ul>.*?<\/ul>)/);
    const tech = read(block,/<h4>Built with<\/h4>([\s\S]*?)<\/div>/).replace(features,'');
    const stack = read(tech,/<p>(.*?)<\/p>/);
    const href = '/projects/'+slug+'/';
    return { preview, types, slug, name, topic, summary, tone, year, image, gallery, intro, links, features, tech, stack, href };
});
assert.deepEqual(projects.map(p=>p.slug).sort(),Object.keys(galleries).sort());
assert.equal(new Set(projects.map(p => p.slug)).size,projects.length);
const shell = read(source,/<dialog id="viewer"[^>]*>([\s\S]*?)<\/dialog>/);
const icons = read(source,/(<link rel="icon"[\s\S]*?<link rel="apple-touch-icon"[^>]+>)/);
// Browsers refuse any script, frame or form target that is not named here. Inline scripts are
// allowed by hash, so editing one updates its own page and a script added in transit never runs.
// The remaining response headers live in vercel.json.
function secure(html) {
    const hashes = [...html.matchAll(/<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)]
        .map(([,code]) => "'sha256-"+createHash('sha256').update(code).digest('base64')+"'");
    const policy = ["default-src 'self'", "script-src 'self' "+[...new Set(hashes)].join(' '), "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self' https://api.github.com",
        "worker-src 'self' blob:", "frame-src 'self'", "form-action 'self' https://formsubmit.co",
        "base-uri 'self'", "object-src 'none'"].map(rule => rule.trim()).join('; ');
    const marked = html.replace(/<meta charset="utf-8">/i, match => match+'\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
    assert.ok(marked !== html,'A page does not declare its charset');
    return marked;
}
const tags = data => '<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>';

function render(p,i) {
    const next = projects[(i+1)%projects.length];
    const previous = projects[(i+projects.length-1)%projects.length];
    const url = origin+p.href;
    const alt = p.name+' — '+galleries[p.slug][0][1];
    const title = p.name+' | '+p.topic+' · Walid Chyboub';
    const category = [String(i+1).padStart(2,'0'), p.topic, p.year].filter(Boolean).join(' / ');
    const meta = {
        '@context':'https://schema.org', '@type':'SoftwareSourceCode',
        name:p.name, url, description:p.summary, image:origin+'/'+p.image,
        author:{'@type':'Person',name:'Walid Chyboub',url:origin+'/'},
        inLanguage:'en',
        keywords:p.stack,
        isPartOf:{'@id':origin+'/#website'},
        mainEntityOfPage:url,
        associatedMedia:galleries[p.slug].map(([key,caption]) => ({'@type':'ImageObject',caption,contentUrl:origin+'/'+p.folder+key+'.webp'})),
        codeRepository:read(p.links,/href="(https:\/\/github.com\/[^"]+)"/)
    };
    const breadcrumb = {
        '@context':'https://schema.org', '@type':'BreadcrumbList',
        itemListElement:[
            {'@type':'ListItem',position:1,name:'Home',item:origin+'/'},
            {'@type':'ListItem',position:2,name:'Projects',item:origin+'/#archive'},
            {'@type':'ListItem',position:3,name:p.name,item:url}
        ]
    };

    const alternatives = galleries[p.slug].map(([key,caption]) =>
        '<li><a href="/'+p.folder+key+'.webp">'+caption+'</a></li>').join('');
    const body = shell
        .replace('<span class="micro viewer-name"></span>', '<a class="micro viewer-name" href="/#archive" aria-label="Walid Chyboub, project index">' +
            '<picture><source media="(max-width:600px)" srcset="/brand/wc.svg">' +
            '<img src="/brand/horizontal.svg" alt="Walid Chyboub"></picture></a>')
        .replace(/<button class="dismiss".*?<\/button>/,'<a class="dismiss" href="/#archive" aria-label="Back to projects">←</a>')
        .replace('<p class="eyebrow"></p>','<p class="eyebrow">'+category+'</p>')
        .replace('<h2 id="viewer-title"></h2>', '<h1 id="viewer-title">'+p.name+'</h1>')
        .replace('<p class="summary"></p>','<p class="summary">'+p.summary+'</p>')
        .replace('<div class="case-facts"></div>', '<div class="case-facts">'+
            p.stack.split(', ').slice(0,4).join(' · ')+'</div>')
        .replace('<div class="actions"></div>', '<div class="actions">'+p.links+'</div>')
        .replace(/(<a class="(?:original micro|lightbox)") href="[^"]*"/g, '$1 href="/'+p.image+'"')
        .replace('aria-label="Enlarge screenshot"', 'aria-label="Open full screenshot"')
        .replace('<img alt="">','<img fetchpriority="high" src="/'+p.image+'" data-full="/'+p.image+'" alt="'+alt+'">')
        .replace('</figure>', '</figure><noscript><p>'+alt+'</p><ol class="screen-links">'+alternatives+'</ol></noscript>')
        .replace('<div class="report-copy"></div>',
            '<div class="report-copy"><section class="story"><h2 class="overview">Overview</h2><p>'+p.intro+
            '</p>'+p.features+'</section><section class="build"><h4>Built with</h4>'+p.tech+'</section></div>')
        .replace(/<h4(?=[ >])/g, '<h2 class="topic"').replaceAll('</h4>', '</h2>')
        .replace('<a class="case-prev">','<a class="case-prev" href="'+previous.href+'">')
        .replace('<strong></strong>','<strong>'+previous.name+'</strong>')
        .replace('<a class="case-next">','<a class="case-next" href="'+next.href+'">')
        .replace('<strong></strong>','<strong>'+next.name+'</strong>');
    assert.ok(body.includes('<h1 id="viewer-title">'+p.name+'</h1>') && body.includes(p.intro));
    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="theme-color" content="#05060d">
    <meta name="color-scheme" content="dark">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <base href="/">
    <title>${title}</title>
    <link rel="canonical" href="${url}">
    ${icons}
    <meta name="description" content="${p.summary} A software project by Walid Chyboub.">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${p.summary}">
    <meta property="og:url" content="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Walid Chyboub">
    <meta property="og:locale" content="en_US">
    <meta property="og:image" content="${meta.image}">
    <meta property="og:image:alt" content="${alt}">
    <meta name="twitter:image" content="${meta.image}">
    <meta name="twitter:image:alt" content="${alt}">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${p.summary}">
    <meta name="twitter:card" content="summary_large_image">
    ${tags(meta)}
    ${tags(breadcrumb)}
    <script type="application/json" id="collection">${JSON.stringify(projects.map(({slug,name,types,stack})=>({slug,name,types,stack}))).replaceAll('<','\\u003c')}</script>
    <link rel="stylesheet" href="/${caseSheet}">
    <script defer src="/js/galleries.js"></script>
    <script defer src="/js/gallery.js"></script>
    <script defer src="/js/console.js" fetchpriority="low"></script>
    <noscript><style>.gallery-controls,.thumbnails-toggle,.filmstrip{display:none}</style></noscript>
</head>
<body>
    <main id="viewer" data-gallery="${p.gallery}" data-slug="${p.slug}" style="--tone:${p.tone}">${body}</main>
</body>
</html>`;
}

// Only replace the generated image tree. Removed screenshots must not ship again.
const imageOutput = path.join(out,'images');
if (fs.existsSync(imageOutput)) {
    assert.ok(!fs.lstatSync(out).isSymbolicLink() && !fs.lstatSync(imageOutput).isSymbolicLink());
    fs.rmSync(imageOutput,{recursive:true});
}
// Only the generated production directory can be replaced. Never clean a test caller's cwd.
if (!testing) fs.rmSync(out,{recursive:true,force:true});
const previews = new Set(projects.map(p => path.join(root,p.preview)));
for (const file of ['css','js','images','fonts','demos','brand','favicon.svg','favicon.ico','favicon.png',
    'Walid-Chyboub-fr.pdf','404.html','thankyou.html','robots.txt']) {
    fs.cpSync(path.join(root,file),path.join(out,file),{
        recursive:true,
        filter: source => source !== path.join(root,'images','galleries') && path.basename(source) !== 'sources.json' &&
            (path.dirname(source) !== path.join(root,'images','previews') || previews.has(source))
    });
}
for (const [slug, frames] of Object.entries(galleries)) {
    const folder = path.join('images','galleries',slug);
    fs.mkdirSync(path.join(out,folder), {recursive:true});
    for (const [key] of frames) {
        for (const suffix of ['.webp','-thumb.webp']) {
            const file = path.join(folder,key+suffix);
            fs.copyFileSync(path.join(root,file), path.join(out,file));
        }
    }
}
const caseSheet = sheet('case', ['fonts','style','cases']);
const linked = source.match(/(?:[ \t]*<link rel="stylesheet" href="css\/[\w-]+\.css">\n)+/)[0];
let homepage = source.replace(linked, '    <link rel="stylesheet" href="'+sheet('home', [...linked.matchAll(/css\/([\w-]+)\.css/g)].map(match => match[1]))+'">\n');
assert.equal(homepage.match(/rel="stylesheet"/g).length, 1, 'The homepage links a sheet outside the joined ones');
for (const project of projects) {
    const {slug,preview,image} = project;
    project.folder = publishedFolders[slug] || 'images/galleries/'+slug+'/';
    if (!publishedFolders[slug]) continue;
    const dest = path.join(out,project.folder);
    fs.mkdirSync(dest,{recursive:true});
    for (const [key] of galleries[slug]) {
        for (const suffix of ['.webp','-thumb.webp']) {
            fs.copyFileSync(path.join(root,'images','galleries',slug,key+suffix),path.join(dest,key+suffix));
        }
    }
    fs.copyFileSync(path.join(root,preview),path.join(dest,'preview.webp'));
    project.preview = project.folder+'preview.webp';
    project.image = project.folder+path.basename(image);
    homepage = homepage.replaceAll(preview,project.preview).replaceAll(image,project.image);
}
write('demos/orbit/gallery-paths.mjs','export default '+JSON.stringify(publishedFolders)+';\n');
const list = {
    '@context':'https://schema.org', '@type':'ItemList', name:'Projects by Walid Chyboub',
    itemListElement:projects.map((p,i)=>({'@type':'ListItem',position:i+1,url:origin+p.href,name:p.name}))
};
write('index.html',secure(homepage.replace('</head>',tags(list)+'\n</head>')));
for (const file of ['404.html','thankyou.html','demos/orbit/index.html','brand/guide.html'])
    write(file,secure(fs.readFileSync(path.join(root,file),'utf8')));
// Both surfaces use the same map markup and the same public directory.
const mapDialog = read(source, /(<dialog id="atlas"[\s\S]*?<\/dialog>)/);
const destinations = projects.map(({slug,name,summary,topic,preview,types,stack,href,links}) => ({
    slug,name,summary,topic,preview:'/'+preview,types,stack:stack.split(', '),href,
    github:read(links,/href="(https:\/\/github.com\/[^"]+)"/),
    live:links.match(/href="([^"]+)"[^>]*>Live demo/)?.[1]
}));
write('demos/orbit/expedition.json',JSON.stringify({mapDialog,destinations}));
projects.forEach((project,i) => write('projects/'+project.slug+'/index.html',secure(render(project,i))));
for (const file of ['index.html','404.html','thankyou.html',
    ...projects.map(p => path.join('projects',p.slug,'index.html')),...['css','js','demos/daleel'].flatMap(folder =>
    // Vendored libraries live in subfolders; scan the files authored here.
    fs.readdirSync(path.join(root,folder),{withFileTypes:true}).filter(entry => entry.isFile())
        .map(entry => path.join(folder,entry.name)))]) {
    assert.doesNotMatch(fs.readFileSync(path.join(out,file),'utf8'),/\u2197|&#8599;|&#x2197;|\\2197/i,file);
}
// A page's real last-modified date is the last commit that touched its sources, so each
// URL carries a truthful signal instead of the build date. Outside a checkout (the tests
// build from a copy with no .git), every page falls back to today.
const today = new Date().toISOString().slice(0,10);
const lastModified = sources => {
    try {
        const date = execSync('git log -1 --format=%cs -- '+sources.map(s=>JSON.stringify(s)).join(' '),
            {cwd:root, stdio:['ignore','pipe','ignore']}).toString().trim();
        return date || today;
    } catch { return today; }
};
const pages = [
    ['/', ['index.html','css','js','demos/orbit']],
    ['/demos/aman/', ['demos/aman']],
    ['/demos/assas/', ['demos/assas']],
    ['/demos/daleel/', ['demos/daleel']],
    ['/demos/notebookcw/', ['demos/notebookcw']],
    ...projects.map(p => [p.href, ['images/galleries/'+p.slug]])
];
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    pages.map(([url,sources])=>'  <url><loc>'+origin+url+'</loc><lastmod>'+lastModified(sources)+'</lastmod></url>').join('\n')+'\n</urlset>\n');
console.log('Built '+projects.length+' project pages and the homepage in dist/.');
