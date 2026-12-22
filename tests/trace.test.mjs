import test from 'node:test';
import assert from 'node:assert/strict';
import {cases} from '../demos/trace/cases.mjs';
import {inspect,retrieve} from '../demos/trace/engine.mjs';
for(const item of cases) test(item.label+' retrieves an unambiguous source',()=>{
    const {file,ranking,cited}=inspect(item);
    assert.equal(file.name,item.file);
    assert.ok(ranking[0].matches.length>ranking[1].matches.length);
    assert.equal(cited,item.verdict!=='missing');
});
test('bad line references cannot pass as valid citations',()=>{
    assert.equal(inspect({...cases[0],line:99}).cited,false);
    assert.equal(retrieve('paid PAID paid')[0].matches.length,1);
});
