import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { MongoClient, ObjectId } from 'mongodb';
import axios from 'axios';
import FormData from 'form-data';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { OAuth2Client } from 'google-auth-library';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';

dotenv.config();
const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const DATA_FILE = path.join(__dirname, 'database.json');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// --- HELPER UNTUK MENDAPATKAN IP ---
const getClientIp = (req: Request) => {
  const xForwardedFor = req.headers['x-forwarded-for'];
  // Jika xForwardedFor adalah array, ambil item pertama. Jika string, gunakan langsung.
  const remoteIp = Array.isArray(xForwardedFor) ? xForwardedFor[0] : xForwardedFor;
  
  if (remoteIp) {
    return remoteIp.split(',')[0].trim();
  }
  
  // Fallback ke socket address, hilangkan prefix IPv6 jika ada
  let ip = req.socket.remoteAddress || '127.0.0.1';
  if (ip.includes('::ffff:')) {
    ip = ip.split(':').pop() || ip;
  }
  return ip;
};

// --- EMAIL CONFIG ---
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const otps: { [key: string]: string } = {};

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '50mb' }));

// --- FALLBACK DATABASE (FILESYSTEM) ---
let localData: any = { users: [], bots: [], logs: [] };
if (fs.existsSync(DATA_FILE)) {
  localData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}

const saveLocal = () => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(localData, null, 2));
};

// --- MONGODB SYSTEM ---
const systemUri = process.env.INTERNAL_MONGO_URI || 'mongodb://localhost:27017';
const client = new MongoClient(systemUri);
let db: any = null;

async function initDB() {
  try {
    await client.connect();
    db = client.db('studio_auth');
    console.log('--- CLOUD SYSTEM DB ONLINE (studio_auth) ---');
  } catch (e) {
    console.error('!!! SYSTEM DB CONNECTION ERROR:', e);
    console.warn('!!! Switching to Filesystem Persistence (database.json) !!!');
  }
}
initDB();

// --- CATBOX UPLOAD ENGINE ---
app.post('/api/user/upload-catbox', upload.single('file'), async (req: any, res: Response) => {
  try {
    if (!req.file) return res.status(400).send('No file uploaded');
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', req.file.buffer, { filename: req.file.originalname });
    const response = await axios.post('https://catbox.moe/user/api.php', form, { headers: form.getHeaders() });
    res.json({ url: response.data });
  } catch (e: any) { res.status(500).json({ error: 'Catbox Uplink Failed' }); }
});

// --- AUTH & PROFILE ---
app.post('/api/auth/register-otp', async (req: Request, res: Response) => {
  const { email } = req.body;
  const userEmail = String(email).toLowerCase();
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otps[userEmail] = otp;
  console.log(`[OTP] Generated for ${userEmail}: ${otp}`);

  try {
    await transporter.sendMail({
      from: `"ATLAS STUDIO" <${process.env.EMAIL_USER}>`,
      to: userEmail,
      subject: 'ATLAS_VERIFICATION_CODE',
      text: `Your verification code is: ${otp}`
    });
    res.json({ success: true });
  } catch (e) {
    console.error('Email Error:', e);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  const { email, password, otp, name } = req.body;
  const userEmail = String(email).toLowerCase();
  const userIp = getClientIp(req);
  
  console.log(`[Register] Attempt from IP: ${userIp} for ${userEmail}`);

  if (otps[userEmail] !== String(otp)) return res.status(400).json({ error: 'Invalid OTP' });
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password too short' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser: any = {
    email: userEmail,
    password: hashedPassword,
    name: name || userEmail.split('@')[0],
    profilePic: '',
    lastIp: userIp,
    twoFactorEnabled: false,
    mongoUri: '',
    isBlacklisted: false,
    createdAt: new Date()
  };

  try {
    if (db) {
      const existing = await db.collection('users').findOne({ email: userEmail });
      if (existing) return res.status(400).json({ error: 'User exists' });
      await db.collection('users').insertOne(newUser);
      console.log(`[Register] Saved to Cloud MongoDB: ${userEmail}`);
    } else {
      if (localData.users.find((u: any) => u.email === userEmail)) return res.status(400).json({ error: 'User exists' });
      localData.users.push(newUser);
      saveLocal();
      console.log(`[Register] Saved to Local DB: ${userEmail}`);
    }

    delete otps[userEmail];
    const { password: _, ...userWithoutPass } = newUser;
    res.json(userWithoutPass);
  } catch (err) {
    console.error('[Register] Database Error:', err);
    res.status(500).json({ error: 'Internal Server Error during registration' });
  }
});

