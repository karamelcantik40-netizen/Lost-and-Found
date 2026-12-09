import { findPotentialMatches } from '../shared/matching.ts';
import type {
  AbuseReport,
  AbuseStatus,
  AbuseTargetType,
  AppNotification,
  ChatMessage,
  ConversationSummary,
  ItemReport,
  MatchCandidate,
  MessageKind,
  PublicUser,
  ReportStatus,
  ReportSummaryCounts,
  ReportType,
  SchoolAffiliation,
  UserRole,
  VerificationStatus,
} from '../shared/types.ts';

interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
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

interface LocalDatabase {
  users: StoredUser[];
  reports: ItemReport[];
  conversations: StoredConversation[];
  messages: ChatMessage[];
  notifications: AppNotification[];
  abuseReports: AbuseReport[];
}

const DB_KEY = 'lf_sman1tsm_db_v1';
const SESSION_KEY = 'lf_sman1tsm_session_uid_v1';
const SYNC_CHANNEL_NAME = 'lf_sman1tsm_sync';
const LOCAL_EVENT_NAME = 'lf-sman1tsm-db-updated';

const ADMIN_EMAILS = new Set([
  'osis@sman1tasikmalaya.sch.id',
  'karamelcantik40@gmail.com',
]);

const VALID_AFFILIATIONS = new Set<SchoolAffiliation>(['Siswa', 'Guru', 'Staf TU', 'OSIS']);
const VALID_STATUSES = new Set<ReportStatus>([
  'Belum Ditemukan',
  'Sudah Ditemukan',
  'Sudah Dikembalikan',
]);

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback if SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function loadDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      return {
        users: [],
        reports: [],
        conversations: [],
        messages: [],
        notifications: [],
        abuseReports: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      abuseReports: Array.isArray(parsed.abuseReports) ? parsed.abuseReports : [],
    };
  } catch {
    return {
      users: [],
      reports: [],
      conversations: [],
      messages: [],
      notifications: [],
      abuseReports: [],
    };
  }
}

let syncChannel: BroadcastChannel | null = null;
function getSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!syncChannel) {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
  }
  return syncChannel;
}

function saveDb(db: LocalDatabase, eventDetail?: { type: string; notification?: AppNotification }): void {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: eventDetail || { type: 'update' } }));
  try {
    getSyncChannel()?.postMessage(eventDetail || { type: 'update' });
  } catch {
    // Ignore broadcast errors
  }
}

export function subscribeStoreChanges(
  onUpdate: (detail?: { type: string; notification?: AppNotification }) => void
): () => void {
  const handleLocal = (e: Event) => {
    const custom = e as CustomEvent<{ type: string; notification?: AppNotification }>;
    onUpdate(custom.detail);
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === DB_KEY || e.key === SESSION_KEY) {
      onUpdate({ type: 'storage' });
    }
  };
  const channel = getSyncChannel();
  const handleBroadcast = (e: MessageEvent) => {
    onUpdate(e.data);
  };

  window.addEventListener(LOCAL_EVENT_NAME, handleLocal);
  window.addEventListener('storage', handleStorage);
  channel?.addEventListener('message', handleBroadcast);

  return () => {
    window.removeEventListener(LOCAL_EVENT_NAME, handleLocal);
    window.removeEventListener('storage', handleStorage);
    channel?.removeEventListener('message', handleBroadcast);
  };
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

