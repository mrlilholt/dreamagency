import { doc, runTransaction, serverTimestamp, increment } from 'firebase/firestore';
import { db } from './firebase';
import { makeEndlessChallenge, normalizeArcadePolicy, validateArcadeResponse, collectArcadeSources } from './arcadePolicy';

export const arcadePolicyRef = () => doc(db, 'arcade_settings', 'global');
export const arcadeStateRef = (uid) => doc(db, 'users', uid, 'arcade', 'state');
const freshState = (p) => ({ tickets: p.starter_tickets, play_cost: p.play_cost, round: 0, completed: 0, active: null });
async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function creditArcadeSource(uid, source) {
  const claimRef = doc(db, 'users', uid, 'arcade_claims', `source_${await hash(source.key)}`);
  return runTransaction(db, async (tx) => {
    const [config, stateSnap, claim] = await Promise.all([tx.get(arcadePolicyRef()), tx.get(arcadeStateRef(uid)), tx.get(claimRef)]);
    const p = normalizeArcadePolicy(config.data());
    if (!p.enabled || !p.sources[source.type] || claim.exists()) return false;
    const sourceRef = source.type === 'stage' ? doc(db, 'active_jobs', `${uid}_${source.document_id}`)
      : source.type === 'hustle' ? doc(db, 'side_hustle_jobs', `${uid}_${source.document_id}`)
      : source.type === 'work_log' ? doc(db, 'users', uid, 'work_logs', source.document_id)
      : doc(db, 'users', uid);
    const evidence = (await tx.get(sourceRef)).data();
    if (!evidence) return false;
    const data = source.type === 'stage' ? { jobs: { [source.document_id]: evidence } }
      : source.type === 'hustle' ? { hustles: { [source.document_id]: evidence } }
      : source.type === 'work_log' ? { workLogs: { [source.document_id]: evidence } }
      : { missions: evidence.completed_missions || [] };
    if (!collectArcadeSources(data, p).some((item) => item.key === source.key)) return false;
    const state = stateSnap.exists() ? stateSnap.data() : freshState(p);
    tx.set(arcadeStateRef(uid), { ...state, tickets: state.tickets + p.source_tickets, updated_at: serverTimestamp() });
    tx.set(claimRef, { kind: 'source', source_key: source.key, title: source.title, tickets: p.source_tickets, created_at: serverTimestamp() });
    return true;
  });
}

export async function startArcadeRound(uid, mode) {
  if (!['wheel', 'cases', 'dice', 'bounty', 'heist', 'ladder'].includes(mode)) throw new Error('Choose an Arcade activity.');
  return runTransaction(db, async (tx) => {
    const [config, snap] = await Promise.all([tx.get(arcadePolicyRef()), tx.get(arcadeStateRef(uid))]);
    const p = normalizeArcadePolicy(config.data());
    if (!p.enabled) throw new Error('Your teacher has paused the Arcade.');
    const state = snap.exists() ? snap.data() : freshState(p);
    if (state.active) return state.active;
    const adjustedTickets = state.tickets + Math.max(0, p.play_cost - (state.play_cost || 1));
    if (adjustedTickets < p.play_cost) throw new Error('Complete qualifying class work to earn more tickets.');
    const active = { ...makeEndlessChallenge(state.round + 1, p), mode };
    tx.set(arcadeStateRef(uid), { ...state, active, round: active.round, tickets: adjustedTickets - p.play_cost, play_cost: p.play_cost, updated_at: serverTimestamp() });
    return active;
  });
}

export async function completeArcadeRound(uid, round, response, link) {
  const fingerprint = await hash(response.trim().toLowerCase().replace(/\s+/gu, ' '));
  const responseRef = doc(db, 'users', uid, 'arcade_claims', `response_${fingerprint}`);
  const claimRef = doc(db, 'users', uid, 'arcade_claims', `round_${round}`);
  return runTransaction(db, async (tx) => {
    const [config, snap, claim, duplicate] = await Promise.all([tx.get(arcadePolicyRef()), tx.get(arcadeStateRef(uid)), tx.get(claimRef), tx.get(responseRef)]);
    if (claim.exists()) return { already_completed: true };
    const p = normalizeArcadePolicy(config.data());
    if (!p.enabled) throw new Error('Your teacher has paused the Arcade. Your challenge is saved.');
    const state = snap.data();
    const active = state?.active;
    if (!active || active.round !== round) throw new Error('This round has changed. Reopen your current challenge.');
    const error = validateArcadeResponse(response, link, active);
    if (error) throw new Error(error);
    if (duplicate.exists()) throw new Error('That response was already used. Create a new solution for this round.');
    const completed = state.completed + 1;
    const bonus = active.bonus_every > 0 && completed % active.bonus_every === 0 ? active.bonus_tickets : 0;
    // A completed round always funds another play, including after a teacher raises the cost.
    const tickets = Math.max(active.completion_tickets, p.play_cost) + bonus;
    tx.set(arcadeStateRef(uid), { ...state, tickets: state.tickets + tickets, play_cost: p.play_cost, completed, active: null, updated_at: serverTimestamp() });
    tx.update(doc(db, 'users', uid), { xp: increment(active.reward_xp), currency: increment(active.reward_cash) });
    tx.set(claimRef, { kind: 'round', round, mode: active.mode, prompt: active.prompt, constraint: active.constraint, response: response.trim(), evidence_link: link.trim(), tickets, reward_xp: active.reward_xp, reward_cash: active.reward_cash, created_at: serverTimestamp() });
    tx.set(responseRef, { kind: 'response', round, created_at: serverTimestamp() });
    return { tickets, xp: active.reward_xp, cash: active.reward_cash };
  });
}
