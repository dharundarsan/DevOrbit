import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Switch,
  TextField,
  Table,
  TableContainer,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  FormControlLabel,
  List,
  ListItemButton,
  Typography,
  Box,
} from '@mui/material';
import tables from './demo-tables.json';
import { href } from './data';

const pages = {
  12: ['Plans & Pricing', 'Configure monthly allowances and feature access.'],
  14: [
    'Payment Transactions',
    'Inspect payments, invoices and refund status.',
    { 'Total collected': '₹4,18,920', 'Successful payments': 1912, 'Failed payments': 32, Refunds: 16 },
  ],
  15: [
    'Promotions & Coupons',
    'Review discounts and complimentary offers.',
    {
      'Active coupons': 6,
      'Total redemptions': 1284,
      'Discounts applied': '₹72,150',
      'New subscribers': 384,
    },
  ],
  17: ['AI Request Logs', 'Provider metadata only. Questions and responses are private.'],
  18: ['AI Configuration', 'Manage provider settings, limits and credit costs.'],
  19: [
    'Content Management',
    'Browse learning plans, lessons, problems and feeds.',
    { 'Learning plans': 8, 'Learning tasks': 519, 'Coding problems': 342, Drafts: 19 },
  ],
  20: ['Learning plan editor', '28-Day System Design Lab'],
  21: ['Coding Problems', 'Review practice questions and editorial coverage.'],
  22: [
    'Tech Feed',
    'Monitor sources and featured articles.',
    { 'DEV Community': 412, 'Hacker News': 318, GitHub: 286, 'Other sources': 268 },
  ],
  23: [
    'Community moderation',
    'Review reports and recommended actions.',
    { 'Total posts': '14,820', 'Active contributors': 3912, 'Pending reports': 14, 'Resolved reports': 486 },
  ],
  24: [
    'Notifications',
    'Review campaign performance and compose a notification.',
    { 'Campaigns sent': 42, 'Delivery rate': '99.1%', 'Open rate': '44.8%', 'Click rate': '18.6%' },
  ],
  25: ['Support Inbox', 'Review conversations and account context.'],
  26: ['Feature flags', 'Manage availability and rollout across web and mobile.'],
  27: [
    'System Health',
    'Service status and background jobs.',
    { 'API uptime': '99.98%', 'Average response': '142 ms', 'Error rate': '0.12%', 'Job success': '99.6%' },
  ],
  28: ['Audit Logs', 'Review administrator changes and permissions.'],
};
const nav = {
  content: [
    ['content', 'Learning plans'],
    ['content/editor', 'Plan editor'],
    ['content/problems', 'Coding problems'],
    ['content/feed', 'Tech feed'],
  ],
  ai: [
    ['ai', 'AI Operations'],
    ['ai/requests', 'Request logs'],
    ['ai/configuration', 'Configuration'],
  ],
  audit: [
    ['audit', 'Admin history'],
    ['audit/example', 'Permissions'],
  ],
};
const queues = {
  20: [
    ['System Design Fundamentals', 'Describe the components of a scalable service.'],
    ['Scalability', 'Compare vertical and horizontal scaling.'],
    ['Load balancing', 'Distribute requests across healthy instances.'],
    ['Caching', 'Design a cache invalidation policy.'],
    ['Database design', 'Choose a storage model.'],
  ],
  23: [
    ['Spam · 4 reports', 'Repeated promotional links in the discussion thread.'],
    ['Conduct · 2 reports', 'Review reported comments on the system design post.'],
  ],
  25: [
    ['Arjun Kapoor', 'AI credits deducted but response failed'],
    ['Priya Sharma', 'Annual plan invoice missing'],
    ['Rahul Kumar', 'Unable to open my learning plan'],
  ],
  competitions: [
    ['Weekly coding challenge', '42 participants · Registration open'],
    ['System design sprint', '124 participants · Completed'],
  ],
};
function Editor({ type, notify }) {
  const [selected, pick] = useState(0);
  const items = queues[type],
    [name, body] = items[selected];
  return (
    <div className="grid equal">
      <Card className="report-panel" variant="outlined">
        <List>
          {items.map(([label], i) => (
            <ListItemButton key={label} selected={selected === i} onClick={() => pick(i)}>
              {label}
            </ListItemButton>
          ))}
        </List>
      </Card>
      <Card className="report-panel" variant="outlined" key={name}>
        <Stack spacing={2}>
          <h2>{name}</h2>
          {type !== 20 && <p>{body}</p>}
          <TextField
            multiline
            minRows={4}
            label={type === 20 ? 'Learning objectives' : type === 25 ? 'Reply' : 'Internal note'}
            defaultValue={type === 20 ? body : ''}
          />
          <Button variant="contained" onClick={() => notify('Demo only. No changes were sent.')}>
            {type === 20 ? 'Review draft' : type === 25 ? 'Preview reply' : 'Review action'}
          </Button>
        </Stack>
      </Card>
    </div>
  );
}
function Records({ number }) {
  const [filter, set] = useState(''),
    [selected, inspect] = useState(null);
  const [columns, ...rows] = tables[number];
  return (
    <Card variant="outlined" className="report-panel">
      <div className="spread wrap">
        <TextField size="small" label="Search records" value={filter} onChange={(e) => set(e.target.value)} />
        <Button variant="outlined" onClick={() => inspect(rows[0])}>
          Toggle example details
        </Button>
      </div>
      <TableContainer sx={{ mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c}>{c}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows
              .filter((row) => row.join(' ').toLowerCase().includes(filter.toLowerCase()))
              .map((row) => (
                <TableRow hover key={row.join()} onClick={() => inspect(row)}>
                  {row.map((v, i) => (
                    <TableCell key={i}>
                      {i === 0 ? (
                        <Button onClick={() => inspect(row)}>{v}</Button>
                      ) : v === 'On' || v === 'Off' ? (
                        <Switch
                          slotProps={{ input: { 'aria-label': columns[i] } }}
                          defaultChecked={v === 'On'}
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        v
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Dialog open={!!selected} onClose={() => inspect(null)} fullWidth maxWidth="xs">
        <DialogTitle>{selected?.[0]}</DialogTitle>
        <DialogContent>
          {columns.map((c, i) => (
            <Box key={i} sx={{ py: 1 }}>
              <Typography variant="caption" color="text.secondary">
                {c}
              </Typography>
              <div>{selected?.[i]}</div>
            </Box>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => inspect(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
function Settings({ plans }) {
  const features = plans
    ? ['AI Mentor', 'Learning plans', 'Advanced analytics', 'Priority support']
    : ['Ask AI', 'Explain', 'Quiz', 'Follow-up'];
  return (
    <Box
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(240px,100%),1fr))', gap: 2 }}
    >
      {(plans ? ['Free', 'Pro', 'Pro Plus'] : ['Cloudflare Workers AI']).map((name, i) => (
        <Card key={name} className="report-panel" variant="outlined">
          <Stack spacing={2}>
            <h2>{name}</h2>
            {plans ? (
              <Typography variant="h5">₹{[0, 199, 399][i]} / month</Typography>
            ) : (
              <TextField label="Model" defaultValue="llama-3.1-8b" />
            )}
            <TextField
              label={plans ? 'Monthly AI credits' : 'Requests per minute'}
              type="number"
              defaultValue={plans ? [0, 100, 300][i] : 15}
            />
            {features.map((f, index) => (
              <FormControlLabel
                key={f}
                label={f}
                control={<Switch defaultChecked={!plans || index <= i + 1} />}
              />
            ))}
          </Stack>
        </Card>
      ))}
    </Box>
  );
}
export default function Preview({ number, page, notify }) {
  const [title, subtitle, stats] = pages[number];
  const [message, edit] = useState('New learning resources are available.');
  return (
    <main>
      <Alert severity="info">Design preview · Sample data only. Changes stay on this screen.</Alert>
      <div>
        <h1>{page === 'competitions' ? 'Competitions' : title}</h1>
        <p>{page === 'competitions' ? 'Review coding battles and participation.' : subtitle}</p>
      </div>
      {nav[page] && (
        <div className="row wrap">
          {nav[page].map(([to, n]) => (
            <Button variant="outlined" component={Link} key={to} to={href(to)}>
              {n}
            </Button>
          ))}
        </div>
      )}
      {stats && page !== 'competitions' && (
        <div className="stats">
          {Object.entries(stats).map(([k, v]) => (
            <Card variant="outlined" key={k} component="section">
              <small>{k}</small>
              <b>{v}</b>
            </Card>
          ))}
        </div>
      )}
      {tables[number] && <Records number={number} />}
      {queues[number] && <Editor type={page === 'competitions' ? page : number} notify={notify} />}
      {[12, 18].includes(number) && <Settings plans={number === 12} />}
      {number === 24 && (
        <div className="grid equal">
          <TextField multiline label="Notification" value={message} onChange={(e) => edit(e.target.value)} />
          <Card className="report-panel">
            <Chip label="Push preview" />
            <p>{message}</p>
          </Card>
        </div>
      )}
      {number === 28 && (
        <Card className="report-panel">
          <h2>Administrator permissions</h2>
          {['Manage users', 'Manage subscriptions', 'Adjust credits', 'Review audit history'].map((label) => (
            <FormControlLabel key={label} label={label} control={<Switch defaultChecked />} />
          ))}
        </Card>
      )}
    </main>
  );
}
