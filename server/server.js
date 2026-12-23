const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const cloudKitService = require('./cloudkitService');
const { SERVER_CONFIG, CLOUDKIT_CONFIG } = require('./config');

const app = express();
// Railway terminates TLS in front of the app; this makes req.ip the client's IP.
app.set('trust proxy', 1);

// CORS configuration - allow multiple domains for password reset
app.use(cors({
  origin: [
    "https://tuneboxed.com",
    "https://www.tuneboxed.com",
    "http://localhost:3000",
    "http://localhost:3001"
  ],
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"],
  credentials: false
}));

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  const allowedOrigins = [
    "https://tuneboxed.com",
    "https://www.tuneboxed.com",
    "http://localhost:3000",
    "http://localhost:3001"
  ];
  
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-cloudkit-auth');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.status(200).end();
});

// Parse JSON bodies
app.use(express.json());

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

// In-memory fixed-window limiter; resets on restart, which is fine for one instance.
const rateBuckets = new Map();
function rateLimit(name, max, windowMs) {
  return (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.reset) {
      rateBuckets.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    if (++bucket.count > max) {
      return res.status(429).json({ error: 'Too many requests. Try again shortly.' });
    }
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) if (now > bucket.reset) rateBuckets.delete(key);
}, 60 * 1000).unref();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'TuneBoxed CloudKit Proxy Server Running',
    environment: SERVER_CONFIG.environment,
    timestamp: new Date().toISOString()
  });
});

