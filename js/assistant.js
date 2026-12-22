(() => {
    const button=document.getElementById('open-orbit');
    const modal=document.getElementById('assistant');
    if(!modal.showModal) return;
    button.hidden=false;
    let frame;
    button.onclick=()=>{
        frame=document.createElement('iframe');
        frame.title='Orbit portfolio assistant';
        frame.src='/demos/orbit/';
        frame.allow='microphone; fullscreen';
        modal.replaceChildren(frame);
        modal.showModal();
        frame.focus();
    };
    window.addEventListener('message',event=>{
        if(!frame || event.origin!==location.origin || event.source!==frame.contentWindow) return;
        if(event.data==='orbit-close')modal.close();
    });
    modal.onclose=()=>{
        frame?.remove();
        frame=null;
        button.focus({preventScroll:true});
    };
})();
