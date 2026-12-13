import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mahalle_db.json');
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  username: string;
  passwordHash: string;
  salt: string;
  createdAt: number;
  friends: string[];
  friendRequests: string[];
  saveData: Record<string, unknown> | null;
  statsSummary: {
    level: number;
    money: number;
    respect: number;
    racesWon: number;
  };
}

interface DatabaseSchema {
  users: Record<string, StoredUser>;
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseSchema = { users: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed.users) parsed.users = {};
    return parsed;
  } catch {
    return { users: {} };
  }
}

let db: DatabaseSchema = ensureDb();

function persistDb() {
  try {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('Veritabanı yazma hatası:', err);
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function signToken(payload: { userId: string; username: string; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string | undefined): { userId: string; username: string } | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Date.now()) return null;
    return { userId: parsed.userId, username: parsed.username };
  } catch {
    return null;
  }
}

// Authoritative Live Multiplayer World State
interface OnlinePlayerState {
  id: string;
  username: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  vx: number;
  vz: number;
  animState: string;
  vehicleType: string | null;
  vehicleColor: string;
  outfitColor: string;
  skinColor: string;
  hairColor: string;
  wantedLevel: number;
  health: number;
  partyId: string | null;
  district: string;
  lastUpdate: number;
}

interface PartyRoom {
  id: string;
  name: string;
  leaderId: string;
  members: string[];
  activeMissionId: string | null;
}

interface RaceLobby {
  id: string;
  hostId: string;
  title: string;
  vehicleClass: string;
  entryFee: number;
  status: 'waiting' | 'racing' | 'finished';
  participants: Array<{ id: string; username: string; checkpoint: number; finishedAt: number | null }>;
  checkpoints: Array<{ x: number; z: number }>;
  createdAt: number;
}

const onlinePlayers = new Map<string, OnlinePlayerState>();
const clientSockets = new Map<string, WebSocket>();
const parties = new Map<string, PartyRoom>();
const races = new Map<string, RaceLobby>();
const globalChatHistory: Array<{ id: string; sender: string; text: string; channel: string; ts: number }> = [];

function broadcast(payload: unknown, excludeId?: string) {
  const raw = JSON.stringify(payload);
  for (const [uid, sock] of clientSockets.entries()) {
    if (uid !== excludeId && sock.readyState === WebSocket.OPEN) {
      sock.send(raw);
    }
  }
}

