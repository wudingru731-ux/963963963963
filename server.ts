import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

// Enable JSON body parsing with large limit for transactions
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// CORS middleware so any client or preview URL can sync reliably
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Storage directory for persistent server-side rooms
const DATA_DIR = path.join(process.cwd(), 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'shared_rooms.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Load in-memory room store from file
let roomsStore: Record<string, any> = {};
try {
  if (fs.existsSync(ROOMS_FILE)) {
    const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
    roomsStore = JSON.parse(raw);
  }
} catch (err) {
  console.error('Failed to load shared_rooms.json:', err);
  roomsStore = {};
}

function saveRoomsToFile() {
  try {
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(roomsStore, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist shared_rooms.json:', err);
  }
}

// Active SSE Connections: roomId -> Set<res>
const sseClients: Map<string, Set<express.Response>> = new Map();

function broadcastToRoom(roomId: string, eventType: string, payload: any) {
  const clients = sseClients.get(roomId);
  if (!clients || clients.size === 0) return;

  const dataStr = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    try {
      client.write(dataStr);
    } catch {
      clients.delete(client);
    }
  }
}

// API Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// GET Room Data
app.get('/api/room/:roomId', (req, res) => {
  const roomId = req.params.roomId.trim() || 'main';
  const data = roomsStore[roomId] || null;
  res.json({
    success: true,
    roomId,
    exists: !!data,
    data: data || null,
  });
});

// POST Save/Update Room Data
app.post('/api/room/:roomId', (req, res) => {
  const roomId = req.params.roomId.trim() || 'main';
  const payload = req.body;

  const previousData = roomsStore[roomId] || {};
  const updatedData = {
    ...previousData,
    ...payload,
    roomId,
    roomName: payload.roomName || previousData.roomName || `共編帳本 (${roomId})`,
    updatedAt: new Date().toISOString(),
    lastUpdatedTimestamp: Date.now(),
  };

  roomsStore[roomId] = updatedData;
  saveRoomsToFile();

  // Broadcast to all devices in the room immediately via Server-Sent Events
  broadcastToRoom(roomId, 'sync', updatedData);

  res.json({
    success: true,
    roomId,
    updatedAt: updatedData.updatedAt,
    count: updatedData.transactions?.length || 0,
  });
});

// POST Send Ping to Room
app.post('/api/room/:roomId/ping', (req, res) => {
  const roomId = req.params.roomId.trim() || 'main';
  const { senderName } = req.body;

  const pingPayload = {
    lastPing: Date.now(),
    lastPingFrom: senderName || '未知設備',
    time: new Date().toLocaleTimeString('zh-TW'),
  };

  if (roomsStore[roomId]) {
    roomsStore[roomId].lastPing = pingPayload.lastPing;
    roomsStore[roomId].lastPingFrom = pingPayload.lastPingFrom;
    saveRoomsToFile();
  }

  broadcastToRoom(roomId, 'ping', pingPayload);

  res.json({ success: true, ping: pingPayload });
});

// GET Server-Sent Events (SSE) stream for real-time live synchronization
app.get('/api/room/:roomId/events', (req, res) => {
  const roomId = req.params.roomId.trim() || 'main';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering for Nginx/Cloud Run
  res.flushHeaders();

  if (!sseClients.has(roomId)) {
    sseClients.set(roomId, new Set());
  }
  const clients = sseClients.get(roomId)!;
  clients.add(res);

  // Send initial connected event + latest data immediately
  const initialData = roomsStore[roomId] || null;
  res.write(`event: init\ndata: ${JSON.stringify({ roomId, connected: true, data: initialData })}\n\n`);

  // Keep-alive heartbeat every 15 seconds
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
      clients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Jizhang Full-Stack Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
