// Browse the project index without opening a dialog for each entry.
(() => {
    const archive = document.querySelector('#archive');
    const preview = document.querySelector('.index-preview');
    const rows = [...document.querySelectorAll('.directory details')];
    const filters = [...document.querySelectorAll('.filters button')];
    const counter = document.querySelector('#total');
    const desktop = matchMedia('(min-width: 981px)');

    function highlight(row) {
        if (row.classList.contains('selected')) return;
        rows.forEach(item => item.classList.toggle('selected', item === row));
        const source = row.querySelector('.report img');
        const cover = new Image();
        cover.alt = '';
        cover.loading = 'lazy';
        cover.src = source.src;
        const stack = row.querySelector('h4 + p').textContent.split(', ').slice(0,4);
        preview.querySelector('.screen').replaceChildren(cover);
        preview.querySelector('strong').textContent = row.querySelector('strong').textContent;
        preview.querySelector('.micro').textContent = stack.join('  /  ');
        preview.setAttribute('aria-label', 'Open ' + row.querySelector('strong').textContent);
        preview.onclick = () => row.querySelector('summary').click();
    }

    if (document.getElementById('viewer').showModal) {
        rows.forEach(row => {
            const summary = row.querySelector('summary');
            summary.addEventListener('pointerenter', () => highlight(row));
            summary.addEventListener('focus', () => highlight(row));
            const thumbnail = row.querySelector('img').cloneNode();
            thumbnail.className = 'mini';
            thumbnail.alt = '';
            summary.prepend(thumbnail);
        });
        filters.forEach(button => button.addEventListener('click', () => {
            filters.forEach(item => item.setAttribute('aria-pressed', item === button));
            const type = button.dataset.filter;
            rows.forEach(row => row.hidden = type !== 'all' && !row.dataset.type.split(' ').includes(type));
            const visible = rows.filter(row => !row.hidden);
            counter.textContent = String(visible.length).padStart(2,'0');
            highlight(visible[0]);
        }));
        document.querySelector('.filters').hidden = false;
        highlight(rows[0]);
        archive.classList.add('browse');
        preview.hidden = !desktop.matches;
        desktop.addEventListener('change', () => preview.hidden = !desktop.matches);
    }

    // Each horizontal segment on a featured screen matches one gallery frame.
    document.querySelectorAll('.display').forEach(link => {
        const project = document.getElementById(link.dataset.entry).querySelector('.report');
        const group = project.dataset.gallery;
        const slides = projectGalleries[group] || [];
        const original = link.querySelector('img');
        const poster = { src: original.src, alt: original.alt };
        const counts = document.createElement('span');
        counts.className = 'segments';
        counts.setAttribute('aria-hidden', 'true');
        slides.forEach(() => counts.append(document.createElement('i')));
        link.append(counts);
        const intro = link.previousElementSibling;
        const stack = document.createElement('div');
        stack.className = 'stack';
        project.querySelector('h4 + p').textContent.split(', ').slice(0,4).forEach(name => {
            const chip = document.createElement('span');
            chip.textContent = name;
            stack.append(chip);
        });
        intro.querySelector('.actions').before(stack);

        function select(index) {
            if (link.dataset.frame === String(index)) return;
            const slide = slides[index];
            link.dataset.frame = index;
            original.src = index ? slide[2] || 'images/galleries/'+group+'/'+slide[0]+'.webp' : poster.src;
            original.alt = index ? slide[1] : poster.alt;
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
            if (!document.documentElement.classList.contains('paused')) {
                link.style.setProperty('--tilt', (x-.5)*12+'deg');
                link.style.setProperty('--pitch', (.5-y)*10+'deg');
            }
            if (slides.length) select(Math.floor(x*slides.length));
        }
        link.addEventListener('pointermove', e => {
            if (e.pointerType === 'touch' || !desktop.matches) return;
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
