import {signal} from "./signal.mjs";
import {cases} from './cases.mjs';
import {inspect} from './engine.mjs';
const get=id=>document.getElementById(id);
let current=0;
const attempts=new Map();
const choices=[...get('choices').children];
const tabs=cases.map((item,i)=>{
    const tab=document.createElement('button');
    tab.textContent=item.label;
    tab.onclick=()=>show(i);
    document.querySelector('nav').append(tab);
    return tab;
});
function show(i) {
    current=i;
    signal(i);
    const item=cases[i];
    const {file,ranking,cited}=inspect(item);
    tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',String(i===j)));
    get('probe').hidden=true;
    get('input-label').textContent=file.label;
    get('inputs').replaceChildren(...file.values.map(value=>{
        const button=document.createElement('button');
        button.textContent=value;
        button.onclick=()=>{
            for(const option of get('inputs').children)
                option.setAttribute('aria-pressed',String(option===button));
            get('outcome').textContent=file.run(value);
            signal(i);
        };
        return button;
    }));
    get('query').textContent=item.query;
    get('reply').textContent=item.answer;
    get('citation').textContent=cited?'Source · '+file.name+' #'+item.line:'No source attached';
    get('filename').textContent=file.name;
    get('source').replaceChildren(...file.lines.map((line,j)=>{
        const li=document.createElement('li');
        li.textContent=line;
        if(cited && j+1===item.line) li.className='cited';
        return li;
    }));
    get('ranking').replaceChildren(...ranking.map(({file,matches})=>{
        const row=document.createElement('p');
        row.textContent=file.name+' · '+matches.length+' '+matches.join(', ');
        return row;
    }));
    document.querySelector('details').open=false;
    get('result').replaceChildren();
    get('next').hidden=true;
    choices.forEach(button=>button.setAttribute('aria-pressed','false'));
}
for(const button of choices) button.onclick=()=>{
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    const item=cases[current];
    const title=document.createElement('b');
    title.textContent=button.value===item.verdict?'Correct':'Look again';
    if(!attempts.has(current)) attempts.set(current,button.value===item.verdict);
    const progress=document.createElement('p');
    const correct=[...attempts.values()].filter(Boolean).length;
    progress.textContent=attempts.size===cases.length
        ? 'First try · '+correct+' of '+cases.length+' correct'
        : attempts.size+' of '+cases.length+' reviewed';
    get('result').replaceChildren(title,item.why,progress);
    get('next').textContent=attempts.size===cases.length?'Play again':'Next question →';
    get('probe').hidden=false;
    get('inputs').children[1].click();
    get('next').hidden=false;
    get("next").scrollIntoView({block:"nearest"});
};
get('next').onclick=()=>{
    if(attempts.size===cases.length) attempts.clear();
    show(cases.findIndex((_,i)=>!attempts.has(i)));
    tabs[current].focus();
};
show(0);
get('lab').hidden=false;
