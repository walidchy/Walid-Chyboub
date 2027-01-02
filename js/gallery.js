(() => {
    const viewer = document.getElementById('viewer');
    const standalone = viewer.matches('main');
    if (!standalone && !viewer.showModal) return;
    const prefersStill = () => document.documentElement.classList.contains('paused') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches;
    const get = selector => viewer.querySelector(selector);
    let image = get('.lightbox img');
    const full = get('.lightbox');
    const controls = get('.gallery-controls');
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label','Screenshot navigation');
    get('.previous').setAttribute('aria-keyshortcuts','ArrowLeft');
    get('.next').setAttribute('aria-keyshortcuts','ArrowRight');
    const thumbs = get('.thumbs');
    thumbs.setAttribute('aria-keyshortcuts','Home End');
    const caption = get('figcaption');
    const report = get('.report-copy');
    let frames = [], current = 0, touch;

    const tours = {
        "nexus": [["See a task carried out","center"],["Watch it ask first","permission"],["Open a project it knows","project"],["Look back at what it did","history"],["Set an automation","automations"],["Choose how much it asks","settings"],["Speak to it in Darija","conversation"],["Give an order from a phone","phone"],["Start from the first question","welcome"]],
        "athar": [["Read the wall of crafts","home"],["Finish a wheel of zellige","zellige"],["Take a stool apart","joinery"],["Mend a cloth on the loom","loom"],["Move the figure of a lesson","lesson"],["Ask the mentor","mentor"],["Turn a recording into steps","recording"],["See what a learner has laid","wall"],["Open it in Arabic on a phone","phone"]],
        "assas": [["Meet the guard","door"],["Get an answer wrong","question"],["See it in Darija","app"],["Open the parent’s side","parents"],["Try it at bedtime","night"],["See it on Android","phone"]],
        "aman": [["Check a message","home"],["Read the warning signs","result"],["Review a rental","trade"],["Explore the scam guide","radar"],["Try the family quiz","family"],["Try dark mode","phone"]],
        "genesis": [["Watch a world live","world"],["Open an organism’s mind","neural"],["Follow the species","tree"],["Branch another timeline","timelines"],["Open the lab’s front page","home"],["Open it on a phone","phone"],["Read an experiment","experiment"]],
        "books-library": [["Start a title or author search","home"],["Browse science results","catalog"],["Compare reading lists","lists"],["Review favorites","favorites"],["Switch to Arabic on mobile","ar"]],
        "notebookcw": [["Check an answer against its page","answer"],["Read the briefing","briefing"],["Take the quiz","quiz"],["See the mark and the reasons","result"],["Compare two sources","compare"],["Start a notebook","welcome"],["Open it on a phone","phone"]],
        "security-lab": [["See where each check belongs","review"],["Compare a weak line with its fix","finding"],["Preview the Attacker Portal","portal"],["Check a name in the portal","payload"],["See a message in the portal","terminal"],["Use the safe version","service"],["Open the React client","react"],["Open the Angular client","angular"],["Meet a wrong password","sign-in"],["Read the review on a phone","phone"]],
        "moviesports": [["Browse the film spotlight","home"],["Open a film","details"],["Check football tickets","football"],["Find a circuit","races"],["See the driver podium","drivers"],["Follow the team race","teams"],["Revisit what you saved","saved"],["Open it on a phone","mobile"]],
        "devbrain-ai": [["Read the repository as a map","overview"],["Open a method in its source","source"],["Follow a file to its imports","dependencies"],["Check what the answer cites","assistant"],["Measure functions against a limit","quality"],["Plan improvements on a board","tasks"],["Visit the public homepage","home"],["Look at the map on a phone","phone"]],
        "daleel": [["Explore 50 guides","directory"],["Prepare a passport renewal","checklist"],["Show a bilingual question","darija"],["Carry it on a phone","mobile"],["See the next steps in your folder","jobs"],["Finish a list and open the door","train"],["Draft a complaint offline","night"],["Find help after losing a wallet","street"]],
        "sentinel-ai": [["Read a week on the watch","dashboard"],["Search the event stream","live-events"],["See when alerts were raised","alert-timeline"],["Check the evidence of an alert","alert-investigation"],["Compare models by their false alarms","model-comparison"],["Follow an incident to its conclusion","case-files"],["Visit the public page","homepage"],["Check the mobile console","mobile-console"]],
        "lifeos": [["Follow the day","dashboard"],["Try a sample day","home"],["Plan the month","calendar"],["See the week’s classes","timetable"],["Compare spending","finance"],["Look back in the journal","journal"],["Finish after sunset","evening"],["Carry it on a phone","phone"]],
        "autosphere": [["Pick a car on the stage","homepage"],["Choose a vehicle type","catalog"],["Open one vehicle","vehicle"],["Review the rental quote","booking"],["Follow the fleet on the dial","operations"],["Manage the inventory","fleet"],["Read the receipts","finance"],["Use it on a phone","phone"]],
        "food-relay": [["See what waits at each stop","dashboard"],["Plan the pickups","pickups"],["Follow the deliveries","dispatch"],["Open one donation","record"],["Resolve a shortage","discrepancies"],["Read the report","reports"],["Sign in by role","sign-in"],["Carry it on a phone","phone"]]
    };

    const copyLink = get('.share-frame');
    let projectId, resetCopy;
    copyLink.hidden = !navigator.clipboard;
    copyLink.onclick = async () => {
        const copiedFrame = image;
        const url = new URL('/projects/'+projectId.replace(/^info-/,'')+'/', document.querySelector('link[rel=canonical]').href);
        url.hash = 'screen/'+(current+1);
        try {
            await navigator.clipboard.writeText(url.href);
            if (copiedFrame !== image) return;
            copyLink.textContent = 'Link copied';
        } catch {
            if (copiedFrame !== image) return;
            copyLink.textContent = 'Copy unavailable';
        }
        clearTimeout(resetCopy);
        resetCopy = setTimeout(() => { copyLink.textContent = 'Copy link'; }, 2000);
    };

    function addTour(group) {
        if (!tours[group]) return;
        const tour = document.createElement('div');
        tour.className = 'tour';
        const label = document.createElement('p');
        label.className = 'micro';
        label.textContent = 'Explore the workflow';
        tour.append(label);
        for (const [title,key] of tours[group]) {
            const index = projectGalleries[group].findIndex(([file]) => file === key);
            if (index < 0) continue;
            const button = document.createElement('button');
            button.dataset.screen = index;
            button.dataset.position = String(index+1).padStart(2,'0');
            button.setAttribute('aria-label',title+', screenshot '+(index+1));
            button.textContent = title;
            button.onclick = () => {
                showFrame(index);
                full.focus({preventScroll:true});
                get('.showroom').scrollIntoView({block:'center',behavior:prefersStill()?'instant':'smooth'});
            };
            tour.append(button);
        }
        report.querySelector('.story').append(tour);
    }

    const tools = get('.zoom-tools');
    let zoom = 1, pan;
    function setZoom(value) {
        zoom = Math.min(5,Math.max(1,value));
        const fx = (full.scrollLeft+full.clientWidth/2)/Math.max(1,full.scrollWidth);
        const fy = (full.scrollTop+full.clientHeight/2)/Math.max(1,full.scrollHeight);
        full.style.setProperty('--zoom',zoom);
        full.classList.toggle('magnified',zoom>1);
        full.scrollLeft = fx*full.scrollWidth-full.clientWidth/2;
        full.scrollTop = fy*full.scrollHeight-full.clientHeight/2;
        full.setAttribute('aria-label', viewer.classList.contains('inspecting')
            ? (zoom > 1 ? 'Reset zoom' : 'Zoom in') : 'Enlarge screenshot');
        get('.scale').textContent = Math.round(100*zoom)+'%';
        get('.minus').disabled = zoom===1;
        get('.plus').disabled = zoom===5;
    }
    const mobile = matchMedia('(max-width:600px)');
    const fitModes = get('.portrait-fit');
    function chooseFit(width) {
        full.classList.toggle('fit-width', width);
        get('.width-mode').setAttribute('aria-pressed',width);
        get('.whole-mode').setAttribute('aria-pressed',!width);
        if (zoom !== 1) setZoom(1);
        full.scrollLeft = full.scrollTop = 0;
    }
    get('.width-mode').onclick = () => chooseFit(true);
    get('.whole-mode').onclick = () => chooseFit(false);
    function fitPortrait() {
        const portrait = viewer.classList.contains('inspecting') &&
            full.classList.contains('portrait') && mobile.matches;
        fitModes.hidden = !portrait;
        chooseFit(portrait && image.naturalHeight > image.naturalWidth * 2);
    }
    mobile.addEventListener('change', () => {
        if (viewer.classList.contains('inspecting') && full.classList.contains('portrait')) fitPortrait();
    });
    let inspectTrigger;
    function inspect(enabled) {
        if (enabled) inspectTrigger = document.activeElement;
        viewer.classList.toggle('inspecting', enabled);
        tools.hidden = !enabled;
        get('.thumbnails-toggle').hidden = enabled;
        const target = enabled ? get('.fit') : inspectTrigger === get('.thumbnails-toggle') ? inspectTrigger : full;
        if (standalone || viewer.open) target.focus({preventScroll:true});
        get('.viewer-body').scrollTop = 0;
        setZoom(1);
        fitPortrait();
    }
    get('.plus').onclick = () => setZoom(zoom+.5);
    get('.minus').onclick = () => setZoom(zoom-.5);
    get('.fit').onclick = () => inspect(false);
    get('.thumbnails-toggle').onclick = () => inspect(true);
    viewer.addEventListener('cancel', e => {
        if (viewer.classList.contains('inspecting')) {
            e.preventDefault();
            inspect(false);
        }
    });
    viewer.addEventListener('close', () => {
        if (viewer.open) return;
        clearTimeout(resetCopy);
        image = null;
        inspect(false);
    });
    full.onclick = e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (!image || image.hidden || full.hasAttribute('aria-busy')) return;
        if (!viewer.classList.contains('inspecting')) inspect(true);
        else if (!pan?.moved) setZoom(zoom === 1 ? 2 : 1);
        pan = null;
    };
    full.addEventListener('pointerdown', e => {
        pan = null;
        if (e.pointerType==='touch' || e.button !== 0) return;
        if (zoom<=1 && !full.classList.contains('fit-width')) return;
        full.setPointerCapture(e.pointerId);
        pan = { x:e.clientX, y:e.clientY, left:full.scrollLeft, top:full.scrollTop };
    });
    full.addEventListener('dragstart', e => e.preventDefault());
    full.addEventListener('pointermove', e => {
        if (!pan || !e.buttons) return;
        const dx = e.clientX-pan.x, dy = e.clientY-pan.y;
        if (Math.hypot(dx,dy)>4) pan.moved = true;
        full.scrollLeft = pan.left-dx;
        full.scrollTop = pan.top-dy;
    });

    let returnHash = '', returnToCard = false;
    function showFrame(index, navigating = true) {
        current = Number.isSafeInteger(index) ? (index+frames.length)%frames.length : 0;
        const hash = standalone ? '#screen/'+(current+1) : '#'+projectId+'/screen/'+(current+1);
        if (location.hash !== hash && (navigating || !standalone || location.hash.startsWith('#screen/'))) {
            // Modal sessions remain one entry. Standalone slide changes are traversable.
            const method = standalone && navigating ? 'pushState' : 'replaceState';
            history[method](history.state, '', new URL(hash, location.href));
        }
        const { src, alt } = frames[current];
        if (navigating && image && !image.hidden && image.getAttribute('src') === src) return;
        pan = touch = null;
        fitModes.hidden = true;
        full.classList.remove('fit-width','portrait');
        if (zoom !== 1) setZoom(1);
        full.scrollLeft = full.scrollTop = 0;
        get('.original').href = src;
        full.href = src;
        // Each request owns its node. A late decode cannot paint into another project.
        const frame = new Image();
        image = frame;
        frame.alt = alt;
        frame.decoding = 'async';
        frame.src = src;
        get('.thumbnails-toggle').disabled = get('.plus').disabled = true;
        full.setAttribute('aria-busy','true');
        full.replaceChildren(frame);
        caption.textContent = 'Loading screenshot…';
        frame.decode().then(() => {
            if (image !== frame) return;
            get('.thumbnails-toggle').disabled = get('.plus').disabled = false;
            full.classList.toggle('portrait', frame.naturalHeight > frame.naturalWidth);
            // A frame much wider than the others takes more of the stage's width, so it stands as tall as them.
            full.classList.toggle('wide', frame.naturalWidth > frame.naturalHeight * 1.9);
            full.removeAttribute('aria-busy');
            caption.textContent = alt;
            fitPortrait();
            if (navigating && full.classList.contains('portrait') && !viewer.classList.contains('inspecting')) {
                const body = get('.viewer-body');
                const stage = get('.showroom').getBoundingClientRect();
                const viewport = body.getBoundingClientRect();
                if (stage.top < viewport.bottom && stage.bottom > viewport.bottom) {
                    const overflow = get('.filmstrip').getBoundingClientRect().bottom - viewport.bottom;
                    body.scrollTop += Math.min(overflow + 8, Math.max(0,stage.top - viewport.top));
                }
            }
            if (!prefersStill()) frame.animate([{opacity:.72}, {opacity:1}], {duration:150});
        }, () => {
            if (image !== frame) return;
            full.removeAttribute('aria-busy');
            frame.hidden = true;
            const retry = document.createElement('button');
            retry.className = 'retry-frame';
            retry.textContent = 'Retry screenshot';
            retry.onclick = () => {
                full.focus({preventScroll:true});
                showFrame(current, false);
            };
            caption.replaceChildren('Screenshot unavailable. ', retry);
        });
        clearTimeout(resetCopy);
        copyLink.textContent = 'Copy link';
        report.querySelectorAll('[data-screen]').forEach(button =>
            button.setAttribute('aria-pressed', Number(button.dataset.screen) === current));
        get('.counter').textContent = (current+1) + ' / ' + frames.length;
        [...thumbs.children].forEach((btn, i) => btn.setAttribute('aria-pressed', i === current));
        const selected = thumbs.children[current];
        if (selected) {
            thumbs.scrollLeft = selected.offsetLeft-(thumbs.clientWidth-selected.offsetWidth)/2;
        }
    }

    function sharedFrame(value) {
        if (!/^[1-9]\d*$/.test(value)) return 0;
        const screen = Number(value);
        return Number.isSafeInteger(screen) && screen >= 1 ? screen-1 : 0;
    }

    const collection = standalone ? JSON.parse(document.getElementById('collection').textContent)
        : [...document.querySelectorAll('.directory details')].map(entry => ({
            entry, slug:entry.querySelector('.report').dataset.gallery,
            name:entry.querySelector('strong').textContent, types:entry.dataset.type.split(' ')
        }));
    let originSlug, activeCollection;
    function projectLinks(group) {
        const params = new URLSearchParams(location.search);
        const requested = params.get('filter');
        const matches = collection.filter(item => item.types.includes(requested));
        const entering = standalone || !viewer.open || !activeCollection?.some(item => item.slug === group);
        if (entering) {
            activeCollection = matches.some(item => item.slug === group) ? matches : collection;
        }
        const items = activeCollection;
        const position = items.findIndex(item => item.slug === group);
        if (entering) {
            originSlug = standalone && items.some(item => item.slug === params.get('from')) ? params.get('from') : group;
        }
        if (!standalone) get('.viewer-name').textContent = 'Project '+(position+1)+' / '+items.length;
        const context = new URLSearchParams();
        if (items !== collection) context.set('filter',requested);
        if (standalone) {
            const back = new URL('/',location.origin);
            back.search = context;
            back.hash = 'card-'+originSlug;
            get('.dismiss').href = get('.viewer-name').href = back;
        }
        context.set('from',originSlug);
        for (const [selector, step] of [['.case-prev',-1],['.case-next',1]]) {
            const item = items[(position+step+items.length)%items.length];
            const link = get(selector);
            link.querySelector('strong').textContent = item.name;
            link.href = '/projects/'+item.slug+'/?'+context;
            if (!standalone) link.onclick = event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                openProject(item.entry);
                get('.dismiss').focus();
            };
        }
    }

    function openProject(entry, start = 0) {
        const project = standalone ? viewer : entry.querySelector('.report');
        const poster = standalone ? image : project.querySelector('img');
        const group = project.dataset.gallery;
        const folder = galleryFolder(poster.dataset.full);
        const slides = projectGalleries[group];
        frames = slides
            ? slides.map(([file, alt, src]) => ({
                src: src || folder + file + '.webp', alt, thumb: folder+file+'-thumb.webp'
            }))
            : [{ src: poster.dataset.full, alt: poster.alt }];

        controls.hidden = thumbs.hidden = frames.length === 1;
        thumbs.replaceChildren();
        if (slides) frames.forEach((frame, index) => {
            const button = document.createElement('button');
            const thumbnail = new Image();
            button.type = 'button';
            button.setAttribute('aria-label', (index+1)+' of '+frames.length+' — '+frame.alt);
            thumbnail.loading = 'lazy';
            thumbnail.decoding = 'async';
            thumbnail.width = 64;
            thumbnail.height = 39;
            thumbnail.src = frame.thumb;
            thumbnail.alt = '';
            button.append(thumbnail);
            button.onclick = () => showFrame(index);
            thumbs.append(button);
        });

        if (!standalone) {
            const entries = [...document.querySelectorAll('.directory details')];
            const number = entries.indexOf(entry);
            const content = project.querySelector('.report-text').cloneNode(true);
            const title = content.querySelector('h3');
            get('#viewer-title').textContent = title.textContent;
            get('.case-head .summary').textContent = entry.dataset.summary;
            get('.case-head .eyebrow').textContent = [String(number+1).padStart(2,'0'),entry.querySelector('summary strong+span').textContent,entry.dataset.year].filter(Boolean).join('  /  ');
            viewer.style.setProperty('--tone', entry.dataset.tone);
            const links = content.querySelector('.actions');
            get('.case-head .actions').replaceChildren(...links.children);
            links.remove();
            title.remove();
            const story = document.createElement('section');
            story.className = 'story';
            const heading = document.createElement('h3');
            heading.textContent = 'Overview';
            const features = content.querySelector('ul');
            story.append(heading, content.querySelector('p'), features.previousElementSibling, features);
            content.className = 'build';
            report.replaceChildren(story,content);

        }
        projectId = standalone ? entry.dataset.slug : entry.id;
        const facts = get('.case-facts');
        const stack = report.querySelector('.build p').textContent.split(', ').slice(0,4);
        const technologies = document.createElement('span');
        technologies.className = 'case-stack';
        technologies.textContent = stack.map(name => name.replaceAll(' ', '\u00a0')).join(' · ');
        facts.replaceChildren(technologies);
        const headings = [...report.querySelectorAll('.build h4, .build .topic')];
        const results = headings.find(h => h.textContent === 'Results');
        for (const target of [headings.find(h => h.textContent === 'Architecture'), results]) {
            if (!target) continue;
            const jump = document.createElement('button');
            const metric = target.nextElementSibling?.querySelector('strong[data-metric]');
            jump.textContent = metric
                ? target.dataset.jump+' · '+metric.textContent+' · See evaluation'
                : target.dataset.jump || target.textContent;
            jump.onclick = () => {
                target.tabIndex = -1;
                target.focus({preventScroll:true});
                target.scrollIntoView({block:'center',behavior:prefersStill()?'instant':'smooth'});
            };
            facts.append(jump);
        }
        projectLinks(group);
        addTour(group);
        if (!standalone && !viewer.open) {
            returnToCard = location.hash.split('/')[0] === '#'+entry.id;
            returnHash = returnToCard ? '#card-'+group : location.hash;
            viewer.showModal();
        }
        get('.viewer-body').scrollTop = 0;
        showFrame(start < frames.length ? start : 0, false);
    }

    get('.previous').onclick = () => showFrame(current-1);
    get('.next').onclick = () => showFrame(current+1);
    if (!standalone) get('.dismiss').onclick = () => viewer.close();
    viewer.addEventListener('click', e => {
        if (!standalone && e.target === viewer) viewer.close();
    });
    const keyTarget = standalone ? document : viewer;
    keyTarget.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
        if (thumbs.contains(e.target) && (e.key === 'Home' || e.key === 'End')) {
            e.preventDefault();
            showFrame(e.key === 'Home' ? 0 : frames.length-1);
            thumbs.children[current].focus({preventScroll:true});
            return;
        }
        if (full.classList.contains('fit-width') && ['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)) {
            e.preventDefault();
            const page = full.clientHeight * .9;
            const distance = {ArrowDown:60, ArrowUp:-60, PageDown:page, PageUp:-page,
                Home:-full.scrollHeight, End:full.scrollHeight};
            full.scrollBy({top:distance[e.key]});
            return;
        }
        if (zoom > 1 && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
            e.preventDefault();
            full.scrollBy({left: e.key === 'ArrowLeft' ? -60 : e.key === 'ArrowRight' ? 60 : 0,
                top: e.key === 'ArrowUp' ? -60 : e.key === 'ArrowDown' ? 60 : 0});
            return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            showFrame(current+(e.key === 'ArrowLeft' ? -1 : 1));
            if (thumbs.contains(e.target)) thumbs.children[current].focus({preventScroll:true});
        }
    });
    full.addEventListener('touchstart', e => {
        touch = e.touches.length === 1 && zoom === 1 ? e.touches[0] : null;
    }, { passive:true });
    full.addEventListener('touchcancel', () => { touch = null; });
    full.addEventListener('touchend', e => {
        if (!touch || zoom>1 || e.touches.length || frames.length === 1) return;
        const dx = e.changedTouches[0].clientX - touch.clientX;
        const dy = e.changedTouches[0].clientY - touch.clientY;
        if (Math.abs(dx) > Math.max(36, Math.abs(dy)*1.3)) {
            if (e.cancelable) e.preventDefault();
            showFrame(current + (dx<0 ? 1 : -1));
        }
        touch = null;
    });

    if (standalone) {
        const start = () => sharedFrame(location.hash.match(/^#screen\/(\d+)$/)?.[1]);
        openProject(viewer, start());
        function restoreSlide() {
            const requested = start();
            const index = requested < frames.length ? requested : 0;
            if (index !== current || (location.hash.startsWith('#screen/') &&
                location.hash !== '#screen/'+(index+1))) showFrame(index, false);
        }
        window.addEventListener('popstate', restoreSlide);
        window.addEventListener('hashchange', restoreSlide);
        window.addEventListener('keydown', e => {
            if (e.key === 'Escape' && viewer.classList.contains('inspecting')) inspect(false);
        });
        return;
    }

    // Keep the native details and the same content available without JS.
    document.querySelectorAll('.directory summary, .feature a[data-entry]').forEach(trigger => {
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.addEventListener('click', e => {
            if (trigger.matches('a') && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
            e.preventDefault();
            const entry = trigger.closest('details') || document.getElementById(trigger.dataset.entry || trigger.hash.slice(1));
            openProject(entry, Number(trigger.dataset.frame) || 0);
        });
    });

    viewer.addEventListener('close', () => {
        if (!viewer.open && location.hash.startsWith('#'+projectId+'/screen/')) {
            history.replaceState(history.state, '', location.pathname+location.search+returnHash);
            if (returnToCard) {
                const card = document.getElementById(returnHash.slice(1));
                card?.scrollIntoView({block:'center',behavior:'instant'});
                card?.querySelector('summary').focus({preventScroll:true});
            }
        }
    });

    function revealEntry() {
        const [id, slide] = location.hash.slice(1).split('/screen/');
        const target = document.getElementById(id);
        if (target instanceof HTMLDetailsElement) {
            openProject(target, sharedFrame(slide));
        }
        else if (viewer.open) viewer.close();
    }
    window.addEventListener('hashchange', revealEntry);
    revealEntry();
})();
