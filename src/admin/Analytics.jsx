import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme,
} from '@mui/material';
import { LineChart } from '@mui/x-charts/LineChart';
import { BarChart } from '@mui/x-charts/BarChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { Link } from 'react-router-dom';
import { demo, download, fmt, href, request } from './data';

const features = { ask: 'Ask AI', explain: 'Explain', quiz: 'Quiz', followup: 'Follow-up' };
function example() {
  const days = Array.from({ length: 90 }, (_, i) => ({
    date: new Date(Date.now() - (89 - i) * 86400000).toISOString().slice(0, 10),
    signups: Math.round(82 + i * 0.55 + 35 * Math.sin(i * 0.8)),
    signins: Math.round(195 + 60 * Math.cos(i * 0.42)),
    access: 5 + (i % 9),
    grants: i % 8 === 1 ? 150 : 0,
    deductions: i % 13 === 1 ? 25 : 0,
    ask: 640 + ((i * 123) % 510),
    explain: 425 + ((i * 41) % 420),
    quiz: 300 + ((i * 17) % 300),
    followup: 210 + ((i * 11) % 110),
  }));
  const now = new Date();
  const months = [42412, 54091, 60128, 64445, 72023, 84650].map((used, i) => ({
    period: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i - 5, 1)).toISOString().slice(0, 7),
    used,
    refunded: 310 + i * 110,
  }));
  return {
    stats: {
      total: 24892,
      knownSignup: 24892,
      allocated: 184200,
      remaining: 99550,
      exhausted: 132,
      expiring: 124,
      ongoing: 340,
      expired: 185,
    },
    plans: { Free: 23050, Pro: 1842, Unknown: 0 },
    days,
    months,
    learning: { enrollments: 22452, projects: 3290, resources: 12523, cards: 48322 },
  };
}
function Panel({ title, subtitle, children, action }) {
  return (
    <Card variant="outlined" className="report-panel">
      <div className="spread wrap">
        <h2>{title}</h2>
        {action}
      </div>
      {subtitle && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {subtitle}
        </Typography>
      )}
      {children}
    </Card>
  );
}
function Metrics({ items }) {
  return (
    <div className="stats">
      {items.map(([name, value, hint]) => (
        <Card key={name} variant="outlined" component="section">
          <Typography color="text.secondary" variant="body2">
            {name}
          </Typography>
          <b>{typeof value === 'number' ? fmt(value) : value}</b>
          <small>{hint}</small>
        </Card>
      ))}
    </div>
  );
}
function Series({ rows, fields, bar = false, monthly = false }) {
  const Chart = bar ? BarChart : LineChart;
  const { palette: p } = useTheme();
  const labels = rows.map((d) =>
    new Date(monthly ? d.period + '-01' : d.date).toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      month: 'short',
      ...(monthly ? { year: '2-digit' } : { day: 'numeric' }),
    }),
  );
  return (
    <Chart
      grid={{ horizontal: true }}
      height={234}
      skipAnimation
      colors={[p.primary.main, p.success.main, p.info.main]}
      xAxis={[{ scaleType: bar ? 'band' : 'point', data: labels, tickLabelStyle: { fontSize: 11 } }]}
      yAxis={[{ min: 0, tickMinStep: 1, width: 50 }]}
      margin={{ top: 15, right: 14, bottom: 4, left: 0 }}
      series={Object.entries(fields).map(([id, label]) => ({
        id,
        label,
        data: rows.map((row) => row[id]),
        ...(bar ? {} : { curve: 'linear', showMark: false }),
      }))}
    />
  );
}
function Report({ data, page }) {
  const [period, choose] = useState(30);
  const { stats: s, plans, months, learning } = data;
  const rows = data.days.slice(-period);
  const sum = (k) => rows.reduce((total, d) => total + d[k], 0);
  const total = Object.keys(features).reduce((acc, k) => acc + sum(k), 0);
  const current = months.at(-1),
    previous = months.at(-2);
  const { palette: p } = useTheme();
  const full = page === 'analytics',
    overview = page === 'overview',
    subs = page === 'subscriptions',
    ai = page === 'ai',
    credits = page === 'credits';
  const colors = [p.primary.main, p.success.main, p.info.main, p.warning.main];
  const breakdown = Object.entries(plans).map(([label, value], i) => ({
    id: label,
    label,
    value,
    color: [p.workspace.accentBorder, p.primary.main, p.text.secondary][i],
  }));
  const range = (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={period}
      aria-label="Reporting period"
      onChange={(_, v) => v && choose(v)}
    >
      {[7, 30, 90].map((n) => (
        <ToggleButton key={n} value={n}>
          {n}D
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
  const metrics = subs
    ? [
        ['Pro accounts', plans.Pro, 'Current access'],
        ['Expiring soon', s.expiring, 'Within 7 days'],
        ['No expiry', s.ongoing, 'Ongoing Pro access'],
        ['Expired', s.expired, 'Past their access date'],
      ]
    : ai || credits
      ? [
          ['Allocated', s.allocated, 'Current Pro balances'],
          ['Consumed', current.used, 'This UTC month'],
          ['Available', s.remaining, 'Across Pro accounts'],
          ['Exhausted', s.exhausted, 'Zero credits left'],
        ]
      : [
          ['Total users', s.total, fmt(s.knownSignup) + ' with signup dates'],
          ['Pro accounts', plans.Pro, ((100 * plans.Pro) / (s.total || 1)).toFixed(1) + '% of directory'],
          ['New users', sum('signups'), 'Last ' + period + ' days'],
          ['AI credits consumed', current.used, 'This UTC month'],
        ];
  const content = (
    <>
      {(full || ai) && (
        <div className="spread wrap">
          <div>
            <h1>{ai ? 'AI Operations' : 'Analytics'}</h1>
            <p>
              {ai
                ? 'Monitor credit usage and refunds.'
                : 'Track account growth, Pro access and learning activity across the directory.'}
            </p>
          </div>
          <div className="row wrap">
            {range}
            <Button variant="outlined" onClick={() => download(rows)}>
              Export daily CSV
            </Button>
          </div>
        </div>
      )}
      <Metrics items={metrics} />
      {(overview || full || subs) && (
        <div className="grid">
          <Panel
            title={subs ? 'Access changes' : 'Account activity'}
            subtitle={
              subs
                ? 'Manual changes applied each day, including extensions.'
                : 'Accounts by signup date and most recent sign-in, in UTC. Missing dates are excluded.'
            }
            action={!full && range}
          >
            <Series
              rows={rows}
              fields={subs ? { access: 'Access changes' } : { signups: 'Signups', signins: 'Last sign-in' }}
              bar={subs}
            />
          </Panel>
          <Panel
            title="Subscription distribution"
            action={<Link to={href('subscriptions')}>Subscriptions</Link>}
          >
            <Box sx={{ position: 'relative', my: 1 }}>
              <PieChart
                hideLegend
                skipAnimation
                height={155}
                series={[
                  {
                    data: breakdown.filter((d) => d.value),
                    innerRadius: 53,
                    outerRadius: 74,
                    paddingAngle: 1,
                  },
                ]}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'grid',
                  placeContent: 'center',
                  textAlign: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Typography variant="h6">{fmt(s.total)}</Typography>
                <small>Users</small>
              </Box>
            </Box>
            {breakdown.map((d) => (
              <div key={d.id} className="spread legend">
                <div>
                  <Box
                    component="i"
                    sx={{
                      display: 'inline-block',
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      bgcolor: d.color,
                      mr: 1,
                    }}
                  />
                  {d.label}
                </div>
                <strong>{fmt(d.value)}</strong>
              </div>
            ))}
          </Panel>
        </div>
      )}
      {!subs && (
        <div className="grid equal">
          <Panel
            title="Monthly AI usage"
            subtitle={
              fmt(previous.used) +
              ' credits consumed last month · ' +
              fmt(current.refunded) +
              ' recorded refunds this month'
            }
          >
            <Series rows={months} fields={{ used: 'Consumed', refunded: 'Refunded' }} monthly bar />
          </Panel>
          <Panel
            title="Usage by feature"
            action={credits ? range : <Chip label={period + ' days'} size="small" />}
            subtitle="Feature tracking starts with this release. Older usage appears in monthly totals only."
          >
            {Object.entries(features).map(([key, name], i) => (
              <Box key={key} sx={{ mt: 2 }}>
                <div className="spread">
                  {name}
                  <strong>{fmt(sum(key))}</strong>
                </div>
                <LinearProgress
                  variant="determinate"
                  aria-label={name}
                  value={(100 * sum(key)) / (total || 1)}
                  sx={{
                    height: 6,
                    mt: 0.7,
                    borderRadius: 2,
                    '& .MuiLinearProgress-bar': { bgcolor: colors[i] },
                  }}
                />
              </Box>
            ))}
          </Panel>
        </div>
      )}
      {(ai || full || credits) && (
        <div className="grid equal">
          <Panel
            title="Daily credit consumption"
            subtitle={fmt(total) + ' credits with feature data over ' + period + ' days'}
          >
            <Series
              rows={rows.map((day) => ({
                ...day,
                used: Object.keys(features).reduce((n, key) => n + day[key], 0),
              }))}
              fields={{ used: 'Credits used' }}
            />
          </Panel>
          <Panel title="Credit adjustments" subtitle="Credits added or deducted manually, by day.">
            <Series rows={rows} fields={{ grants: 'Granted', deductions: 'Deducted' }} bar />
          </Panel>
        </div>
      )}
      {full && (
        <>
          <h2>Learning activity</h2>
          <Metrics
            items={[
              ['Plans enrolled', learning.enrollments ?? 0],
              ['Projects', learning.projects ?? 0],
              ['Saved resources', learning.resources ?? 0],
              ['Revision cards', learning.cards ?? 0],
            ]}
          />
          {demo ? (
            <Panel title="Revenue analytics" subtitle="Illustrative monthly revenue in INR · Demo only">
              <Series
                rows={months.map((month, i) => ({
                  ...month,
                  revenue: [242000, 268000, 289000, 312000, 338000, 366558][i],
                }))}
                fields={{ revenue: 'Recurring revenue (₹)' }}
                monthly
                bar
              />
            </Panel>
          ) : (
            <Alert severity="info">
              Revenue and recurring payments are unavailable because Pro access is granted manually.
            </Alert>
          )}
        </>
      )}
      {demo && ai && (
        <Stack direction="row" spacing={2}>
          <Link to={href('ai/requests')}>Request logs</Link>
          <Link to={href('ai/configuration')}>Configuration</Link>
        </Stack>
      )}
    </>
  );
  return full || ai ? <main>{content}</main> : content;
}
let cached;
export function Analytics({ page, revision }) {
  const [result, show] = useState(() => (cached?.revision === revision ? cached.data : null));
  const [error, fail] = useState('');
  const [retry, again] = useState(0);
  useEffect(() => {
    let active = true;
    fail('');
    if (!cached || cached.revision !== revision || Date.now() - cached.at > 60000 || retry) {
      const entry = { revision, at: Date.now() };
      entry.promise = (demo ? Promise.resolve(example()) : request('admin/analytics')).then(
        (data) => (entry.data = data),
      );
      cached = entry;
    }
    cached.promise
      .then((data) => {
        if (active) show(data);
      })
      .catch((e) => {
        if (active) {
          fail(e.message);
          cached = null;
        }
      });
    return () => {
      active = false;
    };
  }, [revision, retry]);
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={() => again((n) => n + 1)}>Retry</Button>}>
        {error}
      </Alert>
    );
  if (!result)
    return (
      <Box component={page === 'analytics' || page === 'ai' ? 'main' : 'div'} sx={{ p: 3 }}>
        <LinearProgress aria-label="Loading analytics" />
      </Box>
    );
  return <Report data={result} page={page} />;
}
