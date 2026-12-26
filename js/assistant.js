// AI Mode goes full screen in one step. Orbit fades in once its page has loaded,
// an iris closes on exit, and the portfolio returns exactly where the visitor left
// it. Where full screen is refused, the dialog fills the viewport instead and the
// iris also opens from the button. The homepage animation loop already stands
// still while any dialog is open.
// "For recruiters" opens the same AI Mode already in Recruiter mode: a short
// presentation in chapters that a question can interrupt.
(() => {
    const button=document.getElementById('open-orbit');
    const guides=document.querySelectorAll('[data-recruiter]');
    const modal=document.getElementById('assistant');
    if(!modal.showModal) return;
    button.hidden=false;
    guides.forEach(guide=>{guide.hidden=false});
    const still=matchMedia('(prefers-reduced-motion: reduce)');
    let frame,closing=false,scroll=0,origin=button;
    const fullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement||null;

    // Full screen straight from the click, while the gesture still counts. iPhone
    // Safari and some embedded views refuse; the open dialog already covers them.
    function enterFullscreen(){
        const request=frame.requestFullscreen||frame.webkitRequestFullscreen;
        if(!request) return;
        try{Promise.resolve(request.call(frame,{navigationUI:'hide'})).catch(()=>{})}catch{}
    }
    function leaveFullscreen(){
        if(!fullscreen()) return;
        const exit=document.exitFullscreen||document.webkitExitFullscreen;
        try{Promise.resolve(exit.call(document)).catch(()=>{})}catch{}
    }

    function settle(element,name,done){
        // Finish even if the animation is skipped, interrupted or never starts.
        let finished=false;
        const end=()=>{if(!finished){finished=true;element.removeEventListener('animationend',onEnd);done()}};
        const onEnd=e=>{if(e.target===element&&e.animationName===name)end()};
        element.addEventListener('animationend',onEnd);
        setTimeout(end,900);
    }

    function open(from=button,recruiter=false){
        if(modal.open||document.querySelector('dialog[open]')) return;
        origin=from;
        const box=from.getBoundingClientRect();
        modal.style.setProperty('--iris-x',(box.left+box.width/2)+'px');
        modal.style.setProperty('--iris-y',(box.top+box.height/2)+'px');
        scroll=scrollY;
        closing=false;
        frame=document.createElement('iframe');
        frame.title='Orbit portfolio assistant';
        frame.src='/demos/orbit/'+(recruiter?'?recruiter':'');
        // Autoplay lets Orbit greet the visitor with the click that opened it.
        frame.allow='microphone; fullscreen; autoplay';
        frame.onload=()=>frame?.classList.add('ready');
        modal.replaceChildren(frame);
        document.documentElement.classList.add('ai-mode');
        modal.classList.remove('leaving');
        modal.classList.toggle('entering',!still.matches);
        modal.showModal();
        enterFullscreen();
        frame.focus();
        if(!still.matches) settle(modal,'iris-open',()=>modal.classList.remove('entering'));
    }

    function close(){
        if(!modal.open||closing) return;
        closing=true;
        frame?.contentWindow.postMessage('orbit-stop',location.origin);
        leaveFullscreen();
        if(still.matches) return shut();
        modal.classList.remove('entering');
        modal.classList.add('leaving');
        settle(modal,'iris-close',shut);
    }

    // Leaving full screen (Escape, or the browser's own control) leaves AI Mode
    // too, so a single Escape returns to the portfolio.
    let entered=false;
    function fullscreenChanged(){
        if(frame && fullscreen()===frame){entered=true;return}
        if(entered && !fullscreen()){entered=false;close()}
    }
    document.addEventListener('fullscreenchange',fullscreenChanged);
    document.addEventListener('webkitfullscreenchange',fullscreenChanged);

    button.onclick=()=>open(button);
    guides.forEach(guide=>{guide.onclick=()=>open(guide,true)});
    // Escape pressed while focus is on the dialog itself rather than inside Orbit.
    modal.addEventListener('cancel',event=>{event.preventDefault();close()});
    window.addEventListener('message',event=>{
        if(!frame || event.origin!==location.origin || event.source!==frame.contentWindow) return;
        if(event.data==='orbit-close') close();
    });
    // The dialog's close event comes a task later; release Orbit and its GPU
    // context at once, and again from the event should anything else close it.
    function shut(){
        modal.close();
        closed();
    }
    function closed(){
        if(!frame&&!document.documentElement.classList.contains('ai-mode')) return;
        modal.classList.remove('entering','leaving');
        frame?.remove();
        frame=null;
        closing=false;
        entered=false;
        document.documentElement.classList.remove('ai-mode');
        if(Math.abs(scrollY-scroll)>1) scrollTo({top:scroll,behavior:'instant'});
        origin.focus({preventScroll:true});
    }
    // A close event left over from a session already reopened changes nothing.
    modal.onclose=()=>{if(!modal.open) closed()};
})();
