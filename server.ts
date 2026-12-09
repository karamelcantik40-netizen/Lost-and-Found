import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { findPotentialMatches } from './src/shared/matching.ts';
import type {
  AbuseReport,
  AbuseStatus,
  AbuseTargetType,
  AppNotification,
  ChatMessage,
  ItemReport,
  MessageKind,
  PublicUser,
  ReportStatus,
  ReportSummaryCounts,
  ReportType,
  SchoolAffiliation,
  UserRole,
  VerificationStatus,
} from './src/shared/types.ts';

interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
}

interface StoredSession {
  token: string;
  userId: string;
  createdAt: string;
}

interface StoredConversation {
  id: string;
  reportId: string;
  reportTitle: string;
  reportType: ReportType;
  reportAuthorId: string;
  reportAuthorName: string;
  initiatorId: string;
  initiatorName: string;
  verificationStatus: VerificationStatus;
  lastMessageText: string;
  lastMessageAt: string;
  createdAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  reports: ItemReport[];
  conversations: StoredConversation[];
  messages: ChatMessage[];
  notifications: AppNotification[];
  abuseReports: AbuseReport[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_ADMIN_EMAILS = (
  process.env.OSIS_ADMIN_EMAILS ||
  'osis@sman1tasikmalaya.sch.id,karamelcantik40@gmail.com'
)
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const OSIS_ADMIN_KEY = (process.env.OSIS_ADMIN_KEY || '').trim();

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const empty: DatabaseSchema = {
      users: [],
      sessions: [],
      reports: [],
      conversations: [],
      messages: [],
      notifications: [],
      abuseReports: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      abuseReports: Array.isArray(parsed.abuseReports) ? parsed.abuseReports : [],
    };
  } catch {
    const fallback: DatabaseSchema = {
      users: [],
      sessions: [],
      reports: [],
      conversations: [],
      messages: [],
      notifications: [],
      abuseReports: [],
    };
    return fallback;
  }
}

let db: DatabaseSchema = ensureDb();

function saveDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    schoolAffiliation: u.schoolAffiliation,
    classOrUnit: u.classOrUnit,
    whatsappNumber: u.whatsappNumber,
    allowWhatsApp: u.allowWhatsApp,
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

function normalizeWhatsAppUrl(rawNumber: string, itemName: string): string | null {
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits || digits.length < 9) return null;
  let formatted = digits;
  if (formatted.startsWith('0')) {
    formatted = `62${formatted.slice(1)}`;
  } else if (!formatted.startsWith('62')) {
    formatted = `62${formatted}`;
  }
  const text = encodeURIComponent(
    `Halo, saya menghubungi dari aplikasi Lost & Found SMAN 1 Tasikmalaya terkait barang "${itemName}".`
  );
  return `https://wa.me/${formatted}?text=${text}`;
}

function hydrateReport(r: ItemReport): ItemReport {
  const author = db.users.find((u) => u.id === r.authorId);
  const allowWA = Boolean(r.allowWhatsApp && author?.allowWhatsApp && author?.whatsappNumber);
  const waUrl = allowWA && author ? normalizeWhatsAppUrl(author.whatsappNumber, r.itemName) : null;
  return {
    ...r,
    authorName: author?.fullName || r.authorName,
    authorAffiliation: author?.schoolAffiliation || r.authorAffiliation,
    authorClassOrUnit: author?.classOrUnit || r.authorClassOrUnit,
    allowWhatsApp: allowWA,
    whatsappUrl: waUrl,
  };
}

