import test from 'node:test';
import assert from 'node:assert/strict';
import {language, suggest} from './understand.mjs';
import {plain} from './recall.mjs';

test('punctuation alone does not change language', () => {
    assert.equal(language('what is his name؟'), 'en');
    assert.equal(language('Sentinel AI؟'), null);
    assert.equal(language('شنو هو Nexus؟'), 'ar');
});

test('mixed keyboard input', () => {
    assert.equal(language('wax chkon howa'), 'ar');
    assert.equal(language('formation et parcours'), 'fr');
    assert.equal(plain('Ne\u200fxus ۱۲٣'), 'nexus 123');
});

test('suggestions ignore hesitation and respect limits', () => {
    assert.deepEqual(suggest('...'), []);
    assert.deepEqual(suggest('Nexus', 0), []);
    assert.deepEqual(suggest('security security projects'), suggest('security projects'));
});
