import { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { Gamepad2, Ticket, CheckCircle } from 'lucide-react';
import { useArcadePolicy } from '../hooks/useArcadePolicy';
import { arcadeStateRef, startArcadeRound, completeArcadeRound, creditArcadeSource } from '../lib/arcadeService';
import { collectArcadeSources, countWords } from '../lib/arcadePolicy';

const ACTIVITIES = [
  ['wheel', '🎡', 'Destiny Wheel'], ['cases', '💼', 'Mystery Cases'], ['dice', '🎲', 'Dice Quest'],
  ['bounty', '🎯', 'Reward Hunt'], ['heist', '🔐', 'Agency Heist'], ['ladder', '🏆', 'Challenge Ladder'],
];
export default function EndlessArcade({ userId, labels, sources }) {
  const { policy, error: policyError } = useArcadePolicy();
  const [state, setState] = useState(undefined);
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState('');
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const sourceKey = JSON.stringify(policy ? collectArcadeSources(sources, policy) : []);
  useEffect(() => onSnapshot(arcadeStateRef(userId), (snap) => { setState(snap.exists() ? snap.data() : null); setError(''); }, () => setError('Your saved Arcade could not load. Check your connection.')), [userId]);
  useEffect(() => {
    if (!policy?.enabled) return;
    let cancelled = false;
    async function sync() {
      try {
        for (const source of JSON.parse(sourceKey)) {
          if (cancelled) return;
          await creditArcadeSource(userId, source);
        }
        if (!cancelled) setSyncError('');
      } catch { if (!cancelled) setSyncError('Some earned tickets have not synced. Your submitted work is saved.'); }
    }
    sync();
    return () => { cancelled = true; };
  }, [sourceKey, userId, policy?.enabled, retry]);
  const active = state?.active;
  const tickets = state ? state.tickets + (!active ? Math.max(0, (policy?.play_cost || 1) - (state.play_cost || 1)) : 0) : policy?.starter_tickets || 0;
  async function play(mode) {
    setBusy(true); setError(''); setMessage('');
    try { await startArcadeRound(userId, mode); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await completeArcadeRound(userId, active.round, response, link);
      setResponse(''); setLink('');
      setMessage(result.already_completed ? 'This round is already complete.' : `Round complete! +${result.tickets} tickets · +${result.xp} ${labels.xp} · +${result.cash} ${labels.currency}. Ready for another?`);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <div className="mb-6 rounded-2xl border theme-border theme-surface p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="flex items-center gap-2 text-xl font-extrabold theme-text"><Gamepad2 />Endless board</h3><p className="mt-1 theme-muted">Do the challenge. Earn rewards and your next play. Keep going.</p></div>
      <span className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-4 py-2 font-bold text-indigo-800"><Ticket size={18} />{tickets} tickets · {state?.completed || 0} rounds complete</span></div>
    {(policyError || error) && <p role="alert" className="mt-3 text-red-600">{policyError || error}</p>}
    {syncError && <div className="mt-3 text-amber-700" role="status">{syncError} <button type="button" onClick={() => setRetry((n) => n + 1)} className="underline font-bold">Retry ticket sync</button></div>}
    {!policy || state === undefined ? <p className="mt-4 theme-muted">Loading your board…</p> : !policy.enabled ? <p className="mt-4 theme-muted">Your teacher has paused the board. Your progress is saved.</p> : <>
      {message && <p role="status" className="my-4 rounded-lg bg-emerald-100 p-4 text-emerald-900"><CheckCircle className="inline mr-2" size={20} />{message}</p>}
      {active ? <form onSubmit={submit} className="mt-5 space-y-4">
        <p className="font-bold theme-accent">Round {active.round} · {ACTIVITIES.find(([id]) => id === active.mode)?.[2]}</p>
        <p className="text-lg font-bold theme-text">{active.prompt}</p><p className="theme-muted">Extra challenge: {active.constraint}</p>
        <p className="text-sm theme-muted">Earn {active.reward_xp} {labels.xp}, {active.reward_cash} {labels.currency}, and at least {active.completion_tickets} tickets. Meet the requirements below for automatic completion.</p>
        <label className="block font-bold theme-text">Your solution · at least {active.min_words} words<textarea required maxLength={20000} rows={6} value={response} onChange={(e) => setResponse(e.target.value)} className="mt-2 block w-full rounded-xl border theme-border theme-bg p-3 font-normal" /></label>
        <p className="text-sm theme-muted" aria-live="polite">{countWords(response)} / {active.min_words} words</p>
        <label className="block font-bold theme-text">Work link {active.require_link ? '(required)' : '(optional)'}<input type="url" maxLength={2000} required={active.require_link} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="mt-2 block w-full rounded-lg border theme-border theme-bg p-3 font-normal" /></label>
        <button disabled={busy || countWords(response) < active.min_words} type="submit" className="rounded-lg bg-indigo-600 px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Checking…' : 'Complete challenge & earn next play'}</button>
      </form> : <>
        <p className="mt-4 theme-muted">Each round costs {policy.play_cost} ticket{policy.play_cost === 1 ? '' : 's'} and earns at least {policy.completion_tickets} back. {policy.bonus_every > 0 ? `Every ${policy.bonus_every} rounds adds ${policy.bonus_tickets} bonus tickets.` : ''} No final level, no reset.</p>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">{ACTIVITIES.map(([mode, emoji, title]) => <button key={mode} disabled={busy || tickets < policy.play_cost} onClick={() => play(mode)} type="button" className="rounded-xl border theme-border theme-bg p-4 text-left font-bold theme-text transition hover:ring-2 hover:ring-indigo-500 disabled:opacity-50"><span className="block text-3xl mb-2" aria-hidden="true">{emoji}</span>{title}<span className="block mt-1 text-sm font-normal theme-muted">Play round {(state?.round || 0) + 1}</span></button>)}</div>
        {tickets < policy.play_cost && <p className="mt-3 theme-muted">Complete qualifying class work to earn your next play.</p>}
      </>}
      <details className="mt-5 text-sm theme-muted"><summary className="cursor-pointer font-bold">How to earn more tickets</summary><ul className="mt-2 list-disc pl-5 space-y-1">
        <li>Finish a board challenge: at least {policy.completion_tickets} tickets, automatically.</li>
        {policy.sources.stage && <li>Submit a stage with an http/https work link: {policy.source_tickets} tickets.</li>}
        {policy.sources.mission && <li>Claim a daily mission: {policy.source_tickets} tickets.</li>}
        {policy.sources.hustle && <li>Submit a side hustle with a work link and {policy.min_words} words of notes: {policy.source_tickets} tickets.</li>}
        {policy.sources.work_log && <li>Submit a work log with {policy.min_words} words of notes{policy.require_link ? ' and a work link' : ''}: {policy.source_tickets} tickets.</li>}
      </ul><p className="mt-2">Tickets from class work sync here automatically. Each qualifying item counts once. Board rewards are automatic; regular assignment grades keep their existing process.</p></details>
    </>}
  </div>;
}
