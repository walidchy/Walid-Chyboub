import test from 'node:test';
import assert from 'node:assert/strict';
import {projects,topics,builds} from './knowledge.mjs';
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
    for(const item of builds)assert.equal(localize(item,'ar'),item);
});

test('Arabic and Latin input reach the right spoken reply',()=>{
    for(const [q,title] of [['شكون هو وليد','About Walid'],['سلام','Salam'],['chno howa nexus','NEXUS'],['شنو هو أثر','ATHAR'],['فين قرا','Education'],['شكرا','Thank you']]){
        const item=localize(understand(q).item,'ar');
        assert.equal(item.title,title);
        assert.equal(item.voiceLocale,'ar-MA');
    }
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
