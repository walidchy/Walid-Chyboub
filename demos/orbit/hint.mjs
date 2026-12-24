// The question bar shows what can be asked: one example at a time, typed out and
// taken back. Sent empty, the bar asks the example it shows. Under reduced motion
// the example changes at once.
export function makeHint(input,still){
    let list=[],turn=0,length=0,timer;
    const show=()=>{input.placeholder=list[turn].slice(0,length)||' '};
    function step(back){
        const text=list[turn];
        if(still.matches)length=back?0:text.length;
        else length+=back?-2:1;
        length=Math.max(0,Math.min(text.length,length));
        if(back&&!length){turn=(turn+1)%list.length;timer=setTimeout(step,still.matches?0:420);if(!still.matches)show();return}
        show();
        timer=setTimeout(step,!back&&length===text.length?3400:back?16:34+Math.random()*34,back||length===text.length);
    }
    return {
        get text(){return list[turn]||''},
        // Go through these questions from the first one.
        offer(questions){
            clearTimeout(timer);
            list=questions;turn=length=0;
            input.placeholder=' ';
            timer=setTimeout(step,still.matches?0:500);
        },
        rest(){clearTimeout(timer)}
    };
}
