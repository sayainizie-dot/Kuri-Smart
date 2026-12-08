import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile, { SheetData } from 'write-excel-file/browser';
import { UserAccount, UserRole } from '../types/kurismart';

export interface ParsedAccountImportRow {
  name: string;
  username: string;
  nip: string;
  role: UserRole;
  password: string;
  active: boolean;
  valid: boolean;
  error?: string;
}

export function normalizeRoleValue(raw: string): UserRole | null {
  const val = raw.trim().toLowerCase();
  if (val === 'guru' || val === 'viewer' || val === 'guru (viewer)') return 'guru';
  if (val === 'kepsek' || val === 'kepala sekolah') return 'kepsek';
  if (
    val === 'staff_kurikulum' ||
    val === 'admin' ||
    val === 'staff kurikulum' ||
    val === 'staff kurikulum (admin)'
  ) {
    return 'staff_kurikulum';
  }
  if (
    val === 'wakasek' ||
    val === 'super admin' ||
    val === 'superadmin' ||
    val === 'wakasek kurikulum'
  ) {
    return 'wakasek';
  }
  return null;
}

export async function downloadAccountsTemplateExcel(): Promise<void> {
  const schema: SheetData = [
    [
      { value: 'Nama Lengkap', fontWeight: 'bold' },
      { value: 'Username / Email', fontWeight: 'bold' },
      { value: 'NIP', fontWeight: 'bold' },
      { value: 'Role (guru / kepsek / staff_kurikulum / wakasek)', fontWeight: 'bold' },
      { value: 'Kata Sandi Awal (Min 6 Karakter)', fontWeight: 'bold' },
      { value: 'Status (Aktif / Nonaktif)', fontWeight: 'bold' },
    ],
    [
      { value: 'Rina Kusuma, M.Si.' },
      { value: 'rina.kusuma@sekolah.sch.id' },
      { value: '198409052009022005' },
      { value: 'guru' },
      { value: 'Guru123!' },
      { value: 'Aktif' },
    ],
    [
      { value: 'Dra. Sri Mulyani, M.Pd.' },
      { value: 'kepsek@sekolah.sch.id' },
      { value: '197205141998022001' },
      { value: 'kepsek' },
      { value: 'Kepsek123!' },
      { value: 'Aktif' },
    ],
    [
      { value: 'Maya Indriani, S.Pd.' },
      { value: 'staff.kurikulum@sekolah.sch.id' },
      { value: '199111292019032008' },
      { value: 'staff_kurikulum' },
      { value: 'AdminKur123!' },
      { value: 'Aktif' },
    ],
  ];

  await writeXlsxFile(schema, {
    sheet: 'Template Akun',
  }).toFile('Template_Import_Akun_KuriSmart.xlsx');
}

export async function exportAccountsToExcel(accounts: UserAccount[]): Promise<void> {
  const headerRow = [
    { value: 'ID Akun', fontWeight: 'bold' as const },
    { value: 'Nama Lengkap', fontWeight: 'bold' as const },
    { value: 'Username / Email', fontWeight: 'bold' as const },
    { value: 'NIP', fontWeight: 'bold' as const },
    { value: 'Role', fontWeight: 'bold' as const },
    { value: 'Status', fontWeight: 'bold' as const },
    { value: 'Tanggal Terdaftar', fontWeight: 'bold' as const },
  ];

  const dataRows = accounts.map((acc) => [
    { value: acc.id },
    { value: acc.name },
    { value: acc.username },
    { value: acc.nip },
    { value: acc.role },
    { value: acc.active ? 'Aktif' : 'Nonaktif' },
    { value: acc.createdAt },
  ]);

  const sheetData: SheetData = [headerRow, ...dataRows];

  await writeXlsxFile(sheetData, {
    sheet: 'Daftar Akun',
  }).toFile('Daftar_Akun_KuriSmart.xlsx');
}

export async function parseAccountsExcelFile(file: File): Promise<ParsedAccountImportRow[]> {
  const lower = file.name.toLowerCase();
  let rawRows: string[][] = [];

  if (lower.endsWith('.csv')) {
    const text = await file.text();
    rawRows = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) =>
        line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''))
      );
  } else {
    const rows = await readSheet(file);
    rawRows = rows.map((row) => row.map((cell) => String(cell ?? '').trim()));
  }

  if (rawRows.length <= 1) {
    return [];
  }

  // Skip header row (index 0)
  return rawRows.slice(1).map((cols) => {
    const name = cols[0] || '';
    const username = (cols[1] || '').toLowerCase();
    const nip = cols[2] || '-';
    const roleRaw = cols[3] || '';
    const password = cols[4] || '';
    const statusRaw = (cols[5] || 'Aktif').toLowerCase();

    const parsedRole = normalizeRoleValue(roleRaw);
    const active = statusRaw !== 'nonaktif' && statusRaw !== 'inactive' && statusRaw !== 'false';

    const errors: string[] = [];
    if (name.length < 2) errors.push('Nama minimal 2 karakter');
    if (username.length < 3) errors.push('Username/email minimal 3 karakter');
    if (!parsedRole) errors.push(`Role "${roleRaw}" tidak dikenali`);
    if (password.length < 6) errors.push('Sandi minimal 6 karakter');

    return {
      name,
      username,
      nip,
      role: parsedRole || 'guru',
      password,
      active,
      valid: errors.length === 0,
      error: errors.join('; '),
    };
  });
}