app.post('/api/auth/google', async (req: Request, res: Response) => {
  const { token } = req.body;
  const userIp = getClientIp(req);
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload) return res.status(400).json({ error: 'Invalid token' });

    const { email, name, picture } = payload;
    const userEmail = String(email).toLowerCase();

    let user: any;
    if (db) {
      user = await db.collection('users').findOne({ email: userEmail });
      if (!user) {
        user = { email: userEmail, name: name || userEmail.split('@')[0], profilePic: picture || '', lastIp: userIp, createdAt: new Date() };
        await db.collection('users').insertOne(user);
        console.log(`[Google Login] New user saved to Cloud: ${userEmail}`);
      } else {
        await db.collection('users').updateOne({ email: userEmail }, { $set: { lastIp: userIp, lastLogin: new Date() } });
      }
    } else {
      user = localData.users.find((u: any) => u.email === userEmail);
      if (!user) {
        user = { email: userEmail, name: name || userEmail.split('@')[0], profilePic: picture || '', lastIp: userIp, createdAt: new Date() };
        localData.users.push(user);
        saveLocal();
      } else {
        const idx = localData.users.findIndex((u: any) => u.email === userEmail);
        localData.users[idx] = { ...localData.users[idx], lastIp: userIp, lastLogin: new Date() };
        saveLocal();
      }
    }
    res.json(user);
  } catch (error) {
    res.status(401).json({ error: 'Google authentication failed' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const userEmail = String(email || '').toLowerCase();
  const userIp = getClientIp(req);
  
  console.log(`[Login] Attempt from IP: ${userIp} for ${userEmail}`);

  let user: any;
  if (db) {
    user = await db.collection('users').findOne({ email: userEmail });
  } else {
    user = localData.users.find((u: any) => u.email === userEmail);
  }

  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.isBlacklisted) return res.status(403).json({ error: 'ACCESS_DENIED: BLACKLISTED' });

  if (user.password && password) {
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Wrong password' });
  }

  // Update IP & Last Login
  if (db) {
    await db.collection('users').updateOne({ email: userEmail }, { $set: { lastIp: userIp, lastLogin: new Date() } });
  } else {
    const idx = localData.users.findIndex((u: any) => u.email === userEmail);
    localData.users[idx] = { ...localData.users[idx], lastIp: userIp, lastLogin: new Date() };
    saveLocal();
  }

  if (user.twoFactorEnabled) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otps[userEmail] = otp;
    try {
      await transporter.sendMail({
        from: `"ATLAS STUDIO" <${process.env.EMAIL_USER}>`,
        to: userEmail,
        subject: 'ATLAS_2FA_CODE',
        text: `Your 2FA login code is: ${otp}`
      });
      return res.json({ twoFactorRequired: true });
    } catch (e) {
      return res.status(500).json({ error: 'Failed to send 2FA email' });
    }
  }

  const { password: _, ...userWithoutPass } = user;
  res.json(userWithoutPass);
});

app.post('/api/auth/change-password', async (req: Request, res: Response) => {
  const { email, oldPassword, newPassword } = req.body;
  const userEmail = String(email).toLowerCase();
  let user: any;
  if (db) user = await db.collection('users').findOne({ email: userEmail });
  else user = localData.users.find((u: any) => u.email === userEmail);
  if (!user || !user.password) return res.status(404).json({ error: 'Manual account not found' });
  const match = await bcrypt.compare(oldPassword, user.password);
  if (!match) return res.status(401).json({ error: 'Incorrect old password' });
  const hashed = await bcrypt.hash(newPassword, 10);
  if (db) await db.collection('users').updateOne({ email: userEmail }, { $set: { password: hashed } });
  else { const idx = localData.users.findIndex((u: any) => u.email === userEmail); localData.users[idx].password = hashed; saveLocal(); }
  res.json({ success: true });
});

