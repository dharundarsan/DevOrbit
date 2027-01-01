import { AppError } from '../shared/model.js';
import { creditPeriod } from './article-ai.js';

const iso = (date) => new Date(date).toISOString().slice(0, 10);
const dayMs = 86400000;

// Only aggregate counts leave this endpoint. UTC dates match the credit ledger.
export async function adminAnalytics(db, directory, account, now = new Date()) {
  const current = creditPeriod(now).period;
  const days = Array.from({ length: 90 }, (_, i) => ({
    date: iso(+now - (89 - i) * dayMs),
    signups: 0,
    signins: 0,
    access: 0,
    grants: 0,
    deductions: 0,
    ask: 0,
    explain: 0,
    quiz: 0,
    followup: 0,
  }));
  const byDate = new Map(days.map((day) => [day.date, day]));
  const dateRow = (d) => (Number.isFinite(Date.parse(d)) ? byDate.get(iso(d)) : undefined);
  const months = Array.from({ length: 6 }, (_, i) => ({
    period: iso(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i - 5, 1)).slice(0, 7),
    used: 0,
    refunded: 0,
  }));
  const byMonth = new Map(months.map((m) => [m.period, m]));
  const currentRows = new Map();
  const wallets = db
    .collection('article_ai_credits')
    .find(
      { period: { $gte: months[0].period, $lte: current } },
      {
        projection: {
          owner: 1,
          period: 1,
          total: 1,
          remaining: 1,
          used: 1,
          usage: 1,
          refunded: 1,
          'adjustments.delta': 1,
          'adjustments.at': 1,
        },
      },
    );
  for await (const w of wallets) {
    const m = byMonth.get(w.period);
    if (!m) continue;
    m.used += w.used ?? 0;
    m.refunded += w.refunded ?? 0;
    if (w.period === current) currentRows.set(w.owner, { total: w.total, remaining: w.remaining });
    for (const [date, usage] of Object.entries(w.usage ?? {})) {
      const day = byDate.get(date);
      if (day) for (const k of ['ask', 'explain', 'quiz', 'followup']) day[k] += usage[k] ?? 0;
    }
    for (const e of w.adjustments ?? []) {
      const day = dateRow(e.at);
      if (day) day[e.delta > 0 ? 'grants' : 'deductions'] += Math.abs(e.delta);
    }
  }
  const actions = db
    .collection('admin_actions')
    .find(
      { kind: 'access', status: 'Applied', at: { $gte: new Date(days[0].date) } },
      { projection: { at: 1 } },
    );
  for await (const e of actions) {
    const day = dateRow(e.at);
    if (day) day.access++;
  }
  const plans = { Free: 0, Pro: 0, Unknown: 0 };
  const stats = {
    total: 0,
    knownSignup: 0,
    expiring: 0,
    ongoing: 0,
    expired: 0,
    allocated: 0,
    remaining: 0,
    exhausted: 0,
  };
  for (let page = 1; ; page++) {
    const { data, error } = await directory.listUsers({ page, perPage: 500 });
    if (error) throw new AppError(502, 'Unable to read the account directory.');
    for (const user of data.users) {
      const u = account(user, currentRows.get(user.id), now);
      stats.total++;
      plans[u.plan]++;
      const joined = dateRow(u.joined),
        last = dateRow(u.last);
      if (u.joined) stats.knownSignup++;
      if (joined) joined.signups++;
      if (last) last.signins++;
      if (u.plan === 'Pro') {
        stats.allocated += u.total;
        stats.remaining += u.remaining;
        if (!u.remaining) stats.exhausted++;
        if (!u.expires) stats.ongoing++;
        else if (Date.parse(u.expires) <= +now + 7 * dayMs) stats.expiring++;
      } else if (Date.parse(u.expires) <= +now) stats.expired++;
    }
    if (!(
      data.hasNext ?? (data.lastPage ? page < data.lastPage : !!data.nextPage || data.users.length === 500)
    ))
      break;
  }
  const [learning] = await db
    .collection('workspaces')
    .aggregate([
      {
        $group: {
          _id: null,
          ...Object.fromEntries(
            ['enrollments', 'cards', 'projects', 'resources'].map((k) => [
              k,
              { $sum: { $size: { $ifNull: ['$data.' + k, []] } } },
            ]),
          ),
        },
      },
    ])
    .toArray();
  return { stats, plans, days, months, learning: learning ?? {}, asOf: now };
}
