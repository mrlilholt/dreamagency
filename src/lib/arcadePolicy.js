export const ARCADE_DEFAULTS = {
  enabled: true, starter_tickets: 1, play_cost: 1, completion_tickets: 1,
  source_tickets: 1, bonus_every: 3, bonus_tickets: 1,
  reward_xp: 25, reward_cash: 10, min_words: 40, require_link: false,
  sources: { stage: true, mission: true, hustle: true, work_log: true },
  prompts: [
    'Invent a useful tool for {audience}. Explain the problem, sketch a solution, and describe how you would test it.',
    'Redesign an everyday experience for {audience}. Explain what fails today, propose two changes, and describe a tradeoff.',
    'Pitch a new service for {audience}. Explain its value, outline three steps to build it, and identify one risk.',
    'Improve a system used by {audience}. Identify a bottleneck, propose a fix, and choose a way to measure success.',
  ],
};
const AUDIENCES = ['a new student', 'a busy librarian', 'a school club', 'a neighborhood shop', 'a sports team', 'a museum visitor', 'a school cafeteria', 'a community garden'];
const CONSTRAINTS = ['Use only materials already available.', 'Make it accessible to someone using one hand.', 'Work without electricity.', 'Keep the cost under $20.', 'Make it easy to repair.', 'Reduce waste.', 'Make the first version in one afternoon.'];
const integer = (value, fallback, min, max) => Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Math.floor(Number(value)))) : fallback;
export function normalizeArcadePolicy(raw = {}) {
  const d = ARCADE_DEFAULTS;
  const cost = integer(raw.play_cost, d.play_cost, 1, 20);
  const prompts = Array.isArray(raw.prompts) ? raw.prompts.filter((p) => typeof p === 'string' && p.trim()).map((p) => p.trim().slice(0, 1000)).slice(0, 50) : [];
  return {
    enabled: raw.enabled !== false,
    play_cost: cost,
    starter_tickets: integer(raw.starter_tickets, d.starter_tickets, cost, 100),
    completion_tickets: integer(raw.completion_tickets, d.completion_tickets, cost, 100),
    source_tickets: integer(raw.source_tickets, d.source_tickets, 1, 100),
    bonus_every: integer(raw.bonus_every, d.bonus_every, 0, 100),
    bonus_tickets: integer(raw.bonus_tickets, d.bonus_tickets, 0, 100),
    reward_xp: integer(raw.reward_xp, d.reward_xp, 0, 1000),
    reward_cash: integer(raw.reward_cash, d.reward_cash, 0, 1000),
    min_words: integer(raw.min_words, d.min_words, 10, 500),
    require_link: raw.require_link === true,
    sources: Object.fromEntries(Object.keys(d.sources).map((key) => [key, raw.sources?.[key] !== false])),
    prompts: prompts.length ? prompts : [...d.prompts],
  };
}
export function countWords(value = '') { return value.trim().split(/\s+/u).filter(Boolean).length; }
export function validWorkLink(value = '') {
  try { const u = new URL(value.trim()); return ['http:', 'https:'].includes(u.protocol) && Boolean(u.hostname); } catch { return false; }
}
export function validateArcadeResponse(response, link, policy) {
  if (countWords(response) < policy.min_words) return `Write at least ${policy.min_words} words about your solution.`;
  if ((policy.require_link || link.trim()) && !validWorkLink(link)) return 'Add a complete http:// or https:// work link.';
  if (response.length > 20000 || link.length > 2000) return 'Shorten your response or work link.';
  return '';
}
export function makeEndlessChallenge(round, policy) {
  const index = Math.max(0, round - 1);
  return {
    round,
    prompt: policy.prompts[index % policy.prompts.length].replaceAll('{audience}', AUDIENCES[Math.floor(index / policy.prompts.length) % AUDIENCES.length]),
    constraint: CONSTRAINTS[Math.floor(index / (policy.prompts.length * AUDIENCES.length)) % CONSTRAINTS.length],
    // Snapshot criteria/rewards so teacher edits never move the goalposts on an active challenge.
    min_words: policy.min_words, require_link: policy.require_link,
    completion_tickets: policy.completion_tickets, reward_xp: policy.reward_xp, reward_cash: policy.reward_cash,
    bonus_every: policy.bonus_every, bonus_tickets: policy.bonus_tickets,
  };
}
// Stage submissions have only a link in the legacy UI. Other writing uses the configured word requirement.
export function collectArcadeSources({ jobs = {}, hustles = {}, missions = [], workLogs = {} }, policy) {
  const result = [];
  if (policy.sources.stage) Object.entries(jobs).forEach(([id, job]) => {
    Object.entries(job.stages || {}).forEach(([stage, data]) => {
      if (['pending_review', 'completed', 'approved', 'returned'].includes(data.status) && validWorkLink(data.submission_content || ''))
        result.push({ key: `stage:${id}:${stage}`, type: 'stage', document_id: id, stage, title: `${job.contract_title || 'Assignment'} · stage ${stage}` });
    });
  });
  if (policy.sources.mission) missions.forEach((id) => result.push({ key: `mission:${id}`, type: 'mission', document_id: id, title: 'Daily mission' }));
  if (policy.sources.hustle) Object.entries(hustles).forEach(([id, job]) => {
    if (validWorkLink(job.submission_link || '') && countWords(job.submission_notes || '') >= policy.min_words)
      result.push({ key: `hustle:${id}:${job.submission_link.trim()}`, type: 'hustle', document_id: id, title: job.side_hustle_title || 'Side hustle' });
  });
  if (policy.sources.work_log) Object.entries(workLogs).forEach(([id, log]) => {
    const entries = Array.isArray(log.entries) ? log.entries : [];
    if (countWords(entries.map((e) => e.notes || '').join(' ')) >= policy.min_words && (!policy.require_link || entries.some((e) => validWorkLink(e.evidence_link || ''))))
      result.push({ key: `work_log:${id}`, type: 'work_log', document_id: id, title: log.title || 'Work log' });
  });
  return result;
}