function computeSummary(): ReportSummaryCounts {
  let totalLost = 0;
  let totalFound = 0;
  let activeLost = 0;
  let activeFound = 0;
  let returnedTotal = 0;

  for (const r of db.reports) {
    if (r.type === 'lost') {
      totalLost += 1;
      if (r.status !== 'Sudah Dikembalikan') activeLost += 1;
    } else {
      totalFound += 1;
      if (r.status !== 'Sudah Dikembalikan') activeFound += 1;
    }
    if (r.status === 'Sudah Dikembalikan') {
      returnedTotal += 1;
    }
  }

  return { totalLost, totalFound, activeLost, activeFound, returnedTotal };
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidPhotoDataUrl(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const trimmed = val.trim();
  if (!trimmed.startsWith('data:image/')) return null;
  if (trimmed.length > 900_000) return null;
  return trimmed;
}

const VALID_AFFILIATIONS = new Set<SchoolAffiliation>(['Siswa', 'Guru', 'Staf TU', 'OSIS']);
const VALID_STATUSES = new Set<ReportStatus>([
  'Belum Ditemukan',
  'Sudah Ditemukan',
  'Sudah Dikembalikan',
]);

// Server-Sent Events clients for real-time updates
interface SseClient {
  userId: string;
  res: Response;
}
const sseClients: SseClient[] = [];

function broadcastToUser(userId: string, eventName: string, payload: unknown): void {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    if (client.userId === userId) {
      client.res.write(data);
    }
  }
}

function broadcastAll(eventName: string, payload: unknown): void {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    client.res.write(data);
  }
}

