(() => {
    const map = document.getElementById('atlas');
    const viewer = document.getElementById('viewer');
    if (!map.showModal) return;
    const stage = map.querySelector('#system');
    const projects = [...document.querySelectorAll('.directory details')];
    document.querySelectorAll('.map-count, #map-total').forEach(el=>el.textContent=projects.length);
    const info = map.querySelector('.coordinates');
    const thumbnail = map.querySelector('.destination img');
    const selection = { angle:-2.57, tilt:1, selected:0, time:0, flight:0 };
    let chart, request, previous = 0, departure = null, follow = false;
    const assistant = document.getElementById('assistant');
    let buttons, opening, trigger;
    // The project viewer stays usable if loading the sky ever fails.
    const launch=map.querySelector('.launch');
    function orient(){
        if (!chart) return;
        follow=true;
        if (paused) selection.angle = nearest(chart.front(selection.selected,selection.time));
    }
    function makeButton(entry,index) {
        const button = document.createElement('button');
        const label = document.createElement('span');
        const title = entry.querySelector('strong').textContent;
        button.className = 'world';
        button.setAttribute('aria-label', title);
        label.textContent = title;
        label.dataset.number = String(index+1).padStart(2,'0');
        button.append(label);
        button.onclick = () => select(index);
        map.querySelector('.worlds').append(button);
        return button;
    }

    function select(index) {
        if (departure !== null) return;
        selection.selected = (index+projects.length)%projects.length;
        const project = projects[selection.selected];
        buttons.forEach((button,i) => button.setAttribute('aria-pressed', i === selection.selected));
        thumbnail.src = project.querySelector('.report img').src;
        info.querySelector('span').textContent = String(selection.selected+1).padStart(2,'0')+' / '+
            project.querySelector('summary span:last-child').textContent;
        info.querySelector('h3').textContent = project.querySelector('strong').textContent;
        info.querySelector('p').textContent = project.querySelector('h4 + p').textContent.split(', ').slice(0,4).join(' · ');
        // The camera glides round to bring the chosen world to the front.
        orient();
        update();
    }

    function nearest(target) {
        return target+Math.round((selection.angle-target)/(Math.PI*2))*Math.PI*2;
    }

    function update() {
        if (chart && !request && map.open && !viewer.open && !document.hidden) request = requestAnimationFrame(draw);
    }

    function draw(now) {
        request = null;
        if (!map.open || viewer.open || document.hidden) return;
        if (!paused && !drag && departure===null && now-previous<(stage.clientWidth<650?30:14)) return update();
        const dt = Math.min(.05,(now-previous)/1000);
        previous = now;
        if (!paused) {
            selection.time += dt;
            if (!drag && Math.abs(speed)>.005) {
                selection.angle += speed*dt;
                speed *= Math.exp(-dt*4.5);
            } else if (follow && !drag) {
                const target = nearest(chart.front(selection.selected,selection.time));
                selection.angle += (target-selection.angle)*(1-Math.exp(-dt*2.4));
            }
        }
        if (departure !== null) {
            const progress = paused ? 1 : Math.min(1,Math.max(0,(now-departure)/760));
            selection.flight = progress*progress*(3-2*progress);
            if (progress >= 1) {
                arrive();
                return;
            }
        }
        chart.render(selection);
        if (!paused) update();
    }

    function resize() {
        if (!map.open) return;
        chart.resize();
        update();
    }

    // Preserve normal button taps until a drag crosses the movement threshold.
    let drag, speed = 0, lastDrag = 0;
    stage.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || departure !== null) return;
        speed = 0;
        drag = { id:e.pointerId, x:e.clientX, y:e.clientY, angle:selection.angle,
            tilt:selection.tilt, time:e.timeStamp, moved:false };
    });
    stage.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
        if (!drag.moved && Math.hypot(dx,dy)<5) return;
        if (!drag.moved) {
            follow = false;
            stage.setPointerCapture(e.pointerId);
            stage.classList.add('dragging');
            drag.moved = true;
        }
        const angle = drag.angle+dx*5/stage.clientWidth;
        speed = Math.max(-4,Math.min(4,(angle-selection.angle)*1000/Math.max(12,e.timeStamp-drag.time)));
        drag.time = e.timeStamp;
        selection.angle = angle;
        selection.tilt = Math.max(.75,Math.min(1.13,drag.tilt+dy/stage.clientHeight));
        update();
    });
    function release(e) {
        if (drag?.id !== e.pointerId) return;
        if (e.timeStamp-drag.time>90 || paused) speed = 0;
        lastDrag = drag.moved ? performance.now() : 0;
        drag = null;
        stage.classList.remove('dragging');
        update();
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    stage.addEventListener('click', e => {
        if (lastDrag && performance.now()-lastDrag<180 && e.detail) e.stopPropagation();
    },true);

    function step(delta) {
        speed = 0;
        select(selection.selected+delta);
    }
    map.querySelector('.backward').onclick = () => step(-1);
    map.querySelector('.forward').onclick = () => step(1);
    map.addEventListener('keydown', e => {
        if (viewer.open) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            step(e.key === 'ArrowRight' ? 1 : -1);
            buttons[selection.selected].focus({preventScroll:true});
        }
    });
    document.addEventListener('keydown', e => {
        if (document.querySelector('#finder[open]') || e.key.toLowerCase() !== 'm' || e.altKey || e.ctrlKey || e.metaKey || e.repeat ||
            e.target.closest('input, textarea, [contenteditable]') || viewer.open || assistant?.open) return;
        if (map.open) map.close();
        else open();
    });

    async function open(event) {
        if (map.open || viewer.open || assistant?.open) return;
        trigger=event?.currentTarget||document.activeElement;
        buttons ??= projects.map(makeButton);
        map.showModal();
        select(active>=1 && active<=3 ? active-1 : selection.selected);
        if (!chart) {
            const token=opening={};
            stage.setAttribute('aria-busy','true');
            try {
                const {createChart}=await import('./planets.js');
                if (!map.open || opening!==token) return;
                chart=createChart(stage.querySelector('canvas'),buttons);
                new ResizeObserver(resize).observe(stage);
                viewer.addEventListener('close',update);
                document.addEventListener('visibilitychange',update);
            } catch {
                if (opening!==token) return;
                stage.querySelector('.worlds').hidden=true;
                map.querySelector('.map-guide span').textContent='Map unavailable · Browse with the arrows';
                return;
            } finally {
                if (opening===token) stage.removeAttribute('aria-busy');
            }
            stage.querySelector('.worlds').hidden=false;
            map.querySelector('.map-guide span').textContent='Drag to rotate · Select a planet';
            orient();
        }
        resize();
    }

    function resetFlight() {
        departure = null;
        selection.flight = 0;
        map.classList.remove('in-flight');
    }

    function arrive() {
        resetFlight();
        chart?.render(selection);
        projects[selection.selected].querySelector('summary').click();
    }

    launch.onclick = () => {
        if (departure !== null) return;
        if (paused || !chart) return arrive();
        speed = 0;
        departure = performance.now();
        map.classList.add('in-flight');
        update();
    };
    map.querySelector('.map-close').onclick = () => map.close();
    map.addEventListener('close', () => {
        resetFlight();
        follow = false;
        opening=null;
        stage.removeAttribute('aria-busy');
        trigger?.focus({preventScroll:true});
        previous=0;
        cancelAnimationFrame(request);
        request = null;
        drag = null;
        speed = 0;
        stage.classList.remove('dragging');
    });
    document.querySelectorAll('[data-map]').forEach(button => {
        button.hidden = false;
        button.onclick = open;
    });
})();
