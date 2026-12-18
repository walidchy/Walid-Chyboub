(() => {
    const map = document.getElementById('atlas');
    const viewer = document.getElementById('viewer');
    if (!map.showModal || !window.createChart) return;
    const stage = map.querySelector('#system');
    const projects = [...document.querySelectorAll('.directory details')];
    const info = map.querySelector('.coordinates');
    const thumbnail = map.querySelector('.destination img');
    const selection = { angle:-2.57, tilt:1, selected:0, time:0, flight:0 };
    let chart, request, previous = 0;
    const buttons = projects.map((entry,index) => {
        const button = document.createElement('button');
        const label = document.createElement('span');
        const title = entry.querySelector('strong').textContent;
        button.className = 'world';
        button.setAttribute('aria-label', title);
        label.textContent = title;
        label.dataset.number = '0'+(index+1);
        button.append(label);
        button.onclick = () => select(index);
        map.querySelector('.worlds').append(button);
        return button;
    });

    function select(index) {
        selection.selected = (index+projects.length)%projects.length;
        const project = projects[selection.selected];
        buttons.forEach((button,i) => button.setAttribute('aria-pressed', i === selection.selected));
        thumbnail.src = project.querySelector('.report img').src;
        info.querySelector('span').textContent = '0'+(selection.selected+1)+' / '+
            project.querySelector('summary span:last-child').textContent;
        info.querySelector('h3').textContent = project.querySelector('strong').textContent;
        info.querySelector('p').textContent = project.querySelector('h4 + p').textContent.split(', ').slice(0,4).join(' · ');
        update();
    }

    function update() {
        if (!request && map.open && !viewer.open && !document.hidden) request = requestAnimationFrame(draw);
    }

    function draw(now) {
        request = null;
        const dt = Math.min(.05,(now-previous)/1000);
        previous = now;
        if (!paused) selection.time += dt;
        chart.render(selection);
        if (!paused) update();
    }

    function resize() {
        if (!map.open) return;
        chart.resize();
        update();
    }

    function open() {
        if (map.open || viewer.open) return;
        map.showModal();
        chart ??= createChart(stage.querySelector('canvas'), buttons);
        select(active>=1 && active<=3 ? active-1 : selection.selected);
        resize();
    }

    map.querySelector('.launch').onclick = () => {
        projects[selection.selected].querySelector('summary').click();
    };
    map.querySelector('.map-close').onclick = () => map.close();
    map.addEventListener('close', () => {
        cancelAnimationFrame(request);
        request = null;
    });
    new ResizeObserver(resize).observe(stage);
    window.addEventListener('resize', resize);
    viewer.addEventListener('close', update);
    document.addEventListener('visibilitychange', update);
    document.querySelectorAll('[data-map]').forEach(button => {
        button.hidden = false;
        button.onclick = open;
    });
})();
