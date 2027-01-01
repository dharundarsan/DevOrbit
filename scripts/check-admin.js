import { MongoClient } from 'mongodb';
import { createClient } from '@supabase/supabase-js';
import { isAdmin } from '../server/admin.js';

// Use direct read operations here. Normal application startup also provisions indexes.
const env = process.env;
const required = [
  'APP_ORIGIN',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'MONGODB_URI',
  'DEVORBIT_ADMIN_EMAIL',
];
const missing = required.filter((key) => !env[key]?.trim());
if (missing.length) {
  console.error('Missing server settings: ' + missing.join(', '));
  process.exit(1);
}
if (env.SUPABASE_PUBLISHABLE_KEY === env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('The public and admin keys must be distinct.');
  process.exit(1);
}
let step = 'Supabase directory';
let client;
try {
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
    for (let page = 1; ; page++) {
      const { data, error } = await admin.listUsers({ page, perPage: 100 });
      if (error) throw error;
      if (data.users.some(isAdmin)) break;
      if (!data.nextPage && data.users.length < 100) {
        step = 'Verified owner account';
        throw new Error();
      }
    }
    console.log('Supabase directory accessible. Verified owner found.');
  } else {
    console.log('Workspace directory enabled. Owner verification occurs on sign-in.');
  }
  step = 'MongoDB connectivity';
  client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 });
  const db = client.db(env.MONGODB_DB || 'devgrowth');
  await db.command({ ping: 1 });
  for (const name of ['article_ai_credits', 'admin_actions', 'admin_accounts', 'profiles', 'workspaces']) {
    step = 'MongoDB read access for ' + name;
    await db.collection(name).findOne({}, { projection: { _id: 1 } });
  }
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    step = 'Workspace directory query';
    const { accountDirectory } = await import('../server/admin-directory.js');
    await accountDirectory(db).listUsers({ page: 1, perPage: 1 });
  }
  console.log('MongoDB reads succeeded. No records changed.');
} catch {
  console.error(step + ' check failed. Check the server configuration and account permissions.');
  process.exitCode = 1;
} finally {
  await client?.close();
}
