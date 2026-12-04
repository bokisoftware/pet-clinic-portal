const SERVICES = {
  api: '/api/v1/health',
  billing: '/api/billing/health',
  campaigns: '/api/campaigns/health',
  insights: '/api/insights/health',
  documents: '/api/documents/health',
};
const FAILED_RUNS_BEFORE_ALERT = 2;
const TIMEOUT_MS = 10_000;

async function probe(url) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'pet-clinic-portal-monitor' },
    });
    return response.status === 200 ? 'up' : `answered ${response.status}`;
  } catch {
    return 'no answer';
  }
}

export function nextState(previous, results) {
  const state = {};
  const wentDown = [];
  const recovered = [];
  for (const [name, result] of Object.entries(results)) {
    const before = previous[name] ?? { failedRuns: 0, reported: false };
    if (result === 'up') {
      if (before.reported) recovered.push(name);
      state[name] = { failedRuns: 0, reported: false };
      continue;
    }
    const failedRuns = Math.min(before.failedRuns + 1, FAILED_RUNS_BEFORE_ALERT);
    const report = !before.reported && failedRuns >= FAILED_RUNS_BEFORE_ALERT;
    if (report) wentDown.push(name);
    state[name] = { failedRuns, reported: before.reported || report };
  }
  return { state, wentDown, recovered };
}

function message(site, results, wentDown, recovered) {
  const changes = [
    wentDown.length > 0 ? `down: ${wentDown.join(', ')}` : '',
    recovered.length > 0 ? `recovered: ${recovered.join(', ')}` : '',
  ].filter(Boolean);
  const lines = Object.entries(results).map(([name, result]) => `${name.padEnd(10)} ${result}`);
  return {
    subject: `Pet Clinic Portal ${changes.join('; ')}`,
    text: [`${site}`, '', ...lines, '', `Checked ${new Date().toISOString()}`].join('\n'),
  };
}

export default {
  async scheduled(_controller, env) {
    const names = Object.keys(SERVICES);
    const answers = await Promise.all(names.map((name) => probe(env.SITE + SERVICES[name])));
    const results = Object.fromEntries(names.map((name, index) => [name, answers[index]]));

    const previous = (await env.STATE.get('services', 'json')) ?? {};
    const { state, wentDown, recovered } = nextState(previous, results);
    if (JSON.stringify(state) !== JSON.stringify(previous)) await env.STATE.put('services', JSON.stringify(state));
    console.log(JSON.stringify({ results, wentDown, recovered }));
    if (wentDown.length === 0 && recovered.length === 0) return;

    const sent = await env.EMAIL.send({
      from: env.ALERT_FROM,
      to: env.ALERT_TO,
      ...message(env.SITE, results, wentDown, recovered),
    });
    console.log(JSON.stringify({ emailed: sent.messageId }));
  },
};