function hydrateReport(db: LocalDatabase, r: ItemReport): ItemReport {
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

function computeSummary(reports: ItemReport[]): ReportSummaryCounts {
  let totalLost = 0;
  let totalFound = 0;
  let activeLost = 0;
  let activeFound = 0;
  let returnedTotal = 0;

  for (const r of reports) {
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

function pushNotification(
  db: LocalDatabase,
  params: {
    userId: string;
    type: AppNotification['type'];
    title: string;
    body: string;
    reportId?: string | null;
    conversationId?: string | null;
  }
): AppNotification {
  const notif: AppNotification = {
    id: generateId('notif'),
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
  const userNotifs = db.notifications.filter((n) => n.userId === params.userId);
  if (userNotifs.length > 120) {
    const removeIds = new Set(userNotifs.slice(120).map((n) => n.id));
    db.notifications = db.notifications.filter((n) => !removeIds.has(n.id));
  }
  return notif;
}

function requireCurrentUser(db: LocalDatabase): StoredUser {
  const uid = localStorage.getItem(SESSION_KEY) || '';
  if (!uid) {
    throw new Error('Sesi login diperlukan. Silakan masuk terlebih dahulu.');
  }
  const user = db.users.find((u) => u.id === uid);
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
    throw new Error('Sesi berakhir atau akun tidak ditemukan. Silakan login kembali.');
  }
  if (!user.isActive) {
    localStorage.removeItem(SESSION_KEY);
    throw new Error('Akun Anda dinonaktifkan oleh Admin OSIS karena pelanggaran ketentuan sekolah.');
  }
  return user;
}

function requireAdminUser(db: LocalDatabase): StoredUser {
  const user = requireCurrentUser(db);
  if (user.role !== 'admin') {
    throw new Error('Akses ditolak. Halaman ini khusus Admin OSIS.');
  }
  return user;
}

// ==================== AUTH & PROFILE ====================

export function getSessionUser(): PublicUser | null {
  const uid = localStorage.getItem(SESSION_KEY) || '';
  if (!uid) return null;
  const db = loadDb();
  const user = db.users.find((u) => u.id === uid);
  if (!user || !user.isActive) {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
  return toPublicUser(user);
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
  schoolAffiliation?: SchoolAffiliation;
  classOrUnit?: string;
  whatsappNumber?: string;
  allowWhatsApp?: boolean;
}): Promise<PublicUser> {
  const fullName = input.fullName.trim().slice(0, 80);
  const email = input.email.trim().toLowerCase().slice(0, 120);
  const password = input.password;
  const schoolAffiliation: SchoolAffiliation =
    input.schoolAffiliation && VALID_AFFILIATIONS.has(input.schoolAffiliation)
      ? input.schoolAffiliation
      : 'Siswa';
  const classOrUnit = (input.classOrUnit || '').trim().slice(0, 40);
  const whatsappNumber = (input.whatsappNumber || '').trim().slice(0, 24);
  const allowWhatsApp = Boolean(input.allowWhatsApp && whatsappNumber);

  if (fullName.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Masukkan alamat email pribadi yang valid.');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }

  const db = loadDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Email sudah terdaftar. Silakan langsung masuk.');
  }

  const assignedRole: UserRole = ADMIN_EMAILS.has(email) ? 'admin' : 'user';
  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();

  const newUser: StoredUser = {
    id: generateId('usr'),
    fullName,
    email,
    role: assignedRole,
    schoolAffiliation,
    classOrUnit,
    whatsappNumber,
    allowWhatsApp,
    isActive: true,
    createdAt: now,
    passwordHash,
    passwordSalt: salt,
  };

  db.users.push(newUser);
  localStorage.setItem(SESSION_KEY, newUser.id);
  saveDb(db, { type: 'auth' });
  return toPublicUser(newUser);
}

export async function loginUser(emailRaw: string, password: string): Promise<PublicUser> {
  const email = emailRaw.trim().toLowerCase().slice(0, 120);
  if (!email || !password) {
    throw new Error('Email dan kata sandi wajib diisi.');
  }

  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw new Error('Email atau kata sandi salah.');
  }
  const computed = await hashPassword(password, user.passwordSalt);
  if (computed !== user.passwordHash) {
    throw new Error('Email atau kata sandi salah.');
  }
  if (!user.isActive) {
    throw new Error(
      'Akun ini telah dinonaktifkan oleh Admin OSIS. Hubungi pengurus OSIS untuk klarifikasi.'
    );
  }
  if (ADMIN_EMAILS.has(email) && user.role !== 'admin') {
    user.role = 'admin';
    saveDb(db);
  }

  localStorage.setItem(SESSION_KEY, user.id);
  return toPublicUser(user);
}

export function logoutUser(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function updateProfile(input: {
  fullName: string;
  schoolAffiliation: SchoolAffiliation;
  classOrUnit: string;
  whatsappNumber: string;
  allowWhatsApp: boolean;
}): PublicUser {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const fullName = input.fullName.trim().slice(0, 80);
  if (fullName.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }

  user.fullName = fullName;
  if (VALID_AFFILIATIONS.has(input.schoolAffiliation)) {
    user.schoolAffiliation = input.schoolAffiliation;
  }
  user.classOrUnit = input.classOrUnit.trim().slice(0, 40);
  user.whatsappNumber = input.whatsappNumber.trim().slice(0, 24);
  user.allowWhatsApp = Boolean(input.allowWhatsApp && user.whatsappNumber);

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

  saveDb(db, { type: 'profile' });
  return toPublicUser(user);
}

// ==================== REPORTS & MATCHING ====================

export function listReports(filters?: {
  type?: 'all' | ReportType;
  status?: 'all' | ReportStatus;
  q?: string;
  mineOnly?: boolean;
}): { reports: ItemReport[]; summary: ReportSummaryCounts } {
  const db = loadDb();
  const currentUser = requireCurrentUser(db);
  const queryText = (filters?.q || '').trim().toLowerCase();

  let items = db.reports.map((r) => hydrateReport(db, r));
  if (filters?.mineOnly) {
    items = items.filter((r) => r.authorId === currentUser.id);
  }
  if (filters?.type === 'lost' || filters?.type === 'found') {
    items = items.filter((r) => r.type === filters.type);
  }
  if (filters?.status && filters.status !== 'all' && VALID_STATUSES.has(filters.status)) {
    items = items.filter((r) => r.status === filters.status);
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
  return {
    reports: items,
    summary: computeSummary(db.reports),
  };
}

export function getReportDetail(reportId: string): {
  report: ItemReport;
  potentialMatches: MatchCandidate[];
} {
  const db = loadDb();
  requireCurrentUser(db);
  const found = db.reports.find((r) => r.id === reportId);
  if (!found) {
    throw new Error('Laporan tidak ditemukan.');
  }
  const hydrated = hydrateReport(db, found);
  const allHydrated = db.reports.map((r) => hydrateReport(db, r));
  const potentialMatches = findPotentialMatches(hydrated, allHydrated, 0.24);
  return { report: hydrated, potentialMatches };
}

export function createReport(input: {
  type: ReportType;
  itemName: string;
  description: string;
  location: string;
  photoDataUrl: string | null;
  allowWhatsApp: boolean;
}): { report: ItemReport; potentialMatches: MatchCandidate[] } {
  const db = loadDb();
  const user = requireCurrentUser(db);

  const itemName = input.itemName.trim().slice(0, 100);
  const description = input.description.trim().slice(0, 1000);
  const location = input.location.trim().slice(0, 160);

  if (itemName.length < 2) {
    throw new Error('Nama barang minimal 2 karakter.');
  }
  if (description.length < 6) {
    throw new Error('Tuliskan ciri-ciri atau deskripsi barang minimal 6 karakter.');
  }
  if (location.length < 2) {
    throw new Error(
      input.type === 'lost'
        ? 'Lokasi terakhir terlihat wajib diisi.'
        : 'Lokasi pengambilan barang wajib diisi.'
    );
  }

  const now = new Date().toISOString();
  const initialStatus: ReportStatus =
    input.type === 'lost' ? 'Belum Ditemukan' : 'Sudah Ditemukan';

  const newReport: ItemReport = {
    id: generateId('rep'),
    type: input.type,
    itemName,
    description,
    location,
    photoDataUrl:
      input.photoDataUrl && input.photoDataUrl.startsWith('data:image/')
        ? input.photoDataUrl
        : null,
    status: initialStatus,
    authorId: user.id,
    authorName: user.fullName,
    authorAffiliation: user.schoolAffiliation,
    authorClassOrUnit: user.classOrUnit,
    allowWhatsApp: Boolean(input.allowWhatsApp),
    whatsappUrl: null,
    createdAt: now,
    updatedAt: now,
  };

  db.reports.unshift(newReport);

  const typeLabel = input.type === 'lost' ? 'Barang Hilang' : 'Barang Temuan';
  for (const recipient of db.users) {
    if (!recipient.isActive || recipient.id === user.id) continue;
    pushNotification(db, {
      userId: recipient.id,
      type: 'new_report',
      title: `Laporan ${typeLabel} Baru`,
      body: `${user.fullName} melaporkan ${typeLabel.toLowerCase()}: "${itemName}" (${location}).`,
      reportId: newReport.id,
    });
  }

  const hydratedNew = hydrateReport(db, newReport);
  const matches = findPotentialMatches(
    hydratedNew,
    db.reports.map((r) => hydrateReport(db, r)),
    0.24
  );

  let latestNotif: AppNotification | undefined;
  for (const match of matches) {
    latestNotif = pushNotification(db, {
      userId: user.id,
      type: 'possible_match',
      title: 'Kemungkinan Kecocokan Barang Ditemukan',
      body: `Laporan "${itemName}" memiliki kemiripan dengan laporan "${match.report.itemName}". Periksa detail & verifikasi kepemilikan terlebih dahulu.`,
      reportId: match.report.id,
    });
    if (match.report.authorId !== user.id) {
      pushNotification(db, {
        userId: match.report.authorId,
        type: 'possible_match',
        title: 'Ada Laporan yang Mungkin Berkaitan',
        body: `Laporan "${itemName}" mungkin berkaitan dengan laporan Anda "${match.report.itemName}". Silakan cek ciri-cirinya.`,
        reportId: newReport.id,
      });
    }
  }

  saveDb(db, { type: 'report_created', notification: latestNotif });
  return { report: hydratedNew, potentialMatches: matches };
}

export function updateReportStatus(reportId: string, nextStatus: ReportStatus): ItemReport {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) {
    throw new Error('Laporan tidak ditemukan.');
  }
  if (!VALID_STATUSES.has(nextStatus)) {
    throw new Error('Status laporan tidak valid.');
  }

  const isOwner = report.authorId === user.id;
  const isAdmin = user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new Error('Hanya pembuat laporan atau Admin OSIS yang dapat mengubah status laporan ini.');
  }
  if (report.type === 'found' && !isAdmin && nextStatus !== 'Sudah Dikembalikan') {
    throw new Error(
      'Pada laporan barang temuan, pembuat laporan hanya dapat mengubah status menjadi Sudah Dikembalikan.'
    );
  }

  report.status = nextStatus;
  report.updatedAt = new Date().toISOString();

  for (const conv of db.conversations) {
    if (conv.reportId === report.id) {
      const otherId = conv.initiatorId === report.authorId ? conv.reportAuthorId : conv.initiatorId;
      pushNotification(db, {
        userId: otherId,
        type: 'status_update',
        title: `Status "${report.itemName}" Diperbarui`,
        body: `Status laporan sekarang: ${nextStatus}.`,
        reportId: report.id,
      });
    }
  }

  saveDb(db, { type: 'report_updated' });
  return hydrateReport(db, report);
}

export function editReport(
  reportId: string,
  patch: { itemName?: string; description?: string; location?: string }
): ItemReport {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error('Laporan tidak ditemukan.');
  if (report.authorId !== user.id && user.role !== 'admin') {
    throw new Error('Anda tidak memiliki izin mengedit laporan ini.');
  }

  if (patch.itemName && patch.itemName.trim().length >= 2) {
    report.itemName = patch.itemName.trim().slice(0, 100);
  }
  if (patch.description && patch.description.trim().length >= 6) {
    report.description = patch.description.trim().slice(0, 1000);
  }
  if (patch.location && patch.location.trim().length >= 2) {
    report.location = patch.location.trim().slice(0, 160);
  }
  report.updatedAt = new Date().toISOString();

  saveDb(db, { type: 'report_updated' });
  return hydrateReport(db, report);
}

export function deleteReport(reportId: string): void {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const idx = db.reports.findIndex((r) => r.id === reportId);
  if (idx === -1) throw new Error('Laporan tidak ditemukan.');
  const report = db.reports[idx];
  if (report.authorId !== user.id && user.role !== 'admin') {
    throw new Error('Hanya Admin OSIS atau pembuat laporan yang dapat menghapus laporan.');
  }
  db.reports.splice(idx, 1);
  saveDb(db, { type: 'report_deleted' });
}

// ==================== CONVERSATIONS & VERIFICATION ====================

export function listConversations(): ConversationSummary[] {
  const db = loadDb();
  const uid = requireCurrentUser(db).id;

  return db.conversations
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
}

export function openOrCreateConversation(reportId: string): string {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error('Laporan tidak ditemukan.');
  if (report.authorId === user.id) {
    throw new Error('Anda tidak dapat mengirim pesan ke laporan Anda sendiri.');
  }

  let conv = db.conversations.find(
    (c) => c.reportId === report.id && c.initiatorId === user.id
  );
  if (!conv) {
    const now = new Date().toISOString();
    conv = {
      id: generateId('conv'),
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
    saveDb(db, { type: 'conversation' });
  }
  return conv.id;
}

export function getConversationMessages(conversationId: string): {
  conversation: ConversationSummary;
  report: ItemReport | null;
  messages: ChatMessage[];
} {
  const db = loadDb();
  const uid = requireCurrentUser(db).id;
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error('Percakapan tidak ditemukan.');
  if (conv.initiatorId !== uid && conv.reportAuthorId !== uid) {
    throw new Error('Percakapan ini bersifat pribadi antar pemilik dan penemu barang.');
  }

  let changed = false;
  const messages = db.messages
    .filter((m) => m.conversationId === conv.id)
    .map((m) => {
      if (!m.readBy.includes(uid)) {
        m.readBy.push(uid);
        changed = true;
      }
      return m;
    })
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  if (changed) saveDb(db);

  const report = db.reports.find((r) => r.id === conv.reportId);
  const isInitiator = conv.initiatorId === uid;
  const otherId = isInitiator ? conv.reportAuthorId : conv.initiatorId;
  const otherUser = db.users.find((u) => u.id === otherId);

  return {
    conversation: {
      ...conv,
      reportStatus: report?.status || 'Belum Ditemukan',
      otherPartyId: otherId,
      otherPartyName: otherUser?.fullName || (isInitiator ? conv.reportAuthorName : conv.initiatorName),
      otherPartyAffiliation: otherUser?.schoolAffiliation || 'Siswa',
      unreadCount: 0,
    },
    report: report ? hydrateReport(db, report) : null,
    messages,
  };
}

export function sendMessage(
  conversationId: string,
  input: { text: string; kind?: MessageKind; proofPhotoDataUrl?: string | null }
): { message: ChatMessage; conversation: StoredConversation } {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error('Percakapan tidak ditemukan.');
  if (conv.initiatorId !== user.id && conv.reportAuthorId !== user.id) {
    throw new Error('Anda bukan peserta percakapan ini.');
  }

  const text = input.text.trim().slice(0, 1200);
  const kind: MessageKind =
    input.kind === 'verification_claim' || input.kind === 'verification_request'
      ? input.kind
      : 'text';
  const proofPhotoDataUrl =
    input.proofPhotoDataUrl && input.proofPhotoDataUrl.startsWith('data:image/')
      ? input.proofPhotoDataUrl
      : null;

  if (!text && !proofPhotoDataUrl) {
    throw new Error('Pesan atau bukti foto tidak boleh kosong.');
  }

  const now = new Date().toISOString();
  const message: ChatMessage = {
    id: generateId('msg'),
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
  const notif = pushNotification(db, {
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

  saveDb(db, { type: 'message', notification: notif });
  return { message, conversation: conv };
}

export function verifyOwnership(
  conversationId: string,
  decision: 'verified' | 'rejected'
): { message: ChatMessage; conversation: StoredConversation } {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error('Percakapan tidak ditemukan.');
  if (conv.reportAuthorId !== user.id) {
    throw new Error(
      'Hanya pembuat laporan barang yang dapat mengonfirmasi hasil verifikasi kepemilikan.'
    );
  }

  conv.verificationStatus = decision;
  const now = new Date().toISOString();
  const sysMsg: ChatMessage = {
    id: generateId('msg'),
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

  const notif = pushNotification(db, {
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

  saveDb(db, { type: 'message', notification: notif });
  return { message: sysMsg, conversation: conv };
}

// ==================== NOTIFICATIONS ====================

export function listNotifications(): {
  notifications: AppNotification[];
  unreadCount: number;
} {
  const db = loadDb();
  const uid = requireCurrentUser(db).id;
  const items = db.notifications
    .filter((n) => n.userId === uid)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    notifications: items,
    unreadCount: items.filter((n) => !n.isRead).length,
  };
}

export function markAllNotificationsRead(): void {
  const db = loadDb();
  const uid = requireCurrentUser(db).id;
  for (const n of db.notifications) {
    if (n.userId === uid) n.isRead = true;
  }
  saveDb(db, { type: 'notification_read' });
}

export function markNotificationRead(notifId: string): void {
  const db = loadDb();
  const uid = requireCurrentUser(db).id;
  const notif = db.notifications.find((n) => n.id === notifId && n.userId === uid);
  if (notif) {
    notif.isRead = true;
    saveDb(db, { type: 'notification_read' });
  }
}

// ==================== ABUSE REPORTS & ADMIN OSIS ====================

export function submitAbuseReport(input: {
  targetType: AbuseTargetType;
  targetId: string;
  reason: string;
  details?: string;
}): AbuseReport {
  const db = loadDb();
  const user = requireCurrentUser(db);
  const reason = input.reason.trim().slice(0, 120);
  const details = (input.details || '').trim().slice(0, 500);
  if (reason.length < 3) {
    throw new Error('Alasan laporan masalah wajib diisi.');
  }

  let targetLabel = input.targetId;
  if (input.targetType === 'report') {
    const rep = db.reports.find((r) => r.id === input.targetId);
    if (!rep) throw new Error('Laporan yang dilaporkan tidak ditemukan.');
    targetLabel = `${rep.type === 'lost' ? 'Hilang' : 'Temuan'}: ${rep.itemName}`;
  } else {
    const conv = db.conversations.find((c) => c.id === input.targetId);
    if (!conv || (conv.initiatorId !== user.id && conv.reportAuthorId !== user.id)) {
      throw new Error('Anda hanya dapat melaporkan percakapan yang Anda ikuti.');
    }
    targetLabel = `Chat: ${conv.reportTitle} (${conv.initiatorName} & ${conv.reportAuthorName})`;
  }

  const ticket: AbuseReport = {
    id: generateId('ab'),
    reporterId: user.id,
    reporterName: user.fullName,
    targetType: input.targetType,
    targetId: input.targetId,
    targetLabel,
    reason,
    details,
    status: 'open',
    createdAt: new Date().toISOString(),
    reviewedBy: null,
    reviewedAt: null,
  };

  db.abuseReports.unshift(ticket);
  saveDb(db, { type: 'abuse' });
  return ticket;
}

export function getAdminOverview(): {
  users: PublicUser[];
  reports: ItemReport[];
  abuseReports: AbuseReport[];
} {
  const db = loadDb();
  requireAdminUser(db);

  return {
    users: db.users
      .map(toPublicUser)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    reports: db.reports
      .map((r) => hydrateReport(db, r))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    abuseReports: [...db.abuseReports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
  };
}

export function adminUpdateUser(
  targetId: string,
  patch: { isActive?: boolean; role?: UserRole }
): PublicUser {
  const db = loadDb();
  const admin = requireAdminUser(db);
  const target = db.users.find((u) => u.id === targetId);
  if (!target) throw new Error('Pengguna tidak ditemukan.');

  if (typeof patch.isActive === 'boolean') {
    if (target.id === admin.id && !patch.isActive) {
      throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri.');
    }
    target.isActive = patch.isActive;
  }
  if (patch.role === 'admin' || patch.role === 'user') {
    if (target.id === admin.id && patch.role === 'user') {
      throw new Error('Anda tidak dapat menurunkan peran admin Anda sendiri.');
    }
    target.role = patch.role;
  }

  saveDb(db, { type: 'admin_users' });
  return toPublicUser(target);
}

export function adminInspectAbuseConversation(ticketId: string): {
  ticket: AbuseReport;
  messages: ChatMessage[];
} {
  const db = loadDb();
  const admin = requireAdminUser(db);
  const ticket = db.abuseReports.find((a) => a.id === ticketId);
  if (!ticket) throw new Error('Laporan penyalahgunaan tidak ditemukan.');
  if (ticket.targetType !== 'conversation') {
    throw new Error('Tiket ini bukan laporan penyalahgunaan percakapan.');
  }

  const conv = db.conversations.find((c) => c.id === ticket.targetId);
  if (!conv) throw new Error('Percakapan terkait tidak ditemukan.');

  const messages = db.messages
    .filter((m) => m.conversationId === conv.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  if (ticket.status === 'open') {
    ticket.status = 'reviewed';
    ticket.reviewedBy = admin.fullName;
    ticket.reviewedAt = new Date().toISOString();
    saveDb(db);
  }

  return { ticket, messages };
}

export function adminUpdateAbuseStatus(ticketId: string, status: AbuseStatus): AbuseReport {
  const db = loadDb();
  const admin = requireAdminUser(db);
  const ticket = db.abuseReports.find((a) => a.id === ticketId);
  if (!ticket) throw new Error('Tiket tidak ditemukan.');

  ticket.status = status;
  ticket.reviewedBy = admin.fullName;
  ticket.reviewedAt = new Date().toISOString();
  saveDb(db, { type: 'abuse' });
  return ticket;
}
