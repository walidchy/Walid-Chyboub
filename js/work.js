// Browse the project index without opening a dialog for each entry.
(() => {
    const archive = document.querySelector('#archive');
    const rows = [...document.querySelectorAll('.directory details')];
    const filters = [...document.querySelectorAll('.filters button')];
    const counter = document.querySelector('#total');
    const desktop = matchMedia('(min-width: 981px)');
    // A project is called new for the first sixty days after its data-added.
    const fresh = row => Date.now() - Date.parse(row.dataset.added) < 60*864e5;
    const matching = type => rows.filter(row => type === 'all' || row.dataset.type.split(' ').includes(type));

    function stackFor(project) {
        const stack = document.createElement('div');
        stack.className = 'stack';
        project.querySelector('h4 + p').textContent.split(', ').slice(0,4).forEach(name => {
            const chip = document.createElement('span');
            chip.textContent = name;
            stack.append(chip);
        });
        return stack;
    }

    if (document.getElementById('viewer').showModal) {
        rows.forEach(row => {
            const card = document.createElement('article');
            card.className = 'project-card';
            card.id = 'card-' + row.querySelector('.report').dataset.gallery;
            card.style.setProperty('--tone', row.dataset.tone);
            const report = row.querySelector('.report');
            const name = row.querySelector('strong').textContent;
            const image = report.querySelector('img').cloneNode();
            image.alt = '';
            // A cover may frame one part of its screen: the part's left, top, width and height, then the frame's full width, in the frame's own pixels.
            const [left,top,width,height,across] = (image.dataset.crop || '').split(' ').map(Number), zoom = image.dataset.crop ? across/width : 1;
            // The 800 px preview already covers a phone's card at three pixels per point. Elsewhere it is the whole frame, or
            // its half (tools/cards.cjs) where a cover, 528 px at its widest, shows no more than that.
            if (!navigator.connection?.saveData && matchMedia('(min-width: 601px)').matches) {
                const widest = Math.ceil(528*zoom);
                image.srcset = `/images/cards/${report.dataset.gallery}-cover.webp 720w, ${image.dataset.full} 1440w`;
                image.sizes = `(max-resolution:${(720/widest).toFixed(2)}dppx) ${widest}px, 1440px`;
                image.src = image.dataset.full;
            }
            image.decoding = 'async';
            const summary = row.querySelector('summary');
            // Speech control users say what they see, so the name starts with the visible words.
            summary.setAttribute('aria-label',summary.textContent.trim().replace(/\s+/g,' ')+': preview the gallery');
            summary.title = 'Preview gallery';
            const cover = document.createElement('span');
            cover.className = 'cover';
            if (fresh(row)) cover.dataset.sign = 'New';
            const browser = document.createElement('span');
            browser.className = 'window';
            if (image.dataset.crop) {
                const crop = document.createElement('span');
                crop.className = 'crop';
                crop.style.setProperty('--shape',width/height);
                crop.style.setProperty('--zoom',zoom);
                crop.style.setProperty('--left',left/width);
                crop.style.setProperty('--top',top/width);
                crop.append(image);
                browser.append(crop);
            } else browser.append(image);
            cover.append(browser);
            if (image.dataset.phone) {
                const phone = document.createElement('span');
                phone.className = 'phone';
                const mobile = new Image();
                mobile.loading = 'lazy';
                mobile.decoding = 'async';
                mobile.alt = '';
                // Cut to the size it is shown at (tools/cards.cjs): fourteen whole screenshots would fill the memory of a phone.
                mobile.src = '/images/cards/'+report.dataset.gallery+'-phone.webp';
                phone.append(mobile);
                cover.append(phone);
            }
            summary.prepend(cover);
            summary.dataset.screens = projectGalleries[report.dataset.gallery].length;
            const description = document.createElement('p');
            description.textContent = row.dataset.summary;
            const links = report.querySelector('.actions').cloneNode(true);
            const study = document.createElement('a');
            study.href = '/projects/' + report.dataset.gallery + '/';
            study.textContent = 'Case study';
            links.prepend(study);
            for (const link of links.children) {
                link.className = '';
                link.setAttribute('aria-label', link.textContent + ' for ' + name);
            }
            row.before(card);
            card.append(row, description, stackFor(report), links);
        });
        function applyFilter(type) {
            filters.forEach(item => item.setAttribute('aria-pressed', item.dataset.filter === type));
            const chosen = matching(type);
            for (const row of rows) {
                const card = row.parentElement;
                card.hidden = !chosen.includes(row);
                const study = card.querySelector(':scope > .actions a');
                const slug = row.querySelector('.report').dataset.gallery;
                const query = type === 'all' ? '' : '?filter='+type+'&from='+slug;
                study.href = '/projects/'+slug+'/'+query;
            }
            counter.textContent = String(chosen.length).padStart(2,'0');
        }
        function restoreIndex() {
            const requested = new URLSearchParams(location.search).get('filter');
            applyFilter(filters.some(item => item.dataset.filter === requested) ? requested : 'all');
            const card = document.getElementById(location.hash.slice(1));
            if (card?.classList.contains('project-card')) {
                if (card.hidden) {
                    const url = new URL(location.href);
                    url.searchParams.delete('filter');
                    history.replaceState(history.state,'',url);
                    applyFilter('all');
                }
                requestAnimationFrame(() => {
                    card.scrollIntoView({block:'center',behavior:'instant'});
                    card.querySelector('summary').focus({preventScroll:true});
                });
            }
        }
        filters.forEach(button => button.dataset.count = matching(button.dataset.filter).length);
        filters.forEach(button => button.addEventListener('click', () => {
            const type = button.dataset.filter;
            const url = new URL(location.href);
            if (type === 'all') url.searchParams.delete('filter');
            else url.searchParams.set('filter',type);
            url.hash = 'archive';
            if (url.href !== location.href) history.pushState(history.state, '', url);
            applyFilter(type);
        }));
        restoreIndex();
        window.addEventListener('popstate', restoreIndex);
        document.querySelector('.filters').hidden = false;
        archive.classList.add('browse');
    }

    // Each horizontal segment on a featured screen matches one gallery frame.
    document.querySelectorAll('.display').forEach(link => {
        const project = document.getElementById(link.dataset.entry).querySelector('.report');
        const group = project.dataset.gallery;
        const slides = projectGalleries[group] || [];
        const original = link.querySelector('img');
        const report = project.querySelector('img');
        const full = report.dataset.full;
        const poster = navigator.connection?.saveData ? { src: report.getAttribute('src'), srcset: '', alt: original.alt }
            : { src: original.getAttribute('src'), srcset: original.srcset, alt: original.alt };
        const counts = document.createElement('span');
        counts.className = 'segments';
        counts.setAttribute('aria-hidden', 'true');
        slides.forEach(() => counts.append(document.createElement('i')));
        link.append(counts);
        const intro = link.previousElementSibling;
        intro.querySelector('.actions').before(stackFor(project));

        let previewRequest = 0;
        function select(index) {
            if (link.dataset.frame === String(index)) return;
            const slide = slides[index];
            link.dataset.frame = index;
            const request = ++previewRequest;
            const src = index ? slide[2] || galleryFolder(full)+slide[0]+'.webp' : poster.src;
            function display() {
                if (request !== previewRequest) return;
                original.srcset = index ? '' : poster.srcset;
                original.src = src;
                original.alt = index ? slide[1] : poster.alt;
            }
            if (!index) display();
            else {
                const candidate = new Image();
                candidate.src = src;
                candidate.decode().then(display, () => {
                    if (request === previewRequest) select(0);
                });
            }
            [...counts.children].forEach((child,i) => child.classList.toggle('lit', i === index));
        }
        select(0);
        let scheduled = 0;
        let pointer;
        function previewAtPointer() {
            scheduled = 0;
            const e = pointer;
            const box = link.getBoundingClientRect();
            const x = Math.max(0, Math.min(.999, (e.clientX-box.left)/box.width));
            const y = (e.clientY-box.top)/box.height;
            link.style.setProperty('--tilt', (x-.5)*12+'deg');
            link.style.setProperty('--pitch', (.5-y)*10+'deg');
            if (slides.length) select(Math.floor(x*slides.length));
        }
        link.addEventListener('pointermove', e => {
            if (e.pointerType === 'touch' || !desktop.matches || document.documentElement.classList.contains('paused')) return;
            pointer = e;
            if (!scheduled) scheduled = requestAnimationFrame(previewAtPointer);
        });
        link.addEventListener('pointerleave', () => {
            cancelAnimationFrame(scheduled);
            scheduled = 0;
            link.style.removeProperty('--tilt');
            link.style.removeProperty('--pitch');
            select(0);
        });
    });
})();
