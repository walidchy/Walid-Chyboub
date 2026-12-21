(() => {
    const dialog = document.querySelector('#finder');
    if (!dialog.showModal) return;
    const open = document.querySelector('#search');
    const input = dialog.querySelector('input');
    const output = dialog.querySelector('.matches');
    const empty = dialog.querySelector('.no-results');
    const entries = [...document.querySelectorAll('.directory details')];
    const projects = entries.map(entry => {
        const name = entry.querySelector('strong').textContent;
        const type = entry.querySelector('summary span:last-child').textContent;
        const tools = entry.querySelector('h4+p').textContent;
        const tags = entry.dataset.type.split(' ');
        const features = [...entry.querySelectorAll('.report li')].map(item => item.textContent);
        const words = [name, type, tools, entry.dataset.summary, ...tags, ...features,
            tags.includes('ai') ? 'artificial intelligence machine learning ml' : '',
            tags.includes('live') ? 'live demo' : '',
            tags.includes('security') ? 'cybersecurity' : ''
        ].join(' ').toLowerCase();

        const button = document.createElement('button');
        button.className = 'result';
        const img = entry.querySelector('img').cloneNode();
        img.alt = '';
        const text = document.createElement('span');
        const label = document.createElement('strong');
        label.textContent = name;
        const detail = document.createElement('small');
        text.append(label,detail);
        button.append(img,text);
        button.onclick = () => {
            dialog.close();
            entry.querySelector('summary').click();
        };
        output.append(button);
        return {entry,button,detail,words,tools,type};
    });
    let activeIndex, visible;
    function mark(index) {
        if (!visible.length) return;
        activeIndex = (index+visible.length)%visible.length;
        visible.forEach((item,i) => item.button.classList.toggle('highlight',i===activeIndex));
        dialog.querySelector('.result-count').textContent =
            visible[activeIndex].button.querySelector('strong').textContent + ' · ' + (activeIndex+1) + ' / ' + visible.length;
        visible[activeIndex].button.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function filter() {
        const terms = input.value.toLowerCase().replace(/full[ -]?stack/g,'full-stack').trim().split(/\s+/);
        visible = projects.filter(item => {
            const contains = (text,term) => ['ai','ml'].includes(term) ? text.split(/\W+/).includes(term) : text.includes(term);
            item.button.hidden = item.entry.parentElement.hidden || !terms.every(term=>contains(item.words,term));
            const matches = item.tools.split(', ').filter(tool=>terms.some(t=>t && contains(tool.toLowerCase(),t)));
            item.detail.textContent = item.type+(matches.length?' · '+matches.join(', '):'');
            return !item.button.hidden;
        });
        empty.hidden = visible.length!==0;
        if (!visible.length) dialog.querySelector('.result-count').textContent = 'No matches';
        mark(0);
    }
    open.hidden = false;
    open.onclick = () => {
        if(document.querySelector('dialog[open]')) return;
        const selected = document.querySelector('.filters button[aria-pressed=true]');
        const scoped = selected && selected.dataset.filter !== 'all';
        input.placeholder = scoped ? 'Search '+selected.textContent : 'Search projects or tech…';
        empty.textContent = scoped ? 'No matches in '+selected.textContent+'. Choose All in the index to search every project.'
            : 'No matching projects. Try React, Python or AI.';
        input.value = '';
        dialog.showModal();
        filter();
        input.focus();
    };
    document.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
            if (!dialog.open && document.querySelector('dialog[open]')) return;
            event.preventDefault();
            if (dialog.open) dialog.close();
            else open.click();
        }
    });
    input.oninput = filter;
    input.onkeydown = event => {
        if (event.isComposing) return;
        if (event.key==='ArrowDown' || event.key==='ArrowUp') {
            event.preventDefault();
            mark(activeIndex+(event.key==='ArrowDown'?1:-1));
        }
        if (event.key==='Enter') {
            event.preventDefault();
            visible[activeIndex]?.button.click();
        }
    };
    dialog.querySelector('.finder-close').onclick = ()=>dialog.close();
    dialog.addEventListener('click', event => { if (event.target===dialog) dialog.close(); });
})();
