// AI Mode takes over the whole viewport in one step. An iris opens from the button,
// Orbit fades in once its page has loaded, and the same iris closes on exit before
// the portfolio returns exactly where the visitor left it. The homepage animation
// loop already stands still while any dialog is open.
(() => {
    const button=document.getElementById('open-orbit');
    const modal=document.getElementById('assistant');
    if(!modal.showModal) return;
    button.hidden=false;
    const still=matchMedia('(prefers-reduced-motion: reduce)');
    let frame,closing=false,scroll=0;

    function settle(element,name,done){
        // Finish even if the animation is skipped, interrupted or never starts.
        let finished=false;
        const end=()=>{if(!finished){finished=true;element.removeEventListener('animationend',onEnd);done()}};
        const onEnd=e=>{if(e.target===element&&e.animationName===name)end()};
        element.addEventListener('animationend',onEnd);
        setTimeout(end,900);
    }

    function open(){
        if(modal.open||document.querySelector('dialog[open]')) return;
        const box=button.getBoundingClientRect();
        modal.style.setProperty('--iris-x',(box.left+box.width/2)+'px');
        modal.style.setProperty('--iris-y',(box.top+box.height/2)+'px');
        scroll=scrollY;
        closing=false;
        frame=document.createElement('iframe');
        frame.title='Orbit portfolio assistant';
        frame.src='/demos/orbit/';
        frame.allow='microphone; fullscreen';
        frame.onload=()=>frame?.classList.add('ready');
        modal.replaceChildren(frame);
        document.documentElement.classList.add('ai-mode');
        modal.classList.remove('leaving');
        modal.classList.toggle('entering',!still.matches);
        modal.showModal();
        frame.focus();
        if(!still.matches) settle(modal,'iris-open',()=>modal.classList.remove('entering'));
    }

    function close(){
        if(!modal.open||closing) return;
        closing=true;
        if(still.matches) return modal.close();
        modal.classList.remove('entering');
        modal.classList.add('leaving');
        settle(modal,'iris-close',()=>modal.close());
    }

    button.onclick=open;
    // Escape pressed while focus is on the dialog itself rather than inside Orbit.
    modal.addEventListener('cancel',event=>{event.preventDefault();close()});
    window.addEventListener('message',event=>{
        if(!frame || event.origin!==location.origin || event.source!==frame.contentWindow) return;
        if(event.data==='orbit-close') close();
    });
    modal.onclose=()=>{
        modal.classList.remove('entering','leaving');
        frame?.remove();
        frame=null;
        closing=false;
        document.documentElement.classList.remove('ai-mode');
        if(Math.abs(scrollY-scroll)>1) scrollTo({top:scroll,behavior:'instant'});
        button.focus({preventScroll:true});
    };
})();
