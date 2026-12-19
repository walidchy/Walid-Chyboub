const projectGalleries = {
    'books-library': [
        ["home", "English landing page and subject filters"],
        ["catalog", "Science results from Open Library"],
        ["lists", "Reading lists with three saved books"],
        ["favorites", "Favorite titles restored after navigation"],
        ["ar", "Right-to-left Arabic home screen on mobile"],
    ],
    'notebookcw': [
        ["source", "PDF added to a new study notebook"],
        ["question", "Draft question with two uploaded study sources"],
        ["image", "Draft illustration prompt in the image generator"],
        ["mobile", "Chat workspace with two PDF sources on a phone"],
    ],
    'security-lab': [
        ["react", "React sign-in form with a fictional username"],
        ["angular", "Angular sign-in form for comparison"],
        ["react-mobile", "React form at phone width"],
        ["angular-mobile", "Angular form at phone width"],
    ],
    'moviesports': [
        ["home", "Movie spotlight and fictional catalog"],
        ["details", "Last Light synopsis and film details"],
        ["football", "Football fixtures from the sample feed"],
        ["basketball", "NBA schedule with fictional games"],
        ["saved", "Saved movies and collection statistics on mobile"],
    ],
    'devbrain-ai': [
        ["assistant", "Local Ollama answer with evidence from Orbit Ledger"],
        ["source", "Orbit Ledger TypeScript source in the public demo"],
        ["evidence", "Package evidence for the sample repository"],
        ["storage", "Local storage boundary and runtime architecture"],
        ["guide", "Mobile operating guide for setting up a workspace"],
    ],
    'daleel': [
        ["directory", "Directory of eight Moroccan services"],
        ["checklist", "First passport application in French"],
        ["darija", "Passport renewal in Moroccan Darija"],
        ["mobile", "Remaining documents on a phone"],
        ["jobs", "Public sector application checklist"],
        ["train", "Planning a rail journey in Darija"],
    ],
    'sentinel-ai': [
        ["dashboard", "Event volume and severity in the synthetic demo"],
        ["live-events", "Application events with synthetic telemetry"],
        ["alert-investigation", "Evidence behind a detection"],
        ["incident-timeline", "Investigation history in the incident timeline"],
        ["model-comparison", "Experiment comparison in ML Studio"],
        ["mobile-console", "Security overview on a phone"],
    ],
    'lifeos': [
        ["dashboard", "Daily priorities and workspace overview"],
        ["tasks", "Task management and progress"],
        ["calendar", "Weekly planning in the calendar"],
        ["finance", "Budget and spending overview"],
        ["study", "Study objectives on mobile"],
        ["notes", "Personal knowledge notes"],
    ],
    'autosphere': [
        ["homepage", "Vehicle search and branch selection"],
        ["catalog", "Rental catalog and vehicle filters"],
        ["booking", "Rental quote and reservation review"],
        ["customer", "Customer account and reservations"],
        ["operations", "Owner operations dashboard"],
        ["fleet", "Fleet inventory with vehicle search"],
    ],
    'food-relay': [
        ["dashboard", "Coordinator dashboard with urgent pickups"],
        ["pickups", "Confirmed collection window in the pickup planner"],
        ["dispatch", "Site instructions and receipt deadlines"],
        ["receipt-followups", "Follow-up for an overdue receipt"],
        ["discrepancies", "Reconciliation of a partial delivery"],
        ["mobile-receipt", "French receipt confirmation on a phone"],
    ],
};