// 🎯 UNIFIED CREDENTIALS ENDPOINT - All API credentials for iOS app
app.get('/api/config/all-credentials', async (req, res) => {
  try {
    // Check authorization header
    const authHeader = req.headers.authorization;
    const expectedBearer = 'Bearer tuneboxed-ios-app';
    
    if (!authHeader || authHeader !== expectedBearer) {
      return res.status(401).json({ 
        error: 'Unauthorized - Invalid bearer token' 
      });
    }

    console.log('📱 iOS app requesting all API credentials');

    // Only public values. The Spotify secret is served to app builds released
    // before the server-side Spotify endpoints, and only while
    // SERVE_LEGACY_SPOTIFY_SECRET=true. Remove that variable once they're gone.
    const credentials = {
      spotify_client_id: process.env.SPOTIFY_CLIENT_ID || '',
      supabase_api_key: process.env.SUPABASE_API_KEY || '',
      email_from: process.env.EMAIL_FROM || 'noreply@tuneboxed.com'
    };
    if (process.env.SERVE_LEGACY_SPOTIFY_SECRET === 'true') {
      credentials.spotify_client_secret = process.env.SPOTIFY_CLIENT_SECRET || '';
    }

    // Log which credentials are available (without exposing values)
    const availableCredentials = Object.entries(credentials)
      .filter(([key, value]) => value && value.length > 0)
      .map(([key]) => key);
    
    console.log('✅ Available credentials:', availableCredentials);
    console.log('❌ Missing credentials:', Object.keys(credentials).filter(key => !credentials[key]));

    res.json(credentials);

  } catch (error) {
    console.error('❌ Credentials endpoint error:', error.message);
    res.status(500).json({ 
      error: 'Failed to retrieve credentials',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 🎵 SPOTIFY TOKEN ENDPOINTS - the client secret never leaves the server
const SPOTIFY_REDIRECT_URI = 'tuneboxed://spotify-callback';

async function spotifyTokenRequest(params) {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Spotify is not configured on the server');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`
    },
    body: new URLSearchParams(params).toString()
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

const pickTokenFields = (data) => {
  const out = {};
  for (const key of ['access_token', 'token_type', 'expires_in', 'refresh_token', 'scope', 'error', 'error_description']) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
};

app.post('/api/spotify/token', rateLimit('spotify-token', 20, 60 * 1000), async (req, res) => {
  const { code, redirect_uri } = req.body || {};
  if (typeof code !== 'string' || !code || code.length > 2048) {
    return res.status(400).json({ error: 'invalid_request' });
  }
  if (redirect_uri && redirect_uri !== SPOTIFY_REDIRECT_URI) {
    return res.status(400).json({ error: 'invalid_redirect_uri' });
  }
  try {
    const { status, data } = await spotifyTokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: SPOTIFY_REDIRECT_URI
    });
    res.status(status).json(pickTokenFields(data));
  } catch (error) {
    console.error('❌ Spotify code exchange failed:', error.message);
    res.status(502).json({ error: 'spotify_unavailable' });
  }
});

app.post('/api/spotify/refresh', rateLimit('spotify-refresh', 30, 60 * 1000), async (req, res) => {
  const { refresh_token } = req.body || {};
  if (typeof refresh_token !== 'string' || !refresh_token || refresh_token.length > 2048) {
    return res.status(400).json({ error: 'invalid_request' });
  }
  try {
    const { status, data } = await spotifyTokenRequest({ grant_type: 'refresh_token', refresh_token });
    res.status(status).json(pickTokenFields(data));
  } catch (error) {
    console.error('❌ Spotify refresh failed:', error.message);
    res.status(502).json({ error: 'spotify_unavailable' });
  }
});

// App-only token for public catalog lookups (share extension). Cached so
// callers share one token instead of each hitting Spotify.
let catalogToken = { value: null, expiresAt: 0 };
app.post('/api/spotify/client-token', rateLimit('spotify-client', 30, 60 * 1000), async (req, res) => {
  try {
    if (!catalogToken.value || Date.now() > catalogToken.expiresAt) {
      const { status, data } = await spotifyTokenRequest({ grant_type: 'client_credentials' });
      if (status !== 200 || !data.access_token) {
        return res.status(502).json({ error: 'spotify_unavailable' });
      }
      catalogToken = {
        value: data.access_token,
        expiresAt: Date.now() + (data.expires_in - 60) * 1000
      };
    }
    res.json({
      access_token: catalogToken.value,
      token_type: 'Bearer',
      expires_in: Math.max(0, Math.floor((catalogToken.expiresAt - Date.now()) / 1000))
    });
  } catch (error) {
    console.error('❌ Spotify client token failed:', error.message);
    res.status(502).json({ error: 'spotify_unavailable' });
  }
});

// 🎯 WELCOME EMAIL ENDPOINT - only for an account created in the last few minutes
const welcomeSent = new Set();
app.post('/api/send-welcome-email', rateLimit('welcome', 5, 60 * 60 * 1000), async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !email.includes('@') || email.length > 254) {
    return res.status(400).json({ error: 'Valid email address is required' });
  }
  // Same response either way, so this can't be used to probe for accounts.
  const done = () => res.json({ success: true });
  try {
    if (welcomeSent.has(email)) return done();
    const result = await cloudKitService.queryRecords({
      recordType: 'User',
      filterBy: [{ fieldName: 'email', comparator: 'EQUALS', fieldValue: { value: email } }],
      resultsLimit: 1
    });
    const record = result.records?.[0];
    const createdAt = record?.created?.timestamp;
    if (!record || !createdAt || Date.now() - createdAt > 15 * 60 * 1000) return done();
    welcomeSent.add(email);

    const username = escapeHtml(record.fields.username?.value || 'there');
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: `TuneBoxed <${process.env.EMAIL_FROM || 'noreply@tuneboxed.com'}>`,
        to: [email],
        subject: 'Welcome to TuneBoxed',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #222;">
            <h1 style="color: #FD9C07; font-size: 26px; margin: 0 0 20px;">Welcome to TuneBoxed</h1>
            <p style="font-size: 16px; line-height: 1.5;">Hi ${username},</p>
            <p style="font-size: 16px; line-height: 1.5;">You're in. Share the song you can't stop playing, follow people with taste you trust, and put your picks in the ring in Battle Mode.</p>
            <p style="font-size: 16px; line-height: 1.5;"><a href="https://tuneboxed.com" style="color: #018DFE;">tuneboxed.com</a></p>
          </div>
        `,
        text: `Hi ${record.fields.username?.value || 'there'},\n\nYou're in. Share the song you can't stop playing, follow people with taste you trust, and put your picks in the ring in Battle Mode.\n\nhttps://tuneboxed.com`
      })
    });
    if (!emailResponse.ok) console.error('❌ Welcome email failed:', emailResponse.status);
    done();
  } catch (error) {
    console.error('❌ Welcome email error:', error.message);
    done();
  }
});

// 🗄️ SUPABASE (service role, server only)
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://sfzaadnpkqgsdzidhqie.supabase.co';

