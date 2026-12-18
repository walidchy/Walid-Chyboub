const projectGalleries = {
    'sentinel-ai': [
        ['dashboard', 'Security dashboard with synthetic activity', 'images/sentinel-ai.png'],
        ['live-events', 'Live event explorer with synthetic telemetry'],
        ['alert-investigation', 'Alert investigation and detection evidence'],
        ['incident-timeline', 'Incident timeline and investigation history'],
        ['dataset-inspection', 'Dataset inspection and feature distributions'],
        ['model-comparison', 'ML Studio experiment comparison'],
        ['mobile-console', 'Security overview in light mode on mobile', null, true],
    ],
    lifeos: [
        ['dashboard', 'Workspace dashboard'],
        ['tasks', 'Task management'],
        ['calendar', 'Calendar and planning'],
        ['finance', 'Budget and finance'],
        ['study', 'Study objectives on mobile', null, true],
        ['notes', 'Knowledge notes'],
    ],
    autosphere: [
        ['homepage', 'AutoSphere marketplace homepage', 'images/autosphere.jpg'],
        ['catalog', 'Rental catalog and vehicle filters'],
        ['booking', 'Rental quote and reservation review'],
        ['customer', 'Customer account and reservations'],
        ['operations', 'Owner operations dashboard'],
        ['fleet', 'Fleet inventory with vehicle search'],
        ['editor', 'Vehicle editor with grouped listing details'],
        ['finance', 'Financial reporting'],
        ['mobile', 'Rental quote on mobile', null, true],
    ],
    'food-relay': [
        ['dashboard', 'Coordinator dashboard with pickups and urgent work', 'images/food-relay.jpg'],
        ['pickups', 'Pickup planner with a confirmed collection window'],
        ['dispatch', 'Dispatch queue with site instructions and receipt deadline settings'],
        ['receipt-followups', 'Late receipt and scheduled follow-up in the dispatch queue'],
        ['discrepancies', 'Partial reconciliation of a delivery shortage'],
        ['reports', 'Donation and receipt reports with CSV export'],
        ['team', 'Partner organizations and operational contacts'],
        ['mobile-receipt', 'Receiving site confirmation in French on mobile', null, true],
        ['mobile-dashboard', 'Donation dashboard on mobile', null, true],
        ['mobile-navigation', 'Workspace navigation and account controls on mobile', null, true],
    ],
};

(() => {
    const viewer = document.getElementById('viewer');
    if (!viewer.showModal) return;
    const get = selector => viewer.querySelector(selector);
    const image = get('.lightbox img');
    const full = get('.lightbox');
    const controls = get('.gallery-controls');
    const thumbs = get('.thumbs');
    const caption = get('figcaption');
    const report = get('.report-copy');
    let frames = [], current = 0, touch;

    function showFrame(index) {
        current = (index+frames.length)%frames.length;
        const { src, alt } = frames[current];
        full.href = src;
        image.alt = alt;
        image.src = src;
        caption.textContent = alt;
        get('.counter').textContent = (current+1) + ' / ' + frames.length;
        [...thumbs.children].forEach((btn, i) => btn.setAttribute('aria-pressed', i === current));
        const selected = thumbs.children[current];
        if (selected) {
            thumbs.scrollLeft = selected.offsetLeft-(thumbs.clientWidth-selected.offsetWidth)/2;
        }
    }

    function openProject(entry, start = 0) {
        const project = entry.querySelector('.report');
        const poster = project.querySelector('img');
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

        report.replaceChildren(project.querySelector('.report-text').cloneNode(true));
        report.querySelector('h3').id = 'viewer-title';
        get('.viewer-name').textContent = entry.querySelector('summary strong').textContent;
        if (entry.dataset.year) {
            const year = document.createElement('p');
            year.className = 'micro year';
            year.textContent = entry.dataset.year;
            report.querySelector('h3').before(year);
        }
        viewer.showModal();
        get('.viewer-body').scrollTop = 0;
        showFrame(start);
    }

    get('.previous').onclick = () => showFrame(current-1);
    get('.next').onclick = () => showFrame(current+1);
    get('.dismiss').onclick = () => viewer.close();
    viewer.addEventListener('click', e => {
        if (e.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            showFrame(current+(e.key === 'ArrowLeft' ? -1 : 1));
        }
    });
    full.addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive:true });
    full.addEventListener('touchend', e => {
        if (!touch || frames.length === 1) return;
        const dx = e.changedTouches[0].clientX - touch.clientX;
        const dy = e.changedTouches[0].clientY - touch.clientY;
        if (Math.abs(dx) > Math.max(36, Math.abs(dy)*1.3)) {
            e.preventDefault();
            showFrame(current + (dx<0 ? 1 : -1));
        }
        touch = null;
    });

    // Keep the native details and the same content available without JS.
    document.querySelectorAll('.directory summary, .feature a[href^="#info-"], #about a[href="#food-relay"]').forEach(trigger => {
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.addEventListener('click', e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            const entry = trigger.closest('details') || document.querySelector(trigger.hash);
            openProject(entry, Number(trigger.dataset.frame) || 0);
        });
    });

    function revealEntry() {
        const target = document.getElementById(location.hash.slice(1));
        if (target instanceof HTMLDetailsElement) openProject(target);
        else if (viewer.open) viewer.close();
    }
    window.addEventListener('hashchange', revealEntry);
    revealEntry();
})();