(() => {
    const viewer = document.getElementById('viewer');
    const standalone = viewer.matches('main');
    if (!standalone && !viewer.showModal) return;
    const prefersStill = () => document.documentElement.classList.contains('paused') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches;
    const get = selector => viewer.querySelector(selector);
    const image = get('.lightbox img');
    const full = get('.lightbox');
    const controls = get('.gallery-controls');
    const thumbs = get('.thumbs');
    const caption = get('figcaption');
    const report = get('.report-copy');
    let frames = [], current = 0, touch;

    const tours = {
        'books-library': [["Browse science", 1], ["Compare lists", 2], ["View favorites", 3]],
        'notebookcw': [["Draft a question", 1], ["Prepare an illustration", 2], ["View mobile chat", 3]],
        'security-lab': [["Compare Angular", 1], ["React on mobile", 2], ["Angular on mobile", 3]],
        'moviesports': [["Inspect a film", 1], ["Browse fixtures", 2], ["Open saved movies", 4]],
        'devbrain-ai': [["Read source", 1], ["Check package evidence", 2], ["Inspect storage", 3]],
        daleel: [['Prepare a renewal',2],['Find a job',4],['Plan a trip',5]],
        'sentinel-ai': [['Trace an alert',2],['Inspect the timeline',3],['Compare models',4]],
        lifeos: [['Plan a week',2],['Review a budget',3],['Open study goals',4]],
        autosphere: [['Browse vehicles',1],['Review a booking',2],['Manage the fleet',5]],
        'food-relay': [['Plan a pickup',1],['Dispatch a delivery',2],['Reconcile a shortage',4]]
    };

    const copyLink = get('.share-frame');
    let projectId, resetCopy;
    copyLink.hidden = !navigator.clipboard;
    copyLink.onclick = async () => {
        const url = new URL('/projects/'+projectId.replace(/^info-/,'')+'/', document.querySelector('link[rel=canonical]').href);
        url.hash = 'screen/'+(current+1);
        try {
            await navigator.clipboard.writeText(url.href);
            copyLink.textContent = 'Link copied';
        } catch {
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
        for (const [title,index] of tours[group]) {
            const button = document.createElement('button');
            button.dataset.screen = index;
            button.textContent = title;
            button.onclick = () => {
                showFrame(index);
                if (get('.lightbox').getBoundingClientRect().top < viewer.getBoundingClientRect().top) {
                    get('.viewer-body').scrollTo({top:0,behavior:prefersStill()?'instant':'smooth'});
                    full.focus({preventScroll:true});
                }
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
        get('.scale').textContent = Math.round(100*zoom)+'%';
        get('.minus').disabled = zoom===1;
        get('.plus').disabled = zoom===5;
    }
    function inspect(enabled) {
        viewer.classList.toggle('inspecting', enabled);
        tools.hidden = !enabled;
        get('.thumbnails-toggle').hidden = enabled;
        const target = enabled ? get('.fit') : full;
        target.focus({preventScroll:true});
        get('.viewer-body').scrollTop = 0;
        setZoom(1);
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
    viewer.addEventListener('close', () => inspect(false));
    full.onclick = e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (!viewer.classList.contains('inspecting')) inspect(true);
        else if (!pan?.moved) setZoom(zoom === 1 ? 2 : 1);
        pan = null;
    };
    full.addEventListener('pointerdown', e => {
        pan = null;
        if (zoom<=1 || e.pointerType==='touch') return;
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

    function showFrame(index) {
        current = Number.isSafeInteger(index) ? (index+frames.length)%frames.length : 0;
        const { src, alt } = frames[current];
        setZoom(1);
        get('.original').href = src;
        full.href = src;
        image.alt = alt;
        image.src = src;
        if (!prefersStill()) image.animate([
            {opacity:.38, transform:'translateY(8px) scale(.98)'},
            {opacity:1, transform:'none'}
        ], {duration:320,easing:'ease-out'});
        caption.textContent = alt;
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

    function openProject(entry, start = 0) {
        const project = standalone ? viewer : entry.querySelector('.report');
        const poster = standalone ? image : project.querySelector('img');
        const group = project.dataset.gallery;
        const folder = 'images/galleries/' + group + '/';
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
            thumbnail.src = frame.thumb;
            thumbnail.alt = frame.alt;
            button.append(thumbnail);
            button.onclick = () => showFrame(index);
            thumbs.append(button);
        });

        if (!standalone) {
            const entries = [...document.querySelectorAll('.directory details')];
            const number = entries.indexOf(entry);
            const nextProject = entries[(number+1)%entries.length];
            const content = project.querySelector('.report-text').cloneNode(true);
            const title = content.querySelector('h3');
            get('#viewer-title').textContent = title.textContent;
            get('.case-head .summary').textContent = entry.dataset.summary;
            get('.case-head .eyebrow').textContent = [String(number+1).padStart(2,'0'),entry.querySelector('summary span:last-child').textContent,entry.dataset.year].filter(Boolean).join('  /  ');
            viewer.style.setProperty('--tone', entry.dataset.tone);
            get('.viewer-name').textContent = 'Project '+(number+1)+' / '+entries.length;
            const links = content.querySelector('.actions');
            get('.case-head .actions').replaceChildren(...links.children);
            links.remove();
            title.remove();
            const story = document.createElement('section');
            story.className = 'story';
            const heading = document.createElement('h3');
            heading.textContent = 'The project';
            story.append(heading, content.querySelector('p'));
            content.className = 'build';
            report.replaceChildren(story,content);
            get('.case-next strong').textContent = nextProject.querySelector('strong').textContent;
            get('.case-next').href = '/projects/'+nextProject.id.replace(/^info-/,'')+'/';
            get('.case-next').onclick = event => {
                if (event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                openProject(nextProject);
                get('.dismiss').focus();
            };
        }
        projectId = standalone ? entry.dataset.slug : entry.id;
        addTour(group);
        if (!standalone && !viewer.open) viewer.showModal();
        get('.viewer-body').scrollTop = 0;
        showFrame(start);
    }

    get('.previous').onclick = () => showFrame(current-1);
    get('.next').onclick = () => showFrame(current+1);
    if (!standalone) get('.dismiss').onclick = () => viewer.close();
    viewer.addEventListener('click', e => {
        if (!standalone && e.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            showFrame(current+(e.key === 'ArrowLeft' ? -1 : 1));
        }
    });
    full.addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive:true });
    full.addEventListener('touchend', e => {
        if (!touch || zoom>1 || frames.length === 1) return;
        const dx = e.changedTouches[0].clientX - touch.clientX;
        const dy = e.changedTouches[0].clientY - touch.clientY;
        if (Math.abs(dx) > Math.max(36, Math.abs(dy)*1.3)) {
            e.preventDefault();
            showFrame(current + (dx<0 ? 1 : -1));
        }
        touch = null;
    });

    if (standalone) {
        const start = () => Math.max(0,(Number(location.hash.split('/')[1]) || 1)-1);
        openProject(viewer, start());
        window.addEventListener('hashchange', () => showFrame(start()));
        window.addEventListener('keydown', e => {
            if (e.key === 'Escape' && viewer.classList.contains('inspecting')) inspect(false);
        });
        return;
    }

    // Keep the native details and the same content available without JS.
    document.querySelectorAll('.directory summary, .feature a[data-entry]').forEach(trigger => {
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.addEventListener('click', e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            const entry = trigger.closest('details') || document.getElementById(trigger.dataset.entry || trigger.hash.slice(1));
            openProject(entry, Number(trigger.dataset.frame) || 0);
        });
    });

    function revealEntry() {
        const [id, slide] = location.hash.slice(1).split('/screen/');
        const target = document.getElementById(id);
        if (target instanceof HTMLDetailsElement) {
            const n = Number(slide);
            openProject(target, Number.isSafeInteger(n) && n>0 ? n-1 : 0);
        }
        else if (viewer.open) viewer.close();
    }
    window.addEventListener('hashchange', revealEntry);
    revealEntry();
})();
