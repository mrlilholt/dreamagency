import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArcadePolicy, makeEndlessChallenge, validateArcadeResponse, collectArcadeSources, countWords } from './arcadePolicy.js';

test('policy clamps malformed settings and always funds the first and next plays', () => {
  const p = normalizeArcadePolicy({ play_cost: 10, starter_tickets: 1, completion_tickets: 0, min_words: -2, reward_xp: Infinity, prompts: [' ', 2], sources: { stage: false } });
  assert.equal(p.starter_tickets, 10); assert.equal(p.completion_tickets, 10);
  assert.equal(p.min_words, 10); assert.equal(p.reward_xp, 25); assert.ok(p.prompts.length);
  assert.equal(p.sources.stage, false); assert.equal(p.sources.mission, true);
});
test('endless rounds vary audiences/constraints and have no final round', () => {
  const p = normalizeArcadePolicy();
  const first = makeEndlessChallenge(1, p), audience = makeEndlessChallenge(5, p), constraint = makeEndlessChallenge(33, p);
  assert.notEqual(first.prompt, audience.prompt); assert.notEqual(first.constraint, constraint.constraint);
  assert.equal(makeEndlessChallenge(1000000, p).round, 1000000);
  assert.ok(!first.prompt.includes('{audience}'));
  p.min_words = 100; assert.equal(first.min_words, 40);
});
test('automatic criteria reject short writing and unsafe/incomplete links', () => {
  const p = normalizeArcadePolicy({ min_words: 10, require_link: true });
  const response = 'An accessible tool helps students find and repair reusable classroom materials.';
  assert.match(validateArcadeResponse('too short', 'https://example.com', p), /at least/);
  for (const url of ['', 'javascript:alert(1)', 'file:///tmp/work', 'example.com']) assert.ok(validateArcadeResponse(response, url, p));
  assert.equal(validateArcadeResponse(response, 'https://example.com/work', p), '');
  assert.equal(countWords(' a\n b\t c '), 3);
});
test('class work earns access on submission without approval; incomplete work does not', () => {
  const p = normalizeArcadePolicy({ min_words: 10 });
  const data = {
    jobs: { a: { stages: { 1: { status: 'pending_review', submission_content: 'https://example.com/a' }, 2: { status: 'active', submission_content: 'https://example.com/b' }, 3: { status: 'completed', submission_content: 'broken' } } } },
    missions: ['mission1'],
    hustles: { h: { status: 'pending_review', submission_link: 'https://example.com/h', submission_notes: 'one two three four five six seven eight nine ten' } },
    workLogs: { w: { entries: [{ notes: 'one two three four five six seven eight nine ten' }] } },
  };
  const items = collectArcadeSources(data, p);
  assert.deepEqual(items.map((x) => x.type), ['stage', 'mission', 'hustle', 'work_log']);
  assert.equal(items[0].key, 'stage:a:1');
  data.jobs.a.stages[1].status = 'completed';
  assert.equal(collectArcadeSources(data, p)[0].key, items[0].key);
  p.sources.stage = false; assert.equal(collectArcadeSources(data, p).length, 3);
  p.require_link = true; assert.equal(collectArcadeSources(data, p).length, 2);
});
