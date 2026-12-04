import test from 'node:test';
import assert from 'node:assert/strict';
import { db, reset } from '../../scripts/arcade-tests/firebase.mjs';
import { startArcadeRound, completeArcadeRound, creditArcadeSource } from './arcadeService.js';
import { normalizeArcadePolicy } from './arcadePolicy.js';
const uid = 'test-student';
const answer = (n = 1) => `Solution ${n}: students could use a clear accessible recycling station with labeled bins. I would prototype the labels using paper, observe where classmates hesitate, and compare sorting mistakes before and after changing the layout. That evidence would guide my next revision and help reduce classroom waste.`;
function setup() { reset(); db.set(`users/${uid}`, { xp: 0, currency: 0 }); }
test('concurrent starts spend exactly once; concurrent completions pay exactly once', async () => {
  setup();
  const rounds = await Promise.all([startArcadeRound(uid, 'wheel'), startArcadeRound(uid, 'cases')]);
  assert.equal(rounds[0].round, rounds[1].round);
  assert.equal(db.get(`users/${uid}/arcade/state`).tickets, 0);
  await Promise.all([completeArcadeRound(uid, 1, answer(), ''), completeArcadeRound(uid, 1, answer(), '')]);
  assert.equal(db.get(`users/${uid}`).xp, 25); assert.equal(db.get(`users/${uid}`).currency, 10);
  assert.equal(db.get(`users/${uid}/arcade/state`).completed, 1);
  assert.equal(db.get(`users/${uid}/arcade/state`).tickets, 1);
});
test('invalid work does not spend completion state or pay; duplicate writing with another link is rejected', async () => {
  setup(); await startArcadeRound(uid, 'heist');
  await assert.rejects(completeArcadeRound(uid, 1, 'too short', ''), /at least/);
  assert.equal(db.get(`users/${uid}`).xp, 0);
  await completeArcadeRound(uid, 1, answer(), ''); await startArcadeRound(uid, 'ladder');
  await assert.rejects(completeArcadeRound(uid, 2, answer(), 'https://example.com/different'), /already used/);
  assert.equal(db.get(`users/${uid}/arcade/state`).active.round, 2);
});
test('teacher updates preserve active criteria and payouts; cost increase cannot strand the next play', async () => {
  setup(); await startArcadeRound(uid, 'dice');
  db.set('arcade_settings/global', normalizeArcadePolicy({ min_words: 200, require_link: true, play_cost: 5, reward_xp: 99 }));
  const result = await completeArcadeRound(uid, 1, answer(), '');
  assert.equal(result.xp, 25); assert.equal(result.tickets, 5);
  const next = await startArcadeRound(uid, 'dice'); assert.equal(next.min_words, 200); assert.equal(next.reward_xp, 99);
});
test('pause blocks starts and completions without destroying progress', async () => {
  setup(); await startArcadeRound(uid, 'wheel'); db.set('arcade_settings/global', { enabled: false });
  await assert.rejects(completeArcadeRound(uid, 1, answer(), ''), /paused/);
  await assert.rejects(startArcadeRound(uid, 'wheel'), /paused/);
  assert.ok(db.get(`users/${uid}/arcade/state`).active);
});
test('source tickets recheck saved evidence and are idempotent', async () => {
  setup(); const source = { key: 'stage:c:1', type: 'stage', document_id: 'c', title: 'Stage one' };
  assert.equal(await creditArcadeSource(uid, source), false);
  db.set(`active_jobs/${uid}_c`, { stages: { 1: { status: 'pending_review', submission_content: 'https://example.com/work' } } });
  await Promise.all([creditArcadeSource(uid, source), creditArcadeSource(uid, source)]);
  assert.equal(db.get(`users/${uid}/arcade/state`).tickets, 2);
  db.set('arcade_settings/global', { sources: { stage: false } });
  assert.equal(await creditArcadeSource(uid, source), false);
});
test('long play sessions keep funding new rounds and apply milestone bonuses once', async () => {
  setup();
  for (let i = 1; i <= 30; i++) { await startArcadeRound(uid, 'wheel'); await completeArcadeRound(uid, i, answer(i), ''); }
  assert.equal(db.get(`users/${uid}/arcade/state`).completed, 30);
  assert.equal(db.get(`users/${uid}/arcade/state`).tickets, 11);
  assert.equal(db.get(`users/${uid}`).xp, 750);
});

test('raising the play cost between rounds keeps an idle student able to continue', async () => {
  setup(); await startArcadeRound(uid, 'wheel'); await completeArcadeRound(uid, 1, answer(), '');
  db.set('arcade_settings/global', normalizeArcadePolicy({ play_cost: 8 }));
  await startArcadeRound(uid, 'cases');
  assert.equal(db.get(`users/${uid}/arcade/state`).tickets, 0);
  assert.equal(db.get(`users/${uid}/arcade/state`).active.round, 2);
});
