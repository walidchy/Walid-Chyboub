import test from 'node:test';
import assert from 'node:assert/strict';
import {projects,topics,builds,lessons,limits,code} from './knowledge.mjs';
import {understand} from './understand.mjs';
import {localize,arabicVoice,darijaRequest} from './darija.mjs';

test('Darija covers every project and main topic without mutating the originals',()=>{
    for(const item of [...projects,...topics]){
        const translated=localize(item,'ar');
        assert.match(translated.answer,/\p{Script=Arabic}/u);
        assert.equal(translated.links,item.links);
        assert.equal(translated.project,item.project);
        assert.equal(localize(translated,'en'),item);
        assert.equal(localize(item,'fr'),item);
    }
    // What is asked next about a project has Darija of its own, never the line that introduces it.
    for(const item of [...builds,...lessons,...limits]){
        const translated=localize(item,'ar');
        assert.match(translated.answer,/\p{Script=Arabic}/u,item.clip);
        assert.notEqual(translated.answer,localize(projects[item.project],'ar').answer,item.clip);
        assert.equal(translated.clip,'darija-'+item.clip);
    }
    // One recording for all of them has none, and stays as it is.
    assert.equal(localize(code[0],'ar'),code[0]);
});

test('Arabic and Latin input reach the right spoken reply',()=>{
    for(const [q,title] of [['شكون هو وليد','About Walid'],['سلام','Salam'],['chno howa nexus','NEXUS'],['شنو هو أثر','ATHAR'],['فين قرا','Education'],['شكرا','Thank you']]){
        const item=localize(understand(q).item,'ar');
        assert.equal(item.title,title);
        assert.equal(item.voiceLocale,'ar-MA');
    }
});

test('a question in Darija stays with the project under discussion',()=>{
    const project=projects.findIndex(({title})=>title==='Assas'),current=projects[project];
    for(const [question,clip] of [['كيفاش تصايب','Assas build'],['باش مصاوب','Assas build'],['bach msawb','Assas build'],['شنو كان صعيب','Assas lesson'],['شنو هو الصعيب فيه','Assas lesson'],['chno kan s3ib','Assas lesson'],['شنو ناقصو','Assas limits'],['شنو ما يقدرش يدير','Assas limits'],['chno ma y9derch ydir','Assas limits']])
        assert.equal(understand(question,{project,current}).item?.clip,clip,question);
    // With no project on show the same words are about Orbit, or about all of his work.
    assert.equal(understand('شنو كان صعيب').item.title,'Challenges solved');
});

test('explicit Darija switches are distinct from questions about a project',()=>{
    for(const text of ['هضر معايا بالدارجة','dwi m3aya b darija','jawbni b darija','Speak in Darija!'])assert.ok(darijaRequest(text));
    assert.equal(darijaRequest('Does Daleel support Darija?'),false);
});

test('prefer Moroccan, then another Arabic voice, never an English voice',()=>{
    const en={lang:'en-GB'},ar={lang:'ar-SA'},ma={lang:'ar_MA'};
    assert.equal(arabicVoice([en,ar,ma]),ma);
    assert.equal(arabicVoice([en,ar]),ar);
    assert.equal(arabicVoice([en]),null);
});
