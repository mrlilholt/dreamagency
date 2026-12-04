import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Briefcase, CheckCircle, Dice5, Gamepad2, LockKeyhole, Radar, Sparkles, Target, Trophy } from 'lucide-react';
import EndlessArcade from './EndlessArcade';
import { getRunProgress, isArcadePlayable, randomArcadeIndex } from '../lib/challengeArcade';

const MODES = [
  { id: 'wheel', name: 'Destiny Wheel', icon: Radar, copy: 'Give your next challenge a spin.', color: 'bg-violet-600' },
  { id: 'cases', name: 'Mystery Cases', icon: Briefcase, copy: 'Three cases. Which one is yours?', color: 'bg-blue-600' },
  { id: 'dice', name: 'Dice Quest', icon: Dice5, copy: 'Roll a number. Meet your next mission.', color: 'bg-rose-600' },
  { id: 'bounty', name: 'Reward Hunt', icon: Target, copy: 'Choose from the biggest XP rewards.', color: 'bg-emerald-700' },
  { id: 'heist', name: 'Agency Heist', icon: LockKeyhole, copy: 'Three assignments. One vault to crack.', color: 'bg-amber-700' },
  { id: 'ladder', name: 'Challenge Ladder', icon: Trophy, copy: 'Build momentum with a five-step run.', color: 'bg-indigo-600' },
];

function readRun(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return ['heist', 'ladder'].includes(value?.mode) && Array.isArray(value.steps) && value.steps.length <= 5 &&
      value.steps.every((step) => typeof step.key === 'string' && Number.isFinite(step.baseline)) ? value : null;
  } catch { return null; }
}

