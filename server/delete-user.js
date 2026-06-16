#!/usr/bin/env node
/**
 * Simple admin server to delete a user and related data using Supabase Service Role key.
 * Usage:
 * 1. Install deps: npm install express @supabase/supabase-js
 * 2. Set env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_SECRET
 * 3. Run: node server/delete-user.js
 *
 * POST /delete-user
 * Headers: Authorization: Bearer <ADMIN_SECRET>
 * Body: { "userId": "<USER_UUID>" }
 */

const express = require('express');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ADMIN_SECRET = process.env.ADMIN_SECRET;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ADMIN_SECRET) {
  console.error('Please set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_SECRET in env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
const app = express();
app.use(express.json());

function checkAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token || token !== ADMIN_SECRET) return res.status(401).json({ error: 'unauthorized' });
  next();
}

app.post('/delete-user', checkAuth, async (req, res) => {
  const { userId } = req.body || {};
  if (!userId) return res.status(400).json({ error: 'userId required' });

  try {
    // Delete app data (service role bypasses RLS)
    await supabase.from('likes').delete().eq('user_id', userId);
    await supabase.from('comments').delete().eq('user_id', userId);
    await supabase.from('messages').delete().eq('sender_id', userId);
    await supabase.from('conversations').delete().or(`user1_id.eq.${userId},user2_id.eq.${userId}`);
    await supabase.from('follows').delete().or(`follower_id.eq.${userId},following_id.eq.${userId}`);
    await supabase.from('posts').delete().eq('user_id', userId);
    await supabase.from('profiles').delete().eq('id', userId);

    // Delete auth user via Admin REST endpoint
    const adminRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
      method: 'DELETE',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      },
    });

    if (!adminRes.ok) {
      const text = await adminRes.text();
      return res.status(500).json({ error: 'failed to delete auth user', details: text });
    }

    return res.json({ ok: true, userId });
  } catch (err) {
    console.error('Error deleting user:', err);
    return res.status(500).json({ error: 'internal_error', details: String(err) });
  }
});

const port = process.env.PORT || 8787;
app.listen(port, () => {
  console.log(`Admin delete server listening on http://localhost:${port}`);
});
