import { useState } from 'react';
import { setDoc, serverTimestamp } from 'firebase/firestore';
import { arcadePolicyRef } from '../lib/arcadeService';
import { normalizeArcadePolicy } from '../lib/arcadePolicy';
import { useArcadePolicy } from '../hooks/useArcadePolicy';

const FIELDS = [
  ['starter_tickets', 'Starter tickets', 1, 100], ['play_cost', 'Tickets per play', 1, 20],
  ['completion_tickets', 'Tickets per board completion', 1, 100], ['source_tickets', 'Tickets per qualifying class activity', 1, 100],
  ['bonus_every', 'Bonus every N board completions (0 disables)', 0, 100], ['bonus_tickets', 'Bonus tickets', 0, 100],
  ['min_words', 'Minimum explanation words', 10, 500], ['reward_xp', 'XP per board completion', 0, 1000],
  ['reward_cash', 'Cash per board completion', 0, 1000],
];
function SettingsForm({ initial }) {
  const [form, setForm] = useState(initial);
  const [prompts, setPrompts] = useState(initial.prompts.join('\n'));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault(); setMessage(''); setError('');
    if (Number(form.starter_tickets) < Number(form.play_cost) || Number(form.completion_tickets) < Number(form.play_cost)) {
      setError('Starter and completion tickets must cover at least one play so students can keep going.'); return;
    }
    const list = prompts.split('\n').map((p) => p.trim()).filter(Boolean);
    if (!list.length || list.length > 50 || list.some((p) => p.length > 1000)) { setError('Add 1–50 prompts, each at most 1,000 characters.'); return; }
    setBusy(true);
    try {
      await setDoc(arcadePolicyRef(), { ...normalizeArcadePolicy({ ...form, prompts: list }), updated_at: serverTimestamp() });
      setMessage('Saved. Students receive these settings automatically. Active challenges keep their original requirements and rewards.');
    } catch { setError('Settings could not save. Check your connection and teacher permissions.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
    <div><h2 className="text-2xl font-black text-slate-900">Endless Challenge Arcade</h2><p className="mt-2 text-slate-600">Settings apply to all classes. Students meet submission criteria, receive tickets and rewards immediately, then play another round. No teacher review is required for Arcade rewards.</p></div>
    <label className="flex gap-3 items-center font-bold"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />Arcade enabled</label>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{FIELDS.map(([key, label, min, max]) => <label key={key} className="text-sm font-bold text-slate-700">{label}<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="number" min={min} max={max} step="1" required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>)}</div>
    <label className="flex gap-3 items-center"><input type="checkbox" checked={form.require_link} onChange={(e) => setForm({ ...form, require_link: e.target.checked })} />Require an http/https work link on board challenges and work logs</label>
    <fieldset className="rounded-xl bg-slate-50 p-4"><legend className="font-bold text-slate-800">Other work that automatically earns tickets</legend>
      <div className="grid sm:grid-cols-2 gap-3">{[['stage', 'Stage submission with a valid work link'], ['mission', 'Claimed daily mission'], ['hustle', 'Side hustle with work link + minimum words'], ['work_log', 'Work log with minimum words']].map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.sources[key]} onChange={(e) => setForm({ ...form, sources: { ...form.sources, [key]: e.target.checked } })} />{label}</label>)}</div>
      <p className="mt-3 text-sm text-slate-600">Existing qualifying submissions also count once when a student opens the dashboard. Resubmitting the same stage, mission, work log, or side-hustle link cannot earn another ticket. Regular assignment grades and payouts retain their existing review process.</p>
    </fieldset>
    <label className="block font-bold text-slate-700">Repeatable challenge prompts · one per line<textarea rows={8} value={prompts} onChange={(e) => setPrompts(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 p-3 font-normal" /></label>
    <p className="text-sm text-slate-600">Use {'{audience}'} for a rotating audience. Prompts cycle with new audiences, constraints, and round numbers, with no final round. Automatic checks measure submission requirements; they do not grade creative quality or test whether a linked page is accessible. Duplicate responses are rejected.</p>
    <button disabled={busy} type="submit" className="rounded-lg bg-indigo-600 px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save Arcade settings'}</button>
    {message && <p role="status" className="text-emerald-700">{message}</p>}{error && <p role="alert" className="text-red-700">{error}</p>}
  </form>;
}
export default function AdminArcadeSettings() {
  const { policy, error } = useArcadePolicy();
  return error ? <p role="alert" className="text-red-700">{error}</p> : policy ? <SettingsForm initial={policy} /> : <p>Loading Arcade settings…</p>;
}