export default function ChallengeArcade({ challenges, userId, labels, sources }) {
  const location = useLocation();
  const storageKey = `dream-agency:arcade:${userId}`;
  const [run, setRun] = useState(() => readRun(storageKey));
  const [mode, setMode] = useState(run?.mode || 'wheel');
  const [pick, setPick] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [rollLabel, setRollLabel] = useState('');
  const timer = useRef(null);
  const available = challenges.filter(isArcadePlayable);
  const selected = MODES.find((item) => item.id === mode);
  const steps = getRunProgress(run, challenges);
  const completed = steps.filter((step) => step.done).length;
  const runDone = steps.length > 0 && completed === steps.length;
  const nextStep = steps.find((step) => !step.done);
  const revealed = challenges.find((item) => item.key === pick);
  const isRunMode = ['heist', 'ladder'].includes(mode);
  const needed = mode === 'heist' ? 3 : 5;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (location.hash === '#challenge-arcade') document.getElementById('challenge-arcade')?.scrollIntoView();
  }, [location.hash]);
  useEffect(() => {
    try {
      if (run) localStorage.setItem(storageKey, JSON.stringify(run));
      else localStorage.removeItem(storageKey);
    } catch { /* The activity still works when browser storage is unavailable. */ }
  }, [run, storageKey]);

  function changeMode(id) {
    clearTimeout(timer.current);
    setRolling(false);
    setPick(null);
    setRollLabel('');
    setMode(id);
  }

  function reveal(caseNumber) {
    if (!available.length || rolling) return;
    setRolling(true);
    setPick(null);
    const die = randomArcadeIndex(6) + 1;
    const index = randomArcadeIndex(available.length);
    setRollLabel(mode === 'dice' ? `You rolled ${die}` : mode === 'cases' ? `Case ${caseNumber} opened` : 'The wheel chose');
    timer.current = setTimeout(() => {
      setPick(available[index].key);
      setRolling(false);
    }, 850);
  }

  function startRun() {
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = randomArcadeIndex(i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    if (mode === 'ladder') pool.sort((a, b) => a.xp - b.xp);
    setRun({ mode, steps: pool.slice(0, needed).map((item) => ({ key: item.key, baseline: item.completions, title: item.title })) });
  }

  function rewardCard(challenge) {
    const playable = isArcadePlayable(challenge);
    return <div key={challenge.key} className="rounded-xl border theme-border theme-surface p-5 text-left">
      <p className="text-sm theme-muted">{challenge.kind}</p>
      <h4 className="mt-1 text-lg font-bold theme-text">{challenge.title}</h4>
      {challenge.description && <p className="mt-2 text-sm theme-muted line-clamp-3">{challenge.description}</p>}
      <p className="mt-3 font-bold theme-text">{challenge.xp} {labels.xp} · {challenge.cash} {labels.currency}</p>
      <p className="mt-1 text-sm theme-muted">Base rewards · earned through the usual completion and approval process.</p>
      <Link to={challenge.path} className="inline-flex mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700">
        {playable ? 'Open challenge' : challenge.status === 'pending_review' ? 'View submission' : 'View completed work'}
      </Link>
    </div>;
  }

  return <section id="challenge-arcade" aria-labelledby="arcade-heading" className="mb-10 scroll-mt-20">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div><p className="flex items-center gap-2 text-sm font-bold theme-accent"><Gamepad2 size={18} /> PICK YOUR NEXT ADVENTURE</p>
        <h2 id="arcade-heading" className="mt-1 text-2xl font-extrabold theme-text">Challenge Arcade</h2>
        <p className="mt-1 theme-muted">Play to find your next challenge. Complete the work to earn your rewards.</p></div>
      <span className="rounded-full theme-surface border theme-border px-3 py-1 text-sm font-bold theme-text">{available.length} ready to play</span>
    </div>
    <EndlessArcade userId={userId} labels={labels} sources={sources} />
    <h3 className="mb-3 text-lg font-bold theme-text">Explore your class assignments</h3>
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      {MODES.map((activity) => { const { id, name, copy, color } = activity; const Icon = activity.icon; return <button key={id} type="button" onClick={() => changeMode(id)} aria-pressed={mode === id}
        className={`rounded-2xl border p-4 text-left transition theme-surface theme-border hover:shadow-md focus-visible:outline-2 focus-visible:outline-indigo-500 ${mode === id ? 'ring-2 ring-indigo-500' : ''}`}>
        <span className={`inline-flex p-2 rounded-xl text-white ${color}`}><Icon size={22} /></span>
        <span className="block mt-3 font-extrabold theme-text">{name}</span><span className="block mt-1 text-sm theme-muted">{copy}</span>
      </button>; })}
    </div>
    <div className="mt-4 rounded-2xl border theme-border theme-surface p-5 sm:p-6">
      <h3 className="text-xl font-bold theme-text">{selected.name}</h3>
      {!available.length && <p className="mt-3 theme-muted">No challenges ready right now. Work awaiting review stays with your teacher; new class challenges will appear here when available.</p>}
      {!isRunMode && mode !== 'bounty' && <div className="mt-4">
        {mode === 'cases' ? <div className="grid grid-cols-3 gap-3">{[1, 2, 3].map((number) => <button key={number} type="button" disabled={!available.length || rolling} onClick={() => reveal(number)} className="rounded-xl bg-blue-600 text-white p-4 font-bold disabled:opacity-50 hover:bg-blue-700"><Briefcase className="mx-auto mb-2" />Case {number}</button>)}</div> :
          <button type="button" disabled={!available.length || rolling} onClick={() => reveal()} className="flex items-center gap-3 rounded-xl bg-indigo-600 px-6 py-4 text-white font-bold disabled:opacity-50 hover:bg-indigo-700">
            {mode === 'wheel' ? <Radar className={rolling ? 'motion-safe:animate-spin' : ''} /> : <Dice5 className={rolling ? 'motion-safe:animate-bounce' : ''} />}
            {rolling ? 'Choosing your challenge…' : mode === 'wheel' ? 'Spin the wheel' : 'Roll the dice'}
          </button>}
        <div aria-live="polite" aria-atomic="true" className="mt-4">
          {rolling && <p className="theme-muted">Revealing your next adventure…</p>}
          {!rolling && revealed && <><p className="mb-3 font-bold theme-accent">{rollLabel}!</p>{rewardCard(revealed)}</>}
        </div>
      </div>}
      {mode === 'bounty' && <><p className="mt-2 theme-muted">The highest base XP available in your class. Pick a reward worth working toward.</p><div className="mt-4 grid md:grid-cols-3 gap-3">{[...available].sort((a, b) => b.xp - a.xp).slice(0, 3).map(rewardCard)}</div></>}
      {isRunMode && <div className="mt-3">
        <p className="theme-muted">{mode === 'heist' ? 'Get the intel, bypass security, then crack the vault.' : 'Climb from lower to higher base XP.'} Each step is real class work. Finish all {needed} for a victory reveal; each challenge pays its own normal rewards.</p>
        {run && run.mode !== mode && <p className="mt-3 text-sm theme-muted">You have a saved {run.mode === 'heist' ? 'heist' : 'ladder'}. Starting here replaces that run.</p>}
        {run?.mode === mode ? <>
          <p className="mt-4 font-bold theme-text" aria-live="polite">{completed} / {steps.length} steps complete</p>
          <progress value={completed} max={steps.length} aria-label="Challenge run progress" className="mt-2 w-full accent-indigo-600" />
          <ol className="mt-4 space-y-2">{steps.map((step, index) => <li key={step.key} className="flex items-center gap-3 rounded-lg border theme-border p-3 theme-text">
            {step.done ? <CheckCircle size={20} className="text-emerald-600 shrink-0" /> : <span className="font-bold">{index + 1}.</span>}
            <span>{step.challenge?.title || step.title}<span className="block text-sm theme-muted">{step.done ? 'Complete' : !step.challenge ? 'No longer available · start a new run to replace it' : step.challenge.status === 'pending_review' ? 'Awaiting teacher review' : step === nextStep ? 'Your next step' : 'Coming up'}</span></span>
          </li>)}</ol>
          {runDone ? <div role="status" className="mt-4 rounded-xl bg-indigo-600 text-white p-6 text-center"><Sparkles className="mx-auto mb-2 motion-safe:animate-bounce" /><h4 className="text-2xl font-extrabold">{mode === 'heist' ? 'Vault cracked!' : 'You reached the top!'}</h4><p className="mt-2">Every step earned. Every challenge conquered.</p></div> : nextStep?.challenge && <div className="mt-4">{rewardCard(nextStep.challenge)}</div>}
          <button type="button" disabled={available.length < needed} onClick={startRun} className="mt-4 rounded-lg border theme-border px-4 py-2 font-bold theme-text disabled:opacity-50">{runDone ? 'Play again' : 'Replace run'}</button>
        </> : <button type="button" disabled={available.length < needed} onClick={startRun} className="mt-4 rounded-lg bg-indigo-600 px-5 py-3 font-bold text-white disabled:opacity-50">Start {mode === 'heist' ? 'heist' : 'ladder'}</button>}
        {available.length < needed && <p className="mt-2 text-sm theme-muted">Needs {needed} different available challenges. Try the wheel, cases, or reward hunt while more work opens up.</p>}
      </div>}
    </div>
  </section>;
}