app.post('/api/auth/toggle-2fa', async (req: Request, res: Response) => {
  const { email, enabled } = req.body;
  const userEmail = String(email).toLowerCase();
  if (db) await db.collection('users').updateOne({ email: userEmail }, { $set: { twoFactorEnabled: enabled } });
  else { const idx = localData.users.findIndex((u: any) => u.email === userEmail); if (idx !== -1) { localData.users[idx].twoFactorEnabled = enabled; saveLocal(); } }
  res.json({ success: true });
});

app.post('/api/auth/verify-2fa', async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const userEmail = String(email).toLowerCase();
  if (otps[userEmail] !== String(otp)) return res.status(400).json({ error: 'Invalid 2FA Code' });
  delete otps[userEmail];
  let user: any;
  if (db) user = await db.collection('users').findOne({ email: userEmail });
  else user = localData.users.find((u: any) => u.email === userEmail);
  const { password: _, ...userWithoutPass } = user;
  res.json(userWithoutPass);
});

app.post('/api/user/update-profile', async (req: Request, res: Response) => {
  const { email, name, profilePic } = req.body;
  const userEmail = String(email).toLowerCase();
  if (db) await db.collection('users').updateOne({ email: userEmail }, { $set: { name, profilePic, updatedAt: new Date() } }, { upsert: true });
  else { let idx = localData.users.findIndex((u: any) => u.email === userEmail); if (idx !== -1) localData.users[idx] = { ...localData.users[idx], name, profilePic, updatedAt: new Date() }; else localData.users.push({ email: userEmail, name, profilePic, updatedAt: new Date() }); saveLocal(); }
  res.json({ success: true });
});

// --- CLUSTER PROXY ---
let remoteClient: MongoClient | null = null;
app.post('/api/cluster/login', async (req: Request, res: Response) => {
  try {
    const { uri, email } = req.body;
    if (remoteClient) await remoteClient.close();
    remoteClient = new MongoClient(uri);
    await remoteClient.connect();
    const userEmail = String(email).toLowerCase();
    if (db) await db.collection('users').updateOne({ email: userEmail }, { $set: { mongoUri: uri } });
    else { const idx = localData.users.findIndex((u: any) => u.email === userEmail); if (idx !== -1) { localData.users[idx].mongoUri = uri; saveLocal(); } }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'Connection Failed' }); }
});

app.get('/api/cluster/databases', async (req: Request, res: Response) => {
  if (!remoteClient) return res.status(401).send('Not Connected');
  const dbs = await remoteClient.db().admin().listDatabases();
  res.json(dbs.databases);
});

app.get('/api/cluster/:db/collections', async (req: Request, res: Response) => {
  const dbName = String(req.params.db);
  if (!remoteClient) return res.status(401).send('No Client');
  const cols = await remoteClient.db(dbName).listCollections().toArray();
  res.json(cols);
});

app.get('/api/cluster/:db/:coll', async (req: Request, res: Response) => {
  const dbName = String(req.params.db);
  const collName = String(req.params.coll);
  if (dbName === 'studio_auth' || dbName === 'studio_data') {
    if (db) return res.json({ documents: await client.db(dbName).collection(collName).find().limit(100).toArray() });
    else return res.json({ documents: localData[collName] || [] });
  }
  if (!remoteClient) return res.status(401).json({ error: 'No Client' });
  const docs = await remoteClient.db(dbName).collection(collName).find().limit(100).toArray();
  res.json({ documents: docs });
});

app.post('/api/cluster/:db/:coll', async (req: Request, res: Response) => {
  const dbName = String(req.params.db);
  const collName = String(req.params.coll);
  let data = req.body;

  // Auto-generate botKey if creating a bot in studio_auth
  if (dbName === 'studio_auth' && collName === 'bots' && !data.botKey) {
    const crypto = require('crypto');
    data.botKey = crypto.randomBytes(24).toString('hex');
  }

  const result: any = (dbName === 'studio_auth' || dbName === 'studio_data') 
    ? await client.db(dbName).collection(collName).insertOne(data) 
    : await remoteClient!.db(dbName).collection(collName).insertOne(data);
  
  res.json({ ...result, botKey: data.botKey });
});