async function supabaseRequest(path, { method = 'GET', body, prefer } = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json'
  };
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Supabase ${method} ${path.split('?')[0]} ${response.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function findUserByUsername(username) {
  const result = await cloudKitService.queryRecords({
    recordType: 'User',
    filterBy: [{ fieldName: 'username', comparator: 'EQUALS', fieldValue: { value: username } }],
    resultsLimit: 1
  });
  return result.records?.[0] || null;
}

const normalizeUsername = (value) =>
  typeof value === 'string' ? value.trim().replace(/^@+/, '').toLowerCase() : '';

// 🤝 REFERRALS - recorded only for a real account created in the last 3 days
app.post('/api/referrals', rateLimit('referrals', 10, 60 * 60 * 1000), async (req, res) => {
  const referrer = normalizeUsername(req.body?.referrer);
  const referred = normalizeUsername(req.body?.referred);
  if (!referrer || !referred || referrer === referred || referrer.length > 40 || referred.length > 40) {
    return res.status(400).json({ error: 'invalid_referral' });
  }
  try {
    const [referredUser, referrerUser] = await Promise.all([
      findUserByUsername(referred),
      findUserByUsername(referrer)
    ]);
    if (!referrerUser) return res.status(404).json({ error: 'unknown_referrer' });
    const createdAt = referredUser?.created?.timestamp;
    if (!referredUser || !createdAt || Date.now() - createdAt > 3 * 24 * 60 * 60 * 1000) {
      return res.status(409).json({ error: 'not_a_new_account' });
    }
    await supabaseRequest('referrals?on_conflict=referred_username', {
      method: 'POST',
      body: { referrer_username: referrer, referred_username: referred },
      prefer: 'resolution=ignore-duplicates,return=minimal'
    });
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Referral failed:', error.message);
    res.status(502).json({ error: 'referral_failed' });
  }
});

// 🥊 DAILY FIGHT - the server builds tonight's card from CloudKit and publishes
// it for tuneboxed.com/fight. Mirrors DailyFight.fighters(from:) in the app.
const FIGHT_OPENS_AT_HOUR = 22;
const FIGHT_SIZE = 16;

function chicagoParts(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return {
    ymd: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    offsetMs: Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - Math.floor(ms / 1000) * 1000
  };
}

function chicagoDayStart(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let start = guess - chicagoParts(guess).offsetMs;
  start = guess - chicagoParts(start).offsetMs;
  return start;
}

const previewCache = new Map();
async function findPreview(title, artist) {
  const key = `${title}|${artist}`.toLowerCase();
  if (previewCache.has(key)) return previewCache.get(key);
  let url = null;
  try {
    const term = encodeURIComponent(`${title} ${artist}`);
    const response = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=5`);
    const data = await response.json();
    const results = data.results || [];
    const exact = results.find((r) => (r.trackName || '').toLowerCase() === title.toLowerCase());
    url = (exact || results[0])?.previewUrl || null;
  } catch {
    url = null;
  }
  previewCache.set(key, url);
  return url;
}

const httpsOrNull = (value) => (typeof value === 'string' && value.startsWith('https://') ? value : null);

async function publishDailyFight() {
  const now = chicagoParts(Date.now());
  if (now.hour < FIGHT_OPENS_AT_HOUR) return;

  const genres = await supabaseRequest(`daily_genres?date=eq.${now.ymd}&select=genre&limit=1`);
  const genre = genres?.[0]?.genre;
  if (!genre) return;

  const start = chicagoDayStart(now.ymd);
  const end = start + 24 * 60 * 60 * 1000 + 60 * 60 * 1000; // generous; filtered below
  const result = await cloudKitService.queryRecords({
    recordType: 'Post',
    filterBy: [
      { fieldName: 'genre', comparator: 'EQUALS', fieldValue: { value: genre } },
      { fieldName: 'createdAt', comparator: 'GREATER_THAN_OR_EQUALS', fieldValue: { value: start, type: 'TIMESTAMP' } },
      { fieldName: 'createdAt', comparator: 'LESS_THAN', fieldValue: { value: end, type: 'TIMESTAMP' } }
    ],
    sortBy: [{ fieldName: 'createdAt', ascending: false }],
    resultsLimit: 200
  });

  const seen = new Set();
  const posts = (result.records || [])
    .map((r) => ({
      title: r.fields.songTitle?.value || '',
      artist: r.fields.artist?.value || '',
      by: r.fields.username?.value || '',
      likes: Math.max(0, Number(r.fields.likes?.value) || 0),
      createdAt: Number(r.fields.createdAt?.value) || 0,
      type: r.fields.type?.value || 'regular',
      artworkUrl: httpsOrNull(r.fields.postImageURL?.value),
      previewUrl: httpsOrNull(r.fields.previewUrl?.value)
    }))
    .filter((p) => p.type !== 'songOfWeek' && p.title && chicagoParts(p.createdAt).ymd === now.ymd)
    .sort((a, b) => (b.likes - a.likes) || (a.createdAt - b.createdAt))
    .filter((p) => {
      const key = `${p.title.toLowerCase()}|${p.artist.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, FIGHT_SIZE);
  if (posts.length < 2) return;

  const fighters = await Promise.all(posts.map(async (p, i) => ({
    seed: i + 1,
    title: p.title,
    artist: p.artist,
    by: p.by,
    likes: p.likes,
    artworkUrl: p.artworkUrl,
    previewUrl: p.previewUrl || await findPreview(p.title, p.artist)
  })));

  await supabaseRequest('rpc/publish_daily_fight', {
    method: 'POST',
    body: { p_day: now.ymd, p_genre: genre, p_fighters: fighters }
  });
  console.log(`🥊 Daily fight published: ${now.ymd} ${genre} (${fighters.length} fighters)`);
}

if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
  const runDailyFight = () => publishDailyFight().catch((error) => {
    console.error('❌ Daily fight publish failed:', error.message);
  });
  setInterval(runDailyFight, 5 * 60 * 1000).unref();
  runDailyFight();
}

// 🎯 EMAIL SENDING ENDPOINT - Send password reset emails
app.post('/api/send-reset-email', rateLimit('reset-email', 5, 15 * 60 * 1000), async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    
    if (!email || !email.includes('@') || email.length > 254) {
      return res.status(400).json({ 
        error: 'Valid email address is required' 
      });
    }

    console.log('📧 Processing reset email request for:', email);
    console.log('🌍 CloudKit Environment:', CLOUDKIT_CONFIG.environment);
    console.log('📦 CloudKit Container:', CLOUDKIT_CONFIG.containerIdentifier);

    // Step 1: Find user by email in CloudKit
    const queryResult = await cloudKitService.queryRecords({
      recordType: 'User',
      filterBy: [{
        fieldName: 'email',
        comparator: 'EQUALS',
        fieldValue: { value: email }
      }],
      resultsLimit: 1
    });

    if (!queryResult.records || queryResult.records.length === 0) {
      // Don't reveal if email exists for security - always return success
      console.log('⚠️ Email not found, but returning success for security');
      return res.json({ 
        success: true, 
        message: 'If an account with that email exists, a reset link has been sent.' 
      });
    }

    const userRecord = queryResult.records[0];
    const username = userRecord.fields.username?.value || 'User';
    console.log('✅ Found user for reset:', username);

    // Step 2: Generate reset token and expiry
    const resetToken = crypto.randomUUID();
    const expiresAt = Date.now() + 60 * 60 * 1000; // 1 hour from now (timestamp)
    console.log('🔑 Generated reset token:', resetToken.substring(0, 8) + '...');

    // Step 3: Update user with reset token in CloudKit
    await cloudKitService.updateUserResetToken(userRecord, sha256(resetToken), expiresAt);
    console.log('✅ Reset token stored in CloudKit');
    
    // Step 4: Send email via Resend
    const resetLink = `https://tuneboxed.com/reset-password?token=${resetToken}`;
    
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `TuneBoxed <${process.env.EMAIL_FROM || 'noreply@tuneboxed.com'}>`,
        to: [email],
        subject: 'Reset your TuneBoxed password',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #667eea; font-size: 28px; margin: 0;">🎵 TuneBoxed</h1>
            </div>
            
            <h2 style="color: #333; font-size: 24px; margin-bottom: 20px;">Reset Your Password</h2>
            
            <p style="color: #666; font-size: 16px; line-height: 1.5; margin-bottom: 25px;">
              Hi ${escapeHtml(username)},<br><br>
              We received a request to reset your TuneBoxed password. Click the button below to create a new password:
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetLink}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 16px 32px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 16px; display: inline-block;">
                Reset Password
              </a>
            </div>
            
            <p style="color: #666; font-size: 14px; line-height: 1.5; margin-bottom: 20px;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${resetLink}" style="color: #667eea; word-break: break-all;">${resetLink}</a>
            </p>
            
            <div style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 30px;">
              <p style="color: #999; font-size: 12px; line-height: 1.4;">
                This link will expire in 1 hour for security reasons.<br>
                If you didn't request this password reset, you can safely ignore this email.<br>
                Your password will remain unchanged.
              </p>
            </div>
          </div>
        `
      })
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      console.error('❌ Resend API error:', errorData);
      throw new Error('Failed to send email via Resend');
    }

    const emailData = await emailResponse.json();
    console.log('✅ Email sent successfully via Resend:', emailData.id);

    // Step 5: Return success
    res.json({ 
      success: true, 
      message: 'Password reset email sent successfully!' 
    });

    console.log('🎉 Reset email process completed for:', email);

  } catch (error) {
    console.error('❌ Send reset email error:', error.message);
    
    res.status(500).json({ 
      error: 'Failed to send reset email. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 🎯 PASSWORD RESET ENDPOINT - Complete password reset with token
app.post('/api/reset-password', rateLimit('reset-password', 10, 15 * 60 * 1000), async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    // Validation
    if (typeof token !== 'string' || typeof newPassword !== 'string' || !token || !newPassword) {
      return res.status(400).json({ 
        error: 'Missing required fields: token and newPassword' 
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ 
        error: 'Password must be at least 8 characters long' 
      });
    }

    console.log('🔍 Processing password reset for token:', token.substring(0, 8) + '...');

    // Step 1: Find user by reset token in CloudKit
    // First try to find by the resetToken field (if it exists)
    let queryResult = await cloudKitService.queryRecords({
      recordType: 'User',
      filterBy: [{
        fieldName: 'resetToken',
        comparator: 'EQUALS',
        fieldValue: { value: sha256(token) }
      }],
      resultsLimit: 1
    });

    if (!queryResult.records || queryResult.records.length === 0) {
      console.log('❌ No user found for reset token');
      return res.status(400).json({ 
        error: 'Invalid or expired reset token. Please request a new password reset.' 
      });
    }

    const userRecord = queryResult.records[0];
    const username = userRecord.fields.username?.value || userRecord.fields.email?.value || 'Unknown';
    console.log('✅ Found user:', username);

    // Step 2: Check if token is expired (if expiry field exists)
    const tokenExpiry = userRecord.fields.resetTokenExpiry?.value || userRecord.fields.resetTokenExpiryDate?.value;
    if (tokenExpiry) {
      const expiryDate = new Date(tokenExpiry);
      const now = new Date();
      
      if (now > expiryDate) {
        console.log('❌ Token expired:', expiryDate, 'vs now:', now);
        return res.status(400).json({ 
          error: 'Reset token has expired. Please request a new password reset.' 
        });
      }
      console.log('✅ Token is valid, expires:', expiryDate);
    } else {
      return res.status(400).json({
        error: 'Invalid or expired reset token. Please request a new password reset.'
      });
    }

    // Step 3: Hash the new password using PBKDF2 (matches iOS exactly)
    const { hashB64, saltB64, algorithm, iterations, keyLength } = cloudKitService.hashPasswordScrypt(newPassword);
    console.log('🔐 Password hashed successfully with PBKDF2');

    // Step 4: Update user password in CloudKit with ALL iOS-expected fields
    const updateSuccess = await cloudKitService.updateUserPasswordWithExistingFields(
      userRecord, 
      hashB64, 
      saltB64,
      algorithm,
      iterations,
      keyLength
    );

    if (!updateSuccess) {
      throw new Error('Failed to update password in CloudKit');
    }

    console.log('✅ Password updated in CloudKit for user:', username);

    // Step 5: Return success response
    res.json({ 
      success: true, 
      message: 'Password reset successfully! You can now log in with your new password.',
      redirectUrl: 'tuneboxed://password-reset-success'
    });

    console.log('🎉 Password reset completed successfully for:', username);

  } catch (error) {
    console.error('❌ Password reset error:', error.message);
    
    // Don't expose internal errors to user
    res.status(500).json({ 
      error: 'Password reset failed. Please try again or request a new reset link.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 🎯 The new simplified /api/reset-password endpoint above replaces all previous complex endpoints

// 🎟️ INVITES - join.tuneboxed.com/<username>: the page and the link-preview card
require('./invite').mountInvites(app, {
  findUserByUsername, supabaseRequest, supabaseUrl: SUPABASE_URL, rateLimit, normalizeUsername
});

// Start server
const port = process.env.PORT || SERVER_CONFIG.port;
app.listen(port, () => {
  console.log(`🚀 TuneBoxed API Server running on port ${port}`);
  console.log(`🌍 Environment: ${SERVER_CONFIG.environment}`);
  console.log(`🔗 Health check: http://localhost:${port}/health`);
  console.log(`🧪 Test endpoint: http://localhost:${port}/api/cloudkit/test`);
  console.log(`🔑 All credentials: http://localhost:${port}/api/config/all-credentials`);
  console.log(`📧 Send reset email: http://localhost:${port}/api/send-reset-email`);
  console.log(`🔑 Password reset: http://localhost:${port}/api/reset-password`);
  console.log(`📡 Railway URL: ${process.env.RAILWAY_STATIC_URL || 'Not deployed yet'}`);
});

module.exports = app; 