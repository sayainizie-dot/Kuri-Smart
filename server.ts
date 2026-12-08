import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const SETTINGS_FILE = path.resolve(DATA_DIR, 'school_settings.json');
const BACKUPS_FILE = path.resolve(DATA_DIR, 'backups.json');

type RoleKey = 'wakasek' | 'staff_kurikulum' | 'kepsek' | 'guru';
type JenjangKey = 'SD' | 'SMP' | 'SMA';

interface StoredAccount {
  id: string;
  name: string;
  username: string;
  nip: string;
  role: RoleKey;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

interface SchoolSettings {
  jenjang: JenjangKey;
  schoolName: string;
  npsn: string;
  accreditation: 'A' | 'B' | 'C';
  address: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  logoDataUrl: string;
  loginWallpaperDataUrl?: string;
  principalName: string;
  principalNip: string;
  principalEmail: string;
  driveFolderPerangkatId?: string;
  driveFolderPerangkatName?: string;
  driveFolderSoalId?: string;
  driveFolderSoalName?: string;
  driveFolderProjekId?: string;
  driveFolderProjekName?: string;
}

const DEFAULT_SETTINGS: SchoolSettings = {
  jenjang: 'SMA',
  schoolName: 'SMA Negeri 8 Cendekia',
  npsn: '20108841',
  accreditation: 'A',
  address: 'Jl. Pendidikan Nusantara No. 13, Jakarta',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  logoDataUrl: '',
  loginWallpaperDataUrl: '',
  principalName: 'Dra. Sri Mulyani, M.Pd.',
  principalNip: '197205141998022001',
  principalEmail: 'kepsek@sman8cendekia.sch.id',
  driveFolderPerangkatId: '',
  driveFolderPerangkatName: 'Perangkat Ajar KuriSmart',
  driveFolderSoalId: '',
  driveFolderSoalName: 'Bank Soal Asesmen KuriSmart',
  driveFolderProjekId: '',
  driveFolderProjekName: 'Projek Kokurikuler KuriSmart',
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAccounts(): StoredAccount[] {
  ensureDataDir();
  if (!fs.existsSync(ACCOUNTS_FILE)) return [];
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  ensureDataDir();
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), 'utf8');
}

function readSettings(): SchoolSettings {
  ensureDataDir();
  if (!fs.existsSync(SETTINGS_FILE)) return DEFAULT_SETTINGS;
  try {
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeSettings(settings: SchoolSettings): void {
  ensureDataDir();
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
}

interface StoredBackupSnapshot {
  id: string;
  label: string;
  reason: 'manual' | 'academic_year_change' | 'pre_restore';
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  createdAt: string;
  createdBy: string;
  stats: Record<string, number>;
  data: Record<string, unknown>;
}

function readBackups(): StoredBackupSnapshot[] {
  ensureDataDir();
  if (!fs.existsSync(BACKUPS_FILE)) return [];
  try {
    const raw = fs.readFileSync(BACKUPS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBackups(backups: StoredBackupSnapshot[]): void {
  ensureDataDir();
  fs.writeFileSync(BACKUPS_FILE, JSON.stringify(backups.slice(0, 30), null, 2), 'utf8');
}

function summarizeBackup(b: StoredBackupSnapshot) {
  return {
    id: b.id,
    label: b.label,
    reason: b.reason,
    academicYear: b.academicYear,
    semester: b.semester,
    createdAt: b.createdAt,
    createdBy: b.createdBy,
    stats: b.stats,
  };
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SessionPayload {
  id: string;
  name: string;
  username: string;
  nip: string;
  role: RoleKey;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeAccount(acc: StoredAccount) {
  return {
    id: acc.id,
    name: acc.name,
    username: acc.username,
    nip: acc.nip,
    role: acc.role,
    active: acc.active,
    createdAt: acc.createdAt,
  };
}

function isValidRole(val: unknown): val is RoleKey {
  return val === 'wakasek' || val === 'staff_kurikulum' || val === 'kepsek' || val === 'guru';
}

function isSafeLogoUrl(url: string, maxLen = 750_000): boolean {
  if (!url) return true;
  if (url.length > maxLen) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(url);
}

function extractBearerUser(req: express.Request): SessionPayload | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.slice(7).trim());
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Auth bootstrap status
  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const accounts = readAccounts();
    const hasSuperAdmin = accounts.some((a) => a.role === 'wakasek' && a.active);
    const envPasscodeConfigured = Boolean(
      process.env.SUPER_ADMIN_PASSCODE && process.env.SUPER_ADMIN_PASSCODE.trim().length > 0
    );
    res.json({
      needsBootstrap: !hasSuperAdmin && !envPasscodeConfigured,
      envPasscodeConfigured,
      totalAccounts: accounts.length,
      schoolSettings: readSettings(),
    });
  });

  // One-time Super Admin claim when unconfigured
  app.post('/api/auth/bootstrap', (req, res) => {
    const envPasscode = (process.env.SUPER_ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(403).json({
        error: 'Aktivasi otomatis dikunci karena SUPER_ADMIN_PASSCODE sudah dikonfigurasi di server.',
      });
      return;
    }

    const accounts = readAccounts();
    if (accounts.some((a) => a.role === 'wakasek' && a.active)) {
      res.status(409).json({
        error: 'Akun Super Admin (Wakasek Kurikulum) sudah terdaftar. Silakan masuk melalui formulir login.',
      });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const nip = String(req.body?.nip || '').trim();
    const password = String(req.body?.password || '');

    if (name.length < 2 || username.length < 3 || password.length < 6) {
      res.status(400).json({
        error: 'Nama minimal 2 karakter, username/email minimal 3 karakter, dan kata sandi minimal 6 karakter.',
      });
      return;
    }

    const newSuperAdmin: StoredAccount = {
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 120),
      username: username.slice(0, 120),
      nip: nip.slice(0, 40) || '197906112005011008',
      role: 'wakasek',
      passwordHash: hashPassword(password),
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    writeAccounts([newSuperAdmin, ...accounts]);

    const token = signToken({
      id: newSuperAdmin.id,
      name: newSuperAdmin.name,
      username: newSuperAdmin.username,
      nip: newSuperAdmin.nip,
      role: newSuperAdmin.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.status(201).json({
      token,
      user: sanitizeAccount(newSuperAdmin),
    });
  });

  // Login endpoint
  app.post('/api/auth/login', (req, res) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const selectedRole = req.body?.selectedRole;

    if (!username || !password) {
      res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
      return;
    }

    if (selectedRole !== undefined && !isValidRole(selectedRole)) {
      res.status(400).json({ error: 'Pilihan peran login tidak valid.' });
      return;
    }

    // Check env SUPER_ADMIN_PASSCODE override
    const envPasscode = (process.env.SUPER_ADMIN_PASSCODE || '').trim();
    const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || 'sayainizie@gmail.com')
      .trim()
      .toLowerCase();
    if (
      envPasscode.length > 0 &&
      (username === superAdminEmail ||
        username === 'wakasek' ||
        username === 'superadmin' ||
        username === 'admin@kurismart.sch.id') &&
      safeCompareStrings(password, envPasscode)
    ) {
      if (selectedRole && selectedRole !== 'wakasek') {
        res.status(403).json({
          error: 'Peran yang dipilih tidak sesuai dengan akun Super Admin (Wakasek Kurikulum).',
        });
        return;
      }
      const superUser: SessionPayload = {
        id: 'env-superadmin',
        name: 'Wakasek Kurikulum (Super Admin)',
        username,
        nip: '197906112005011008',
        role: 'wakasek',
        exp: Date.now() + 1000 * 60 * 60 * 12,
      };
      res.json({
        token: signToken(superUser),
        user: {
          id: superUser.id,
          name: superUser.name,
          username: superUser.username,
          nip: superUser.nip,
          role: superUser.role,
          active: true,
          createdAt: new Date().toISOString().slice(0, 10),
        },
      });
      return;
    }

    const accounts = readAccounts();
    const matched = accounts.find((a) => a.username.toLowerCase() === username);
    if (!matched || !verifyPassword(password, matched.passwordHash)) {
      res.status(401).json({ error: 'Username/email atau kata sandi tidak sesuai.' });
      return;
    }

    if (!matched.active) {
      res.status(403).json({
        error: 'Akun ini sedang dinonaktifkan. Hubungi Wakasek Kurikulum (Super Admin).',
      });
      return;
    }

    if (selectedRole && matched.role !== selectedRole) {
      res.status(403).json({
        error: `Akun ini terdaftar dengan peran "${matched.role}", bukan "${selectedRole}".`,
      });
      return;
    }

    const token = signToken({
      id: matched.id,
      name: matched.name,
      username: matched.username,
      nip: matched.nip,
      role: matched.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.json({ token, user: sanitizeAccount(matched) });
  });

  // Session inspection
  app.get('/api/auth/me', (req, res) => {
    const session = extractBearerUser(req);
    if (!session) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir.' });
      return;
    }
    res.json({ user: session });
  });

  // Accounts management (Super Admin / Wakasek Kurikulum ONLY)
  app.get('/api/accounts', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || session.role !== 'wakasek') {
      res.status(403).json({ error: 'Hanya Super Admin (Wakasek Kurikulum) yang dapat mengelola daftar akun.' });
      return;
    }
    const accounts = readAccounts();
    res.json({ accounts: accounts.map(sanitizeAccount) });
  });

  app.post('/api/accounts', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || session.role !== 'wakasek') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat mendaftarkan akun baru.' });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const nip = String(req.body?.nip || '').trim();
    const role = req.body?.role;
    const password = String(req.body?.password || '');
    const active = req.body?.active !== false;

    if (name.length < 2 || username.length < 3 || !isValidRole(role) || password.length < 6) {
      res.status(400).json({
        error: 'Data akun tidak lengkap: pastikan nama, username/email, role valid, dan sandi minimal 6 karakter.',
      });
      return;
    }

    const accounts = readAccounts();
    if (accounts.some((a) => a.username.toLowerCase() === username)) {
      res.status(409).json({ error: `Username/email "${username}" sudah terdaftar.` });
      return;
    }

    const created: StoredAccount = {
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 120),
      username: username.slice(0, 120),
      nip: nip.slice(0, 40) || '-',
      role,
      passwordHash: hashPassword(password),
      active,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const next = [created, ...accounts];
    writeAccounts(next);
    res.status(201).json({ account: sanitizeAccount(created) });
  });

  app.post('/api/accounts/import', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || session.role !== 'wakasek') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat melakukan import akun Excel.' });
      return;
    }

    const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rawRows.length === 0 || rawRows.length > 500) {
      res.status(400).json({ error: 'Jumlah baris import harus antara 1 hingga 500 akun.' });
      return;
    }

    const accounts = readAccounts();
    const byUsername = new Map(accounts.map((a) => [a.username.toLowerCase(), a]));
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const raw of rawRows) {
      const name = String(raw?.name || '').trim();
      const username = String(raw?.username || '').trim().toLowerCase();
      const nip = String(raw?.nip || '').trim();
      const role = raw?.role;
      const password = String(raw?.password || '');
      const active = raw?.active !== false;

      if (name.length < 2 || username.length < 3 || !isValidRole(role)) {
        skippedCount += 1;
        continue;
      }

      const existing = byUsername.get(username);
      if (existing) {
        existing.name = name.slice(0, 120);
        existing.nip = nip.slice(0, 40) || existing.nip;
        existing.role = role;
        existing.active = active;
        if (password.length >= 6) {
          existing.passwordHash = hashPassword(password);
        }
        updatedCount += 1;
      } else {
        if (password.length < 6) {
          skippedCount += 1;
          continue;
        }
        const created: StoredAccount = {
          id: `acc-${crypto.randomUUID().slice(0, 8)}`,
          name: name.slice(0, 120),
          username: username.slice(0, 120),
          nip: nip.slice(0, 40) || '-',
          role,
          passwordHash: hashPassword(password),
          active,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        byUsername.set(username, created);
        importedCount += 1;
      }
    }

    const merged = Array.from(byUsername.values());
    writeAccounts(merged);
    res.json({
      importedCount,
      updatedCount,
      skippedCount,
      accounts: merged.map(sanitizeAccount),
    });
  });

  app.patch('/api/accounts/:id', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || session.role !== 'wakasek') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat mengubah akun.' });
      return;
    }

    const targetId = String(req.params.id || '');
    const accounts = readAccounts();
    const idx = accounts.findIndex((a) => a.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    const current = accounts[idx];
    if (req.body?.name && String(req.body.name).trim().length >= 2) {
      current.name = String(req.body.name).trim().slice(0, 120);
    }
    if (req.body?.nip !== undefined) {
      current.nip = String(req.body.nip).trim().slice(0, 40) || '-';
    }
    if (isValidRole(req.body?.role)) {
      current.role = req.body.role;
    }
    if (typeof req.body?.active === 'boolean') {
      if (current.id === session.id && !req.body.active) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }
      current.active = req.body.active;
    }
    if (req.body?.password && String(req.body.password).length >= 6) {
      current.passwordHash = hashPassword(String(req.body.password));
    }

    accounts[idx] = current;
    writeAccounts(accounts);
    res.json({ account: sanitizeAccount(current) });
  });

  app.delete('/api/accounts/:id', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || session.role !== 'wakasek') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat menghapus akun.' });
      return;
    }

    const targetId = String(req.params.id || '');
    if (targetId === session.id) {
      res.status(400).json({ error: 'Akun Super Admin yang sedang aktif tidak dapat dihapus.' });
      return;
    }

    const accounts = readAccounts();
    const next = accounts.filter((a) => a.id !== targetId);
    writeAccounts(next);
    res.json({ deleted: true });
  });

  // School identity settings
  app.get('/api/school-settings', (_req, res) => {
    res.json({ settings: readSettings() });
  });

  app.put('/api/school-settings', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || (session.role !== 'wakasek' && session.role !== 'staff_kurikulum')) {
      res.status(403).json({
        error: 'Hanya Super Admin atau Staff Kurikulum yang dapat mengubah identitas sekolah.',
      });
      return;
    }

    const prev = readSettings();
    const body = req.body || {};
    const nextJenjang: JenjangKey =
      body.jenjang === 'SD' || body.jenjang === 'SMP' || body.jenjang === 'SMA'
        ? body.jenjang
        : prev.jenjang;

    const logoCandidate = typeof body.logoDataUrl === 'string' ? body.logoDataUrl : prev.logoDataUrl;
    if (!isSafeLogoUrl(logoCandidate, 750_000)) {
      res.status(400).json({
        error: 'Format logo harus gambar PNG/JPG/WebP maksimal 500 KB.',
      });
      return;
    }

    const prevWallpaper = prev.loginWallpaperDataUrl || '';
    const wallpaperCandidate =
      typeof body.loginWallpaperDataUrl === 'string'
        ? body.loginWallpaperDataUrl
        : prevWallpaper;
    if (wallpaperCandidate !== prevWallpaper && session.role !== 'wakasek') {
      res.status(403).json({
        error: 'Hanya Superadmin (Wakasek) yang dapat mengganti wallpaper halaman login.',
      });
      return;
    }
    if (!isSafeLogoUrl(wallpaperCandidate, 3_500_000)) {
      res.status(400).json({
        error: 'Format wallpaper login harus gambar PNG/JPG/WebP maksimal 2,5 MB.',
      });
      return;
    }

    const updated: SchoolSettings = {
      jenjang: nextJenjang,
      schoolName: String(body.schoolName || prev.schoolName).trim().slice(0, 160),
      npsn: String(body.npsn || prev.npsn).trim().slice(0, 32),
      accreditation:
        body.accreditation === 'A' || body.accreditation === 'B' || body.accreditation === 'C'
          ? body.accreditation
          : prev.accreditation,
      address: String(body.address || prev.address).trim().slice(0, 240),
      academicYear: String(body.academicYear || prev.academicYear).trim().slice(0, 32),
      semester:
        body.semester === 'Ganjil' || body.semester === 'Genap' ? body.semester : prev.semester,
      logoDataUrl: logoCandidate,
      loginWallpaperDataUrl: wallpaperCandidate,
      principalName: String(body.principalName || prev.principalName).trim().slice(0, 120),
      principalNip: String(body.principalNip || prev.principalNip).trim().slice(0, 40),
      principalEmail: String(body.principalEmail || prev.principalEmail).trim().slice(0, 120),
      driveFolderPerangkatId: String(
        body.driveFolderPerangkatId ?? prev.driveFolderPerangkatId ?? ''
      )
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 120),
      driveFolderPerangkatName: String(
        body.driveFolderPerangkatName ?? prev.driveFolderPerangkatName ?? 'Perangkat Ajar KuriSmart'
      )
        .trim()
        .slice(0, 120),
      driveFolderSoalId: String(body.driveFolderSoalId ?? prev.driveFolderSoalId ?? '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 120),
      driveFolderSoalName: String(
        body.driveFolderSoalName ?? prev.driveFolderSoalName ?? 'Bank Soal Asesmen KuriSmart'
      )
        .trim()
        .slice(0, 120),
      driveFolderProjekId: String(body.driveFolderProjekId ?? prev.driveFolderProjekId ?? '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 120),
      driveFolderProjekName: String(
        body.driveFolderProjekName ?? prev.driveFolderProjekName ?? 'Projek Kokurikuler KuriSmart'
      )
        .trim()
        .slice(0, 120),
    };

    writeSettings(updated);
    res.json({ settings: updated });
  });

  // Persistent Server-Side Backup & Restore (survives cloud / Firebase outages & Academic Year transitions)
  app.get('/api/backups', (req, res) => {
    const session = extractBearerUser(req);
    if (!session) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk mengakses daftar backup.' });
      return;
    }
    const backups = readBackups();
    res.json({ backups: backups.map(summarizeBackup) });
  });

  app.post('/api/backups', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || (session.role !== 'wakasek' && session.role !== 'staff_kurikulum')) {
      res.status(403).json({
        error: 'Hanya Super Admin atau Staff Kurikulum yang dapat membuat backup sistem.',
      });
      return;
    }

    const payloadData = req.body?.data;
    if (!payloadData || typeof payloadData !== 'object' || Array.isArray(payloadData)) {
      res.status(400).json({ error: 'Payload data backup tidak valid.' });
      return;
    }

    const rawReason = req.body?.reason;
    const reason: StoredBackupSnapshot['reason'] =
      rawReason === 'academic_year_change' || rawReason === 'pre_restore' ? rawReason : 'manual';

    const academicYear = String(req.body?.academicYear || '2026/2027').trim().slice(0, 32);
    const semester: 'Ganjil' | 'Genap' = req.body?.semester === 'Genap' ? 'Genap' : 'Ganjil';
    const label =
      String(req.body?.label || '').trim().slice(0, 160) ||
      `Backup ${academicYear} (${semester})`;

    const countArr = (key: string) =>
      Array.isArray((payloadData as Record<string, unknown>)[key])
        ? ((payloadData as Record<string, unknown>)[key] as unknown[]).length
        : 0;

    const snapshot: StoredBackupSnapshot = {
      id: `bkp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      label,
      reason,
      academicYear,
      semester,
      createdAt: new Date().toISOString(),
      createdBy: session.name,
      stats: {
        teachers: countArr('teachers'),
        subjects: countArr('subjects'),
        classrooms: countArr('classrooms'),
        schedules: countArr('schedules'),
        modules: countArr('modules'),
        studentGrades: countArr('studentGrades'),
        projects: countArr('projects'),
        kaldikEvents: countArr('kaldikEvents'),
      },
      data: payloadData as Record<string, unknown>,
    };

    const existing = readBackups();
    writeBackups([snapshot, ...existing]);
    res.status(201).json({ backup: summarizeBackup(snapshot) });
  });

  app.get('/api/backups/:id', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || (session.role !== 'wakasek' && session.role !== 'staff_kurikulum')) {
      res.status(403).json({
        error: 'Hanya Super Admin atau Staff Kurikulum yang dapat mengunduh atau memulihkan snapshot.',
      });
      return;
    }
    const targetId = String(req.params.id || '');
    const found = readBackups().find((b) => b.id === targetId);
    if (!found) {
      res.status(404).json({ error: 'Snapshot backup tidak ditemukan.' });
      return;
    }
    res.json({ snapshot: found });
  });

  app.delete('/api/backups/:id', (req, res) => {
    const session = extractBearerUser(req);
    if (!session || (session.role !== 'wakasek' && session.role !== 'staff_kurikulum')) {
      res.status(403).json({
        error: 'Hanya Super Admin atau Staff Kurikulum yang dapat menghapus snapshot backup.',
      });
      return;
    }
    const targetId = String(req.params.id || '');
    const existing = readBackups();
    const next = existing.filter((b) => b.id !== targetId);
    writeBackups(next);
    res.json({ deleted: true });
  });

  // AI-assisted Automatic Timetable Generator (server-side Gemini API)
  app.post('/api/ai/generate-schedule', async (req, res) => {
    const session = extractBearerUser(req);
    if (!session || (session.role !== 'wakasek' && session.role !== 'staff_kurikulum')) {
      res.status(403).json({
        error: 'Hanya Super Admin (Wakasek) atau Admin (Staff Kurikulum) yang dapat menyusun jadwal otomatis AI.',
      });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(500).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi pada server.',
      });
      return;
    }

    const jenjang = req.body?.jenjang;
    if (jenjang !== 'SD' && jenjang !== 'SMP' && jenjang !== 'SMA') {
      res.status(400).json({ error: 'Jenjang pendidikan harus SD, SMP, atau SMA.' });
      return;
    }

    const classes: string[] = Array.isArray(req.body?.classes)
      ? req.body.classes.map((c: unknown) => String(c || '').trim()).filter(Boolean).slice(0, 20)
      : [];
    const teachers: Array<{
      id: string;
      name: string;
      subjects: string[];
      rombelList: string[];
      teachingHours: number;
    }> = Array.isArray(req.body?.teachers) ? req.body.teachers.slice(0, 40) : [];
    const subjects: Array<{
      name: string;
      jpPerWeek: number;
      category?: string;
    }> = Array.isArray(req.body?.subjects) ? req.body.subjects.slice(0, 40) : [];
    const preferences = String(req.body?.preferences || '').trim().slice(0, 300);

    if (classes.length === 0 || teachers.length === 0) {
      res.status(400).json({
        error: 'Data rombel dan master guru wajib tersedia sebelum menyusun jadwal AI.',
      });
      return;
    }

    const periodTimes: Record<number, string> = {
      1: '07:30 - 08:15',
      2: '08:15 - 09:00',
      3: '09:15 - 10:00',
      4: '10:00 - 10:45',
      5: '10:45 - 11:30',
      6: '12:30 - 13:15',
    };
    const validDays = new Set(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
    const teacherMap = new Map(teachers.map((t) => [t.id, t]));
    const classSet = new Set(classes);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Susun jadwal pelajaran mingguan yang bebas bentrok untuk jenjang ${jenjang}.`,
      `Daftar Rombel/Kelas target: ${classes.join(', ')}.`,
      `Hari aktif: Senin, Selasa, Rabu, Kamis, Jumat. Jam pelajaran per hari: 1 s.d. 6.`,
      `Data Guru (gunakan teacherId dan name persis seperti berikut):`,
      JSON.stringify(teachers),
      `Data Mata Pelajaran:`,
      JSON.stringify(subjects),
      preferences ? `Preferensi tambahan admin: ${preferences}` : '',
      `Aturan WAJIB:`,
      `1. Tidak boleh ada dua slot dengan (day, period, teacherId) yang sama.`,
      `2. Tidak boleh ada dua slot dengan (day, period, className) yang sama.`,
      `3. Pilih teacherId dan subject yang sesuai dengan mapel yang diampu guru tersebut dan rombel yang relevan.`,
      `4. Buat antara 10 hingga 24 slot jadwal yang representatif, merata di Senin-Jumat.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Anda adalah asisten perencana jadwal kurikulum sekolah di Indonesia. Keluarkan hanya JSON sesuai skema tanpa penjelasan tambahan.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              slots: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    period: { type: Type.INTEGER },
                    className: { type: Type.STRING },
                    subject: { type: Type.STRING },
                    teacherId: { type: Type.STRING },
                    room: { type: Type.STRING },
                  },
                  required: ['day', 'period', 'className', 'subject', 'teacherId', 'room'],
                },
              },
              summary: { type: Type.STRING },
            },
            required: ['slots', 'summary'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Respons AI kosong saat menyusun jadwal.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        slots?: Array<{
          day?: string;
          period?: number;
          className?: string;
          subject?: string;
          teacherId?: string;
          room?: string;
        }>;
        summary?: string;
      };

      const rawSlots = Array.isArray(parsed.slots) ? parsed.slots : [];
      const seenTeacherSlot = new Set<string>();
      const seenClassSlot = new Set<string>();
      const validatedSlots: Array<{
        jenjang: JenjangKey;
        day: string;
        period: number;
        timeLabel: string;
        className: string;
        subject: string;
        teacherId: string;
        teacherName: string;
        room: string;
      }> = [];

      for (const s of rawSlots) {
        const day = String(s.day || '').trim();
        const period = Number(s.period);
        const className = String(s.className || '').trim();
        const teacherId = String(s.teacherId || '').trim();
        const subject = String(s.subject || '').trim();
        const room = String(s.room || `R.${className}`).trim() || `R.${className}`;

        if (!validDays.has(day)) continue;
        if (!Number.isInteger(period) || period < 1 || period > 6) continue;
        if (!classSet.has(className)) continue;

        const teacher = teacherMap.get(teacherId);
        if (!teacher) continue;

        const tKey = `${day}-${period}-${teacherId}`;
        const cKey = `${day}-${period}-${className}`;
        if (seenTeacherSlot.has(tKey) || seenClassSlot.has(cKey)) continue;

        seenTeacherSlot.add(tKey);
        seenClassSlot.add(cKey);
        validatedSlots.push({
          jenjang,
          day,
          period,
          timeLabel: periodTimes[period] || '07:30 - 08:15',
          className,
          subject: subject || teacher.subjects[0] || 'Mapel Umum',
          teacherId: teacher.id,
          teacherName: teacher.name,
          room: room.slice(0, 40),
        });
      }

      if (validatedSlots.length === 0) {
        res.status(502).json({
          error: 'AI tidak menghasilkan slot jadwal yang valid. Periksa kelengkapan data guru dan rombel.',
        });
        return;
      }

      res.json({
        slots: validatedSlots,
        summary:
          parsed.summary ||
          `Berhasil menyusun ${validatedSlots.length} slot jadwal bebas bentrok untuk jenjang ${jenjang}.`,
      });
    } catch (err) {
      console.error('AI schedule generation error:', err);
      res.status(502).json({
        error:
          err instanceof Error
            ? `Gagal menyusun jadwal AI: ${err.message}`
            : 'Terjadi kesalahan saat memanggil layanan AI.',
      });
    }
  });

  const httpServer = http.createServer(app);

  // Frontend middleware
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KuriSmart server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
