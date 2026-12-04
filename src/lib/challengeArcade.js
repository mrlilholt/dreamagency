// Arcade activities use existing class-filtered work and never award points themselves.
export function buildArcadeChallenges(contracts, hustles, contractJobs, hustleJobs, now = new Date()) {
  const contractChallenges = contracts.map((item) => ({
    key: `contract:${item.id}`, title: item.title, description: item.description,
    path: `/contract/${item.id}`, cash: Number(item.bounty) || 0,
    xp: Number(item.xp_reward) || 0, kind: 'Assignment',
    status: contractJobs[item.id]?.status || 'available',
    completions: contractJobs[item.id]?.status === 'completed' ? 1 : 0,
  }));
  const hustleChallenges = hustles.filter((item) => {
    if (item.status === 'archived') return false;
    if (item.status !== 'scheduled') return true;
    const drop = item.scheduled_date ? new Date(`${item.scheduled_date}T12:00:00`) : null;
    return drop && drop <= now;
  }).map((item) => {
    const job = hustleJobs[item.id];
    const levels = Array.isArray(item.levels) ? item.levels : [];
    const level = levels[Math.min(Math.max((job?.current_level || 1) - 1, 0), levels.length - 1)];
    return {
      key: `hustle:${item.id}`, title: item.title, description: level?.description || item.description,
      path: `/side-hustle/${item.id}`, cash: Number(level?.reward_cash ?? item.reward_cash) || 0,
      xp: Number(level?.reward_xp ?? item.reward_xp) || 0, kind: 'Side hustle',
      status: job?.status || 'available', completions: Number(job?.completed_count) || 0,
    };
  });
  return [...contractChallenges, ...hustleChallenges];
}

export function isArcadePlayable(challenge) {
  return !['completed', 'pending_review'].includes(challenge.status);
}

export function getRunProgress(run, challenges) {
  return (run?.steps || []).map((step) => {
    const challenge = challenges.find((item) => item.key === step.key);
    return { ...step, challenge, done: Boolean(challenge && challenge.completions > step.baseline) };
  });
}

export function randomArcadeIndex(length) { return Math.floor(Math.random() * length); }