app.put('/api/cluster/:db/:coll/:id', async (req: Request, res: Response) => {
  const dbName = String(req.params.db);
  const collName = String(req.params.coll);
  const id = String(req.params.id);
  const { _id, ...data } = req.body;
  const filter = { _id: new ObjectId(id) };
  const result = (dbName === 'studio_auth' || dbName === 'studio_data') ? await client.db(dbName).collection(collName).updateOne(filter, { $set: data }) : await remoteClient!.db(dbName).collection(collName).updateOne(filter, { $set: data });
  res.json(result);
});

app.delete('/api/cluster/:db/:coll/:id', async (req: Request, res: Response) => {
  const dbName = String(req.params.db);
  const collName = String(req.params.coll);
  const id = String(req.params.id);
  const filter = { _id: new ObjectId(id) };
  const result = (dbName === 'studio_auth' || dbName === 'studio_data') ? await client.db(dbName).collection(collName).deleteOne(filter) : await remoteClient!.db(dbName).collection(collName).deleteOne(filter);
  res.json(result);
});

// --- ADMIN PANEL ---
app.get('/api/admin/users', async (req: Request, res: Response) => {
  if (db) res.json(await db.collection('users').find().toArray());
  else res.json(localData.users);
});

app.get('/api/admin/logs', async (req: Request, res: Response) => {
  if (db) res.json(await db.collection('logs').find().limit(100).sort({ timestamp: -1 }).toArray());
  else res.json(localData.logs);
});

app.post('/api/admin/toggle-blacklist', async (req: Request, res: Response) => {
  const { email, status } = req.body;
  const userEmail = String(email).toLowerCase();
  if (db) await db.collection('users').updateOne({ email: userEmail }, { $set: { isBlacklisted: status } });
  else { const idx = localData.users.findIndex((u: any) => u.email === userEmail); if (idx !== -1) { localData.users[idx].isBlacklisted = status; saveLocal(); } }
  res.json({ success: true });
});

app.delete('/api/admin/users/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (db) await db.collection('users').deleteOne({ _id: new ObjectId(id) });
  else { localData.users = localData.users.filter((u: any) => u._id !== id); saveLocal(); }
  res.json({ success: true });
});

// --- BOT UPLINK ENGINE (C2 CENTER) ---
app.get('/api/uplink/:key', async (req: Request, res: Response) => {
  const { key } = req.params;
  if (db) {
    const bot = await db.collection('bots').findOne({ botKey: key });
    if (!bot) return res.status(404).json({ error: 'Invalid Uplink Key' });
    
    // Log check-in
    await db.collection('logs').insertOne({ 
      timestamp: new Date(), 
      message: `Bot Uplink established: ${bot.name}`, 
      bot_id: bot._id 
    });
    
    res.json(bot);
  } else {
    const bot = localData.bots.find((b: any) => b.botKey === key);
    if (!bot) return res.status(404).json({ error: 'Invalid Uplink Key' });
    res.json(bot);
  }
});

app.post('/api/uplink/ping', async (req: Request, res: Response) => {
  const { key, logs, metrics, session_id } = req.body;
  const userIp = getClientIp(req);
  
  if (db) {
    const bot = await db.collection('bots').findOne({ botKey: key });
    if (!bot) return res.status(401).json({ error: 'Unauthorized' });

    // Update metrics & status
    await db.collection('bots').updateOne({ _id: bot._id }, { $set: { 
      status: 'active', 
      metrics: metrics || bot.metrics, 
      lastPing: new Date() 
    }});

    // Save Logs
    if (logs && Array.isArray(logs)) {
      const formattedLogs = logs.map(l => ({ ...l, bot_id: bot._id, timestamp: new Date() }));
      await db.collection('commands').insertMany(formattedLogs);
    }

    // Upsert Session
    if (session_id) {
      await db.collection('sessions').updateOne(
        { session_id, bot_id: bot._id },
        { $set: { ip: userIp, lastActive: new Date() } },
        { upsert: true }
      );
    }
    
    res.json({ success: true });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Workstation Alpha Online on Port ${PORT}`));