function sendTo(userId: string, payload: unknown) {
  const sock = clientSockets.get(userId);
  if (sock && sock.readyState === WebSocket.OPEN) {
    sock.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Auth: Register
  app.post('/api/auth/register', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Kullanıcı adı ve şifre gereklidir.' });
    }
    const cleanName = username.trim();
    if (cleanName.length < 3 || cleanName.length > 20 || !/^[a-zA-Z0-9_çğıöşüÇĞİÖŞÜ-]+$/.test(cleanName)) {
      return res.status(400).json({ error: 'Kullanıcı adı 3-20 karakter olmalı (harf, rakam, _).' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Şifre en az 4 karakter olmalıdır.' });
    }
    const lowerKey = cleanName.toLowerCase();
    if (db.users[lowerKey]) {
      return res.status(409).json({ error: 'Bu kullanıcı adı zaten alınmış.' });
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const id = 'usr_' + crypto.randomUUID().slice(0, 8);
    db.users[lowerKey] = {
      id,
      username: cleanName,
      passwordHash: hashPassword(password, salt),
      salt,
      createdAt: Date.now(),
      friends: [],
      friendRequests: [],
      saveData: null,
      statsSummary: { level: 1, money: 15000, respect: 0, racesWon: 0 },
    };
    persistDb();
    const token = signToken({ userId: id, username: cleanName, exp: Date.now() + 7 * 86400 * 1000 });
    return res.json({ token, user: { id, username: cleanName, friends: [], friendRequests: [] } });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Kullanıcı adı ve şifre gereklidir.' });
    }
    const lowerKey = username.trim().toLowerCase();
    const user = db.users[lowerKey];
    if (!user) {
      return res.status(401).json({ error: 'Kullanıcı bulunamadı.' });
    }
    const attemptHash = hashPassword(password, user.salt);
    const bufA = Buffer.from(attemptHash, 'hex');
    const bufB = Buffer.from(user.passwordHash, 'hex');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return res.status(401).json({ error: 'Şifre hatalı.' });
    }
    const token = signToken({ userId: user.id, username: user.username, exp: Date.now() + 7 * 86400 * 1000 });
    return res.json({
      token,
      user: { id: user.id, username: user.username, friends: user.friends, friendRequests: user.friendRequests },
      saveData: user.saveData,
    });
  });

  // Save Game State (Validated)
  app.post('/api/save/store', (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const claims = verifyToken(token);
    if (!claims) {
      return res.status(401).json({ error: 'Oturum geçersiz.' });
    }
    const user = Object.values(db.users).find((u) => u.id === claims.userId);
    if (!user) return res.status(404).json({ error: 'Kullanıcı yok.' });

    const { saveData } = req.body || {};
    if (!saveData || typeof saveData !== 'object') {
      return res.status(400).json({ error: 'Geçersiz kayıt verisi.' });
    }
    // Server-side validation & clamping
    const cash = typeof saveData.cash === 'number' ? Math.max(0, Math.min(999_999_999, Math.round(saveData.cash))) : 0;
    const bank = typeof saveData.bank === 'number' ? Math.max(0, Math.min(999_999_999, Math.round(saveData.bank))) : 0;
    const level = typeof saveData.level === 'number' ? Math.max(1, Math.min(200, Math.round(saveData.level))) : 1;
    const respect = typeof saveData.respect === 'number' ? Math.max(0, Math.round(saveData.respect)) : 0;
    const racesWon = typeof saveData.stats?.racesWon === 'number' ? Math.max(0, Math.round(saveData.stats.racesWon)) : 0;

    saveData.cash = cash;
    saveData.bank = bank;
    saveData.level = level;
    saveData.savedAt = Date.now();
    user.saveData = saveData;
    user.statsSummary = { level, money: cash + bank, respect, racesWon };
    persistDb();
    return res.json({ ok: true, savedAt: saveData.savedAt });
  });

  // Load Game State
  app.get('/api/save/load', (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const claims = verifyToken(token);
    if (!claims) return res.status(401).json({ error: 'Oturum geçersiz.' });
    const user = Object.values(db.users).find((u) => u.id === claims.userId);
    if (!user) return res.status(404).json({ error: 'Kullanıcı yok.' });
    return res.json({
      saveData: user.saveData,
      friends: user.friends,
      friendRequests: user.friendRequests,
    });
  });

  // Leaderboard & Online summary
  app.get('/api/leaderboard', (_req, res) => {
    const list = Object.values(db.users)
      .map((u) => ({
        id: u.id,
        username: u.username,
        ...u.statsSummary,
        online: onlinePlayers.has(u.id),
      }))
      .sort((a, b) => b.money - a.money)
      .slice(0, 20);
    return res.json({ leaderboard: list, onlineCount: onlinePlayers.size });
  });

  // Friends management
  app.post('/api/social/friend', (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const claims = verifyToken(token);
    if (!claims) return res.status(401).json({ error: 'Oturum geçersiz.' });

    const { targetUsername, action } = req.body || {};
    const me = Object.values(db.users).find((u) => u.id === claims.userId);
    const target = typeof targetUsername === 'string' ? db.users[targetUsername.trim().toLowerCase()] : undefined;
    if (!me || !target) return res.status(404).json({ error: 'Oyuncu bulunamadı.' });
    if (me.id === target.id) return res.status(400).json({ error: 'Kendinizi ekleyemezsiniz.' });

    if (action === 'request') {
      if (!target.friends.includes(me.username) && !target.friendRequests.includes(me.username)) {
        target.friendRequests.push(me.username);
        persistDb();
        sendTo(target.id, { type: 'social:friend_request', from: me.username });
      }
    } else if (action === 'accept') {
      me.friendRequests = me.friendRequests.filter((f) => f !== target.username);
      if (!me.friends.includes(target.username)) me.friends.push(target.username);
      if (!target.friends.includes(me.username)) target.friends.push(me.username);
      persistDb();
      sendTo(target.id, { type: 'social:friend_accepted', username: me.username });
    } else if (action === 'remove') {
      me.friends = me.friends.filter((f) => f !== target.username);
      target.friends = target.friends.filter((f) => f !== me.username);
      persistDb();
    }
    return res.json({ friends: me.friends, friendRequests: me.friendRequests });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let playerId = 'guest_' + crypto.randomUUID().slice(0, 6);
    let username = 'Misafir_' + playerId.slice(-4);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'auth:hello') {
          const claims = verifyToken(msg.token);
          if (claims) {
            playerId = claims.userId;
            username = claims.username;
          } else if (typeof msg.username === 'string' && msg.username.trim().length >= 2) {
            username = msg.username.trim().slice(0, 20);
          }
          clientSockets.set(playerId, ws);

          const initialState: OnlinePlayerState = {
            id: playerId,
            username,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            z: Number(msg.z) || 0,
            rotY: Number(msg.rotY) || 0,
            vx: 0,
            vz: 0,
            animState: 'idle',
            vehicleType: msg.vehicleType || null,
            vehicleColor: msg.vehicleColor || '#d97706',
            outfitColor: msg.outfitColor || '#1e293b',
            skinColor: msg.skinColor || '#e0ac69',
            hairColor: msg.hairColor || '#1c1917',
            wantedLevel: 0,
            health: 100,
            partyId: null,
            district: 'Türk Mahallesi',
            lastUpdate: Date.now(),
          };
          onlinePlayers.set(playerId, initialState);

          ws.send(
            JSON.stringify({
              type: 'world:init',
              selfId: playerId,
              selfUsername: username,
              players: Array.from(onlinePlayers.values()),
              parties: Array.from(parties.values()),
              races: Array.from(races.values()),
              chat: globalChatHistory.slice(-30),
            }),
          );
          broadcast({ type: 'player:joined', player: initialState }, playerId);
          return;
        }

        const self = onlinePlayers.get(playerId);
        if (!self) return;

        if (msg.type === 'player:move') {
          // Server-side coordinate bounds validation (-650..650)
          const nx = Math.max(-650, Math.min(650, Number(msg.x) || 0));
          const ny = Math.max(-20, Math.min(250, Number(msg.y) || 0));
          const nz = Math.max(-650, Math.min(650, Number(msg.z) || 0));
          self.x = nx;
          self.y = ny;
          self.z = nz;
          self.rotY = Number(msg.rotY) || 0;
          self.vx = Number(msg.vx) || 0;
          self.vz = Number(msg.vz) || 0;
          self.animState = typeof msg.animState === 'string' ? msg.animState : 'idle';
          self.vehicleType = msg.vehicleType || null;
          self.vehicleColor = msg.vehicleColor || self.vehicleColor;
          self.outfitColor = msg.outfitColor || self.outfitColor;
          self.wantedLevel = Math.max(0, Math.min(5, Number(msg.wantedLevel) || 0));
          self.health = Math.max(0, Math.min(100, Number(msg.health) || 100));
          self.district = typeof msg.district === 'string' ? msg.district : self.district;
          self.lastUpdate = Date.now();

          broadcast({ type: 'player:moved', player: self }, playerId);
        } else if (msg.type === 'chat:send') {
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 180) : '';
          if (!text) return;
          const entry = {
            id: crypto.randomUUID().slice(0, 8),
            sender: self.username,
            text,
            channel: msg.channel === 'party' && self.partyId ? self.partyId : 'global',
            ts: Date.now(),
          };
          globalChatHistory.push(entry);
          if (globalChatHistory.length > 80) globalChatHistory.shift();

          if (entry.channel === 'global') {
            broadcast({ type: 'chat:message', message: entry });
          } else {
            const p = parties.get(entry.channel);
            if (p) {
              p.members.forEach((m) => sendTo(m, { type: 'chat:message', message: entry }));
            }
          }
        } else if (msg.type === 'party:create') {
          const pid = 'grp_' + crypto.randomUUID().slice(0, 6);
          const party: PartyRoom = {
            id: pid,
            name: typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim().slice(0, 24) : `${self.username} Takımı`,
            leaderId: playerId,
            members: [playerId],
            activeMissionId: null,
          };
          parties.set(pid, party);
          self.partyId = pid;
          broadcast({ type: 'parties:update', parties: Array.from(parties.values()) });
        } else if (msg.type === 'party:join') {
          const party = parties.get(msg.partyId);
          if (party && !party.members.includes(playerId)) {
            party.members.push(playerId);
            self.partyId = party.id;
            broadcast({ type: 'parties:update', parties: Array.from(parties.values()) });
          }
        } else if (msg.type === 'party:leave') {
          if (self.partyId) {
            const party = parties.get(self.partyId);
            if (party) {
              party.members = party.members.filter((m) => m !== playerId);
              if (party.members.length === 0) parties.delete(party.id);
              else if (party.leaderId === playerId) party.leaderId = party.members[0];
            }
            self.partyId = null;
            broadcast({ type: 'parties:update', parties: Array.from(parties.values()) });
          }
        } else if (msg.type === 'party:start_mission') {
          if (self.partyId) {
            const party = parties.get(self.partyId);
            if (party && party.leaderId === playerId) {
              party.activeMissionId = msg.missionId;
              party.members.forEach((m) => sendTo(m, { type: 'party:mission_started', missionId: msg.missionId }));
            }
          }
        } else if (msg.type === 'race:create') {
          const rid = 'race_' + crypto.randomUUID().slice(0, 6);
          const race: RaceLobby = {
            id: rid,
            hostId: playerId,
            title: typeof msg.title === 'string' ? msg.title.slice(0, 30) : 'Boğaz Gece Yarışı',
            vehicleClass: msg.vehicleClass || 'Spor',
            entryFee: Math.max(0, Math.min(50000, Number(msg.entryFee) || 1000)),
            status: 'waiting',
            participants: [{ id: playerId, username: self.username, checkpoint: 0, finishedAt: null }],
            checkpoints: [
              { x: 50, z: -50 },
              { x: 170, z: -50 },
              { x: 170, z: 150 },
              { x: 50, z: 150 },
              { x: 50, z: 0 },
            ],
            createdAt: Date.now(),
          };
          races.set(rid, race);
          broadcast({ type: 'races:update', races: Array.from(races.values()) });
        } else if (msg.type === 'race:join') {
          const race = races.get(msg.raceId);
          if (race && race.status === 'waiting' && !race.participants.some((p) => p.id === playerId)) {
            race.participants.push({ id: playerId, username: self.username, checkpoint: 0, finishedAt: null });
            broadcast({ type: 'races:update', races: Array.from(races.values()) });
          }
        } else if (msg.type === 'race:start') {
          const race = races.get(msg.raceId);
          if (race && race.hostId === playerId && race.status === 'waiting') {
            race.status = 'racing';
            broadcast({ type: 'races:update', races: Array.from(races.values()) });
            race.participants.forEach((p) => sendTo(p.id, { type: 'race:go', race }));
          }
        } else if (msg.type === 'race:progress') {
          const race = races.get(msg.raceId);
          if (race && race.status === 'racing') {
            const part = race.participants.find((p) => p.id === playerId);
            if (part) {
              part.checkpoint = Number(msg.checkpoint) || part.checkpoint;
              if (part.checkpoint >= race.checkpoints.length && !part.finishedAt) {
                part.finishedAt = Date.now();
                const allDone = race.participants.every((p) => p.finishedAt !== null);
                if (allDone) race.status = 'finished';
                const prize = race.entryFee * Math.max(2, race.participants.length);
                sendTo(playerId, { type: 'race:reward', amount: prize, rank: race.participants.filter((p) => p.finishedAt !== null).length });
              }
              broadcast({ type: 'races:update', races: Array.from(races.values()) });
            }
          }
        } else if (msg.type === 'transfer:money') {
          const amount = Math.max(1, Math.min(1000000, Math.round(Number(msg.amount) || 0)));
          const target = Array.from(onlinePlayers.values()).find((p) => p.username.toLowerCase() === String(msg.toUsername || '').toLowerCase());
          if (target && amount > 0) {
            sendTo(target.id, { type: 'transfer:received', from: self.username, amount });
          }
        } else if (msg.type === 'world:event') {
          broadcast({ type: 'world:event', from: self.username, eventName: msg.eventName, x: self.x, z: self.z }, playerId);
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      const leaving = onlinePlayers.get(playerId);
      if (leaving?.partyId) {
        const party = parties.get(leaving.partyId);
        if (party) {
          party.members = party.members.filter((m) => m !== playerId);
          if (party.members.length === 0) parties.delete(party.id);
        }
      }
      onlinePlayers.delete(playerId);
      clientSockets.delete(playerId);
      broadcast({ type: 'player:left', id: playerId });
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MAHALLE LIFE sunucusu http://0.0.0.0:${PORT} üzerinde aktif.`);
  });
}

startServer();