function createNotification(params: {
  userId: string;
  type: AppNotification['type'];
  title: string;
  body: string;
  reportId?: string | null;
  conversationId?: string | null;
}): AppNotification {
  const notif: AppNotification = {
    id: `notif_${crypto.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    title: params.title,
    body: params.body,
    reportId: params.reportId ?? null,
    conversationId: params.conversationId ?? null,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  // Keep latest 120 notifications per user to keep DB compact
  const userNotifs = db.notifications.filter((n) => n.userId === params.userId);
  if (userNotifs.length > 120) {
    const removeIds = new Set(userNotifs.slice(120).map((n) => n.id));
    db.notifications = db.notifications.filter((n) => !removeIds.has(n.id));
  }
  broadcastToUser(params.userId, 'notification', notif);
  return notif;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
}

function extractToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  return '';
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi login diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    res.status(401).json({ error: 'Sesi berakhir atau tidak valid. Silakan login kembali.' });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Akun pengguna tidak ditemukan.' });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({
      error: 'Akun Anda dinonaktifkan oleh Admin OSIS karena pelanggaran ketentuan sekolah.',
    });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Halaman ini khusus Admin OSIS.' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // SSE Real-time Event Stream
  app.get('/api/events', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.id;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client: SseClient = { userId, res };
    sseClients.push(client);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const idx = sseClients.indexOf(client);
      if (idx !== -1) sseClients.splice(idx, 1);
    });
  });

  // Register (NEVER accepts role from request body; no email verification required)
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const fullName = sanitizeString(req.body?.fullName, 80);
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const schoolAffiliationRaw = sanitizeString(req.body?.schoolAffiliation, 20) as SchoolAffiliation;
    const schoolAffiliation: SchoolAffiliation = VALID_AFFILIATIONS.has(schoolAffiliationRaw)
      ? schoolAffiliationRaw
      : 'Siswa';
    const classOrUnit = sanitizeString(req.body?.classOrUnit, 40);
    const whatsappNumber = sanitizeString(req.body?.whatsappNumber, 24);
    const allowWhatsApp = Boolean(req.body?.allowWhatsApp && whatsappNumber);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Masukkan alamat email pribadi yang valid.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const exists = db.users.some((u) => u.email.toLowerCase() === email);
    if (exists) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan langsung masuk.' });
      return;
    }

    // Secure admin assignment: NEVER trust client role; only bootstrap trusted server emails
    const assignedRole: UserRole = DEFAULT_ADMIN_EMAILS.includes(email) ? 'admin' : 'user';
    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      fullName,
      email,
      role: assignedRole,
      schoolAffiliation,
      classOrUnit,
      whatsappNumber,
      allowWhatsApp,
      isActive: true,
      createdAt: now,
      passwordHash: hash,
      passwordSalt: salt,
    };

    const token = crypto.randomBytes(32).toString('hex');
    db.users.push(newUser);
    db.sessions.push({ token, userId: newUser.id, createdAt: now });
    saveDb();

    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  // Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        error: 'Akun ini telah dinonaktifkan oleh Admin OSIS. Hubungi pengurus OSIS untuk klarifikasi.',
      });
      return;
    }

    // Ensure bootstrapped admin emails remain admin
    if (DEFAULT_ADMIN_EMAILS.includes(email) && user.role !== 'admin') {
      user.role = 'admin';
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
    saveDb();

    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    db.sessions = db.sessions.filter((s) => s.token !== req.authToken);
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: toPublicUser(req.authUser!) });
  });

  // Optional secure server-side OSIS key verification (never auto-exposed in UI)
  app.post('/api/auth/verify-osis-key', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!OSIS_ADMIN_KEY) {
      res.status(403).json({
        error: 'Aktivasi via kode server belum diaktifkan. Hubungi Admin OSIS utama untuk penetapan peran.',
      });
      return;
    }
    const code = sanitizeString(req.body?.code, 100);
    if (!code || code !== OSIS_ADMIN_KEY) {
      res.status(403).json({ error: 'Kode otorisasi OSIS tidak valid.' });
      return;
    }
    req.authUser!.role = 'admin';
    req.authUser!.schoolAffiliation = 'OSIS';
    saveDb();
    res.json({ user: toPublicUser(req.authUser!) });
  });

  // Update Profile
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const fullName = sanitizeString(req.body?.fullName, 80);
    const schoolAffiliationRaw = sanitizeString(req.body?.schoolAffiliation, 20) as SchoolAffiliation;
    const classOrUnit = sanitizeString(req.body?.classOrUnit, 40);
    const whatsappNumber = sanitizeString(req.body?.whatsappNumber, 24);
    const allowWhatsApp = Boolean(req.body?.allowWhatsApp && whatsappNumber);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }

    user.fullName = fullName;
    if (VALID_AFFILIATIONS.has(schoolAffiliationRaw)) {
      user.schoolAffiliation = schoolAffiliationRaw;
    }
    user.classOrUnit = classOrUnit;
    user.whatsappNumber = whatsappNumber;
    user.allowWhatsApp = allowWhatsApp;

    // Sync author name snapshot on existing reports & conversations
    for (const r of db.reports) {
      if (r.authorId === user.id) {
        r.authorName = user.fullName;
        r.authorAffiliation = user.schoolAffiliation;
        r.authorClassOrUnit = user.classOrUnit;
      }
    }
    for (const c of db.conversations) {
      if (c.reportAuthorId === user.id) c.reportAuthorName = user.fullName;
      if (c.initiatorId === user.id) c.initiatorName = user.fullName;
    }

    saveDb();
    res.json({ user: toPublicUser(user) });
  });

  // Reports List + Search + Filters
  app.get('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const typeFilter = sanitizeString(req.query.type, 10);
    const statusFilter = sanitizeString(req.query.status, 30);
    const queryText = sanitizeString(req.query.q, 100).toLowerCase();
    const mineOnly = req.query.mine === '1';

    let items = db.reports.map(hydrateReport);
    if (mineOnly) {
      items = items.filter((r) => r.authorId === req.authUser!.id);
    }
    if (typeFilter === 'lost' || typeFilter === 'found') {
      items = items.filter((r) => r.type === typeFilter);
    }
    if (statusFilter && VALID_STATUSES.has(statusFilter as ReportStatus)) {
      items = items.filter((r) => r.status === statusFilter);
    }
    if (queryText) {
      items = items.filter(
        (r) =>
          r.itemName.toLowerCase().includes(queryText) ||
          r.description.toLowerCase().includes(queryText) ||
          r.location.toLowerCase().includes(queryText)
      );
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({
      reports: items,
      summary: computeSummary(),
    });
  });

  // Single Report Detail + Smart Potential Matches
  app.get('/api/reports/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    const hydrated = hydrateReport(report);
    const allHydrated = db.reports.map(hydrateReport);
    const potentialMatches = findPotentialMatches(hydrated, allHydrated, 0.24);
    res.json({ report: hydrated, potentialMatches });
  });

  // Create Lost or Found Report (Immediately visible to all school users)
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const type = req.body?.type === 'found' ? 'found' : req.body?.type === 'lost' ? 'lost' : null;
    const itemName = sanitizeString(req.body?.itemName, 100);
    const description = sanitizeString(req.body?.description, 1000);
    const location = sanitizeString(req.body?.location, 160);
    const photoDataUrl = isValidPhotoDataUrl(req.body?.photoDataUrl);
    const allowWhatsApp = Boolean(req.body?.allowWhatsApp);

    if (!type) {
      res.status(400).json({ error: 'Jenis laporan harus Barang Hilang atau Barang Temuan.' });
      return;
    }
    if (itemName.length < 2) {
      res.status(400).json({ error: 'Nama barang minimal 2 karakter.' });
      return;
    }
    if (description.length < 6) {
      res.status(400).json({ error: 'Tuliskan ciri-ciri atau deskripsi barang minimal 6 karakter.' });
      return;
    }
    if (location.length < 2) {
      res.status(400).json({
        error:
          type === 'lost'
            ? 'Lokasi terakhir terlihat wajib diisi.'
            : 'Lokasi pengambilan barang wajib diisi.',
      });
      return;
    }

    const now = new Date().toISOString();
    const initialStatus: ReportStatus = type === 'lost' ? 'Belum Ditemukan' : 'Sudah Ditemukan';

    const newReport: ItemReport = {
      id: `rep_${crypto.randomUUID()}`,
      type,
      itemName,
      description,
      location,
      photoDataUrl,
      status: initialStatus,
      authorId: user.id,
      authorName: user.fullName,
      authorAffiliation: user.schoolAffiliation,
      authorClassOrUnit: user.classOrUnit,
      allowWhatsApp,
      whatsappUrl: null,
      createdAt: now,
      updatedAt: now,
    };

    db.reports.unshift(newReport);

    // Notify other active users about the new report
    const typeLabel = type === 'lost' ? 'Barang Hilang' : 'Barang Temuan';
    for (const recipient of db.users) {
      if (!recipient.isActive || recipient.id === user.id) continue;
      createNotification({
        userId: recipient.id,
        type: 'new_report',
        title: `Laporan ${typeLabel} Baru`,
        body: `${user.fullName} melaporkan ${typeLabel.toLowerCase()}: "${itemName}" (${location}).`,
        reportId: newReport.id,
      });
    }

    // Run smart matching against opposite-type reports
    const hydratedNew = hydrateReport(newReport);
    const matches = findPotentialMatches(hydratedNew, db.reports.map(hydrateReport), 0.24);
    for (const match of matches) {
      createNotification({
        userId: user.id,
        type: 'possible_match',
        title: 'Kemungkinan Kecocokan Barang Ditemukan',
        body: `Laporan "${itemName}" memiliki kemiripan dengan laporan "${match.report.itemName}". Periksa detail & verifikasi kepemilikan terlebih dahulu.`,
        reportId: match.report.id,
      });
      if (match.report.authorId !== user.id) {
        createNotification({
          userId: match.report.authorId,
          type: 'possible_match',
          title: 'Ada Laporan yang Mungkin Berkaitan',
          body: `Laporan "${itemName}" mungkin berkaitan dengan laporan Anda "${match.report.itemName}". Silakan cek ciri-cirinya.`,
          reportId: newReport.id,
        });
      }
    }

    saveDb();
    broadcastAll('report_created', { report: hydratedNew, summary: computeSummary() });
    res.status(201).json({ report: hydratedNew, potentialMatches: matches });
  });

  // Update Report Status (Strict Ownership + Admin OSIS Rules)
  app.patch('/api/reports/:id/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    const nextStatus = sanitizeString(req.body?.status, 30) as ReportStatus;
    if (!VALID_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Status laporan tidak valid.' });
      return;
    }

    const isOwner = report.authorId === user.id;
    const isAdmin = user.role === 'admin';

    if (!isOwner && !isAdmin) {
      res.status(403).json({
        error: 'Hanya pembuat laporan atau Admin OSIS yang dapat mengubah status laporan ini.',
      });
      return;
    }

    // Enforce requirement #6:
    // On found reports, non-admin creator can only transition status to 'Sudah Dikembalikan'
    if (report.type === 'found' && !isAdmin && nextStatus !== 'Sudah Dikembalikan') {
      res.status(403).json({
        error: 'Pada laporan barang temuan, pembuat laporan hanya dapat mengubah status menjadi Sudah Dikembalikan.',
      });
      return;
    }

    report.status = nextStatus;
    report.updatedAt = new Date().toISOString();

    for (const conv of db.conversations) {
      if (conv.reportId === report.id) {
        const otherId = conv.initiatorId === report.authorId ? conv.reportAuthorId : conv.initiatorId;
        createNotification({
          userId: otherId,
          type: 'status_update',
          title: `Status "${report.itemName}" Diperbarui`,
          body: `Status laporan sekarang: ${nextStatus}.`,
          reportId: report.id,
        });
      }
    }

    saveDb();
    const hydrated = hydrateReport(report);
    broadcastAll('report_updated', { report: hydrated, summary: computeSummary() });
    res.json({ report: hydrated });
  });

  // Edit Report (Author for own report, or Admin OSIS for problematic reports)
  app.patch('/api/reports/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    const isOwner = report.authorId === user.id;
    const isAdmin = user.role === 'admin';
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengedit laporan ini.' });
      return;
    }

    const itemName = sanitizeString(req.body?.itemName, 100);
    const description = sanitizeString(req.body?.description, 1000);
    const location = sanitizeString(req.body?.location, 160);
    if (itemName.length >= 2) report.itemName = itemName;
    if (description.length >= 6) report.description = description;
    if (location.length >= 2) report.location = location;
    if (typeof req.body?.allowWhatsApp === 'boolean') {
      report.allowWhatsApp = req.body.allowWhatsApp;
    }
    report.updatedAt = new Date().toISOString();

    saveDb();
    const hydrated = hydrateReport(report);
    broadcastAll('report_updated', { report: hydrated, summary: computeSummary() });
    res.json({ report: hydrated });
  });

  // Delete Report (Admin OSIS for spam/problematic reports, or author)
  app.delete('/api/reports/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const idx = db.reports.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    const report = db.reports[idx];
    if (report.authorId !== user.id && user.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin OSIS atau pembuat laporan yang dapat menghapus laporan.' });
      return;
    }

    db.reports.splice(idx, 1);
    saveDb();
    broadcastAll('report_deleted', { id: report.id, summary: computeSummary() });
    res.json({ ok: true });
  });

  // Conversations List
  app.get('/api/conversations', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.id;
    const myConvs = db.conversations
      .filter((c) => c.initiatorId === uid || c.reportAuthorId === uid)
      .map((c) => {
        const isInitiator = c.initiatorId === uid;
        const otherId = isInitiator ? c.reportAuthorId : c.initiatorId;
        const otherUser = db.users.find((u) => u.id === otherId);
        const report = db.reports.find((r) => r.id === c.reportId);
        const unreadCount = db.messages.filter(
          (m) => m.conversationId === c.id && m.senderId !== uid && !m.readBy.includes(uid)
        ).length;

        return {
          ...c,
          reportStatus: report?.status || 'Belum Ditemukan',
          otherPartyId: otherId,
          otherPartyName: otherUser?.fullName || (isInitiator ? c.reportAuthorName : c.initiatorName),
          otherPartyAffiliation: otherUser?.schoolAffiliation || 'Siswa',
          unreadCount,
        };
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

    res.json({ conversations: myConvs });
  });

  // Start or Open Conversation for a Report
  app.post('/api/conversations', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const reportId = sanitizeString(req.body?.reportId, 80);
    const report = db.reports.find((r) => r.id === reportId);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    if (report.authorId === user.id) {
      res.status(400).json({ error: 'Anda tidak dapat mengirim pesan ke laporan Anda sendiri.' });
      return;
    }

    let conv = db.conversations.find(
      (c) => c.reportId === report.id && c.initiatorId === user.id
    );

    if (!conv) {
      const now = new Date().toISOString();
      conv = {
        id: `conv_${crypto.randomUUID()}`,
        reportId: report.id,
        reportTitle: report.itemName,
        reportType: report.type,
        reportAuthorId: report.authorId,
        reportAuthorName: report.authorName,
        initiatorId: user.id,
        initiatorName: user.fullName,
        verificationStatus: 'unverified',
        lastMessageText: 'Percakapan dimulai',
        lastMessageAt: now,
        createdAt: now,
      };
      db.conversations.unshift(conv);
      saveDb();
    }

    res.json({ conversationId: conv.id });
  });

  // Fetch Messages (Strictly Participants Only — Admins CANNOT read without Abuse Report!)
  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.id;
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
      return;
    }
    if (conv.initiatorId !== uid && conv.reportAuthorId !== uid) {
      res.status(403).json({
        error: 'Percakapan ini bersifat pribadi antar pemilik dan penemu barang.',
      });
      return;
    }

    let changed = false;
    const msgs = db.messages
      .filter((m) => m.conversationId === conv.id)
      .map((m) => {
        if (!m.readBy.includes(uid)) {
          m.readBy.push(uid);
          changed = true;
        }
        return m;
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (changed) saveDb();

    const report = db.reports.find((r) => r.id === conv.reportId);
    res.json({
      conversation: conv,
      report: report ? hydrateReport(report) : null,
      messages: msgs,
    });
  });

  // Send Chat Message or Ownership Verification Claim
  app.post('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
      return;
    }
    if (conv.initiatorId !== user.id && conv.reportAuthorId !== user.id) {
      res.status(403).json({ error: 'Anda bukan peserta percakapan ini.' });
      return;
    }

    const text = sanitizeString(req.body?.text, 1200);
    const kindRaw = sanitizeString(req.body?.kind, 30) as MessageKind;
    const kind: MessageKind =
      kindRaw === 'verification_claim' || kindRaw === 'verification_request'
        ? kindRaw
        : 'text';
    const proofPhotoDataUrl = isValidPhotoDataUrl(req.body?.proofPhotoDataUrl);

    if (!text && !proofPhotoDataUrl) {
      res.status(400).json({ error: 'Pesan atau bukti foto tidak boleh kosong.' });
      return;
    }

    const now = new Date().toISOString();
    const message: ChatMessage = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId: conv.id,
      senderId: user.id,
      senderName: user.fullName,
      text: text || 'Mengirim foto bukti kepemilikan',
      kind,
      proofPhotoDataUrl,
      createdAt: now,
      readBy: [user.id],
    };

    db.messages.push(message);
    conv.lastMessageText =
      kind === 'verification_claim'
        ? `[Bukti Kepemilikan] ${message.text}`
        : kind === 'verification_request'
          ? `[Permintaan Verifikasi] ${message.text}`
          : message.text;
    conv.lastMessageAt = now;
    if (kind === 'verification_claim') {
      conv.verificationStatus = 'pending';
    }

    const recipientId = conv.initiatorId === user.id ? conv.reportAuthorId : conv.initiatorId;
    createNotification({
      userId: recipientId,
      type: kind === 'verification_claim' ? 'verification_update' : 'new_message',
      title:
        kind === 'verification_claim'
          ? `Bukti Kepemilikan dari ${user.fullName}`
          : `Pesan Baru dari ${user.fullName}`,
      body: `${conv.reportTitle}: ${message.text.slice(0, 80)}`,
      reportId: conv.reportId,
      conversationId: conv.id,
    });

    saveDb();
    broadcastToUser(recipientId, 'message', message);
    broadcastToUser(user.id, 'message', message);
    res.status(201).json({ message, conversation: conv });
  });

  // Ownership Verification Decision (Finder / Report Author verifies claimant)
  app.patch('/api/conversations/:id/verify', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
      return;
    }
    if (conv.reportAuthorId !== user.id) {
      res.status(403).json({
        error: 'Hanya pembuat laporan barang yang dapat mengonfirmasi hasil verifikasi kepemilikan.',
      });
      return;
    }

    const decision = req.body?.decision === 'verified' ? 'verified' : 'rejected';
    conv.verificationStatus = decision;
    const now = new Date().toISOString();

    const sysMsg: ChatMessage = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId: conv.id,
      senderId: user.id,
      senderName: user.fullName,
      text:
        decision === 'verified'
          ? 'Kepemilikan TERVERIFIKASI. Silakan sepakati lokasi dan waktu pengambilan barang di area sekolah.'
          : 'Verifikasi kepemilikan belum sesuai ciri barang. Mohon berikan keterangan atau bukti tambahan yang lebih spesifik.',
      kind: 'verification_result',
      proofPhotoDataUrl: null,
      createdAt: now,
      readBy: [user.id],
    };

    db.messages.push(sysMsg);
    conv.lastMessageText = sysMsg.text;
    conv.lastMessageAt = now;

    createNotification({
      userId: conv.initiatorId,
      type: 'verification_update',
      title:
        decision === 'verified'
          ? 'Kepemilikan Barang Terverifikasi'
          : 'Verifikasi Kepemilikan Perlu Bukti Tambahan',
      body: `${conv.reportTitle}: ${sysMsg.text.slice(0, 90)}`,
      reportId: conv.reportId,
      conversationId: conv.id,
    });

    saveDb();
    broadcastToUser(conv.initiatorId, 'message', sysMsg);
    broadcastToUser(user.id, 'message', sysMsg);
    res.json({ conversation: conv, message: sysMsg });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.id;
    const items = db.notifications
      .filter((n) => n.userId === uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ notifications: items, unreadCount });
  });

  app.patch('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.id;
    for (const n of db.notifications) {
      if (n.userId === uid) n.isRead = true;
    }
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.id;
    const notif = db.notifications.find((n) => n.id === req.params.id && n.userId === uid);
    if (notif) {
      notif.isRead = true;
      saveDb();
    }
    res.json({ ok: true });
  });

  // Submit Abuse / Spam Report (for Reports or Conversations)
  app.post('/api/abuse-reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const targetType =
      req.body?.targetType === 'conversation'
        ? 'conversation'
        : req.body?.targetType === 'report'
          ? 'report'
          : null;
    const targetId = sanitizeString(req.body?.targetId, 80);
    const reason = sanitizeString(req.body?.reason, 120);
    const details = sanitizeString(req.body?.details, 500);

    if (!targetType || !targetId || reason.length < 3) {
      res.status(400).json({ error: 'Jenis target dan alasan laporan masalah wajib diisi.' });
      return;
    }

    let targetLabel = targetId;
    if (targetType === 'report') {
      const rep = db.reports.find((r) => r.id === targetId);
      if (!rep) {
        res.status(404).json({ error: 'Laporan yang dilaporkan tidak ditemukan.' });
        return;
      }
      targetLabel = `${rep.type === 'lost' ? 'Hilang' : 'Temuan'}: ${rep.itemName}`;
    } else {
      const conv = db.conversations.find((c) => c.id === targetId);
      if (!conv || (conv.initiatorId !== user.id && conv.reportAuthorId !== user.id)) {
        res.status(403).json({ error: 'Anda hanya dapat melaporkan percakapan yang Anda ikuti.' });
        return;
      }
      targetLabel = `Chat: ${conv.reportTitle} (${conv.initiatorName} & ${conv.reportAuthorName})`;
    }

    const ticket: AbuseReport = {
      id: `ab_${crypto.randomUUID()}`,
      reporterId: user.id,
      reporterName: user.fullName,
      targetType: targetType as AbuseTargetType,
      targetId,
      targetLabel,
      reason,
      details,
      status: 'open',
      createdAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null,
    };

    db.abuseReports.unshift(ticket);
    saveDb();
    res.status(201).json({ abuseReport: ticket });
  });

  // Admin OSIS Dashboard Overview
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
    const users = db.users
      .map(toPublicUser)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const reports = db.reports
      .map(hydrateReport)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const abuseReports = [...db.abuseReports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    res.json({
      summary: computeSummary(),
      users,
      reports,
      abuseReports,
    });
  });

  // Admin OSIS Manage Users (Suspend/Activate & Secure Admin Assignment)
  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const admin = req.authUser!;
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    if (typeof req.body?.isActive === 'boolean') {
      if (target.id === admin.id && !req.body.isActive) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }
      target.isActive = req.body.isActive;
      if (!target.isActive) {
        db.sessions = db.sessions.filter((s) => s.userId !== target.id);
      }
    }

    if (req.body?.role === 'admin' || req.body?.role === 'user') {
      if (target.id === admin.id && req.body.role === 'user') {
        res.status(400).json({ error: 'Anda tidak dapat menurunkan peran admin Anda sendiri.' });
        return;
      }
      target.role = req.body.role;
    }

    saveDb();
    res.json({ user: toPublicUser(target) });
  });

  // Admin OSIS Inspect Reported Conversation (ONLY allowed when an abuseReport exists!)
  app.get(
    '/api/admin/abuse-reports/:id/messages',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const ticket = db.abuseReports.find((a) => a.id === req.params.id);
      if (!ticket) {
        res.status(404).json({ error: 'Laporan penyalahgunaan tidak ditemukan.' });
        return;
      }
      if (ticket.targetType !== 'conversation') {
        res.status(400).json({ error: 'Tiket ini bukan laporan penyalahgunaan percakapan.' });
        return;
      }

      const conv = db.conversations.find((c) => c.id === ticket.targetId);
      if (!conv) {
        res.status(404).json({ error: 'Percakapan terkait tidak ditemukan.' });
        return;
      }

      const messages = db.messages
        .filter((m) => m.conversationId === conv.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      if (ticket.status === 'open') {
        ticket.status = 'reviewed';
        ticket.reviewedBy = req.authUser!.fullName;
        ticket.reviewedAt = new Date().toISOString();
        saveDb();
      }

      res.json({ ticket, conversation: conv, messages });
    }
  );

  app.patch(
    '/api/admin/abuse-reports/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const ticket = db.abuseReports.find((a) => a.id === req.params.id);
      if (!ticket) {
        res.status(404).json({ error: 'Tiket tidak ditemukan.' });
        return;
      }
      const nextStatus = sanitizeString(req.body?.status, 20) as AbuseStatus;
      if (nextStatus !== 'open' && nextStatus !== 'reviewed' && nextStatus !== 'resolved') {
        res.status(400).json({ error: 'Status tiket tidak valid.' });
        return;
      }
      ticket.status = nextStatus;
      ticket.reviewedBy = req.authUser!.fullName;
      ticket.reviewedAt = new Date().toISOString();
      saveDb();
      res.json({ abuseReport: ticket });
    }
  );

  // Vite middleware in dev / static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lost & Found SMAN 1 Tasikmalaya running on http://localhost:${PORT}`);
  });
}

startServer();
