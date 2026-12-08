import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile, { SheetData } from 'write-excel-file/browser';
import {
  ClassRoomMaster,
  Jenjang,
  StudentGradeRecord,
  SubjectMaster,
  TeacherAllocation,
} from '../types/kurismart';

export interface ParsedTeacherImportRow {
  name: string;
  nip: string;
  email: string;
  phone: string;
  roleType: TeacherAllocation['roleType'];
  subjects: string[];
  rombelList: string[];
  teachingHours: number;
  additionalDuty: string;
  additionalHours: number;
  valid: boolean;
  error?: string;
}

export interface ParsedSubjectImportRow {
  code: string;
  name: string;
  category: SubjectMaster['category'];
  jpPerWeek: number;
  kktp: number;
  valid: boolean;
  error?: string;
}

export interface ParsedClassroomImportRow {
  name: string;
  gradeLevel: string;
  homeroomTeacher: string;
  studentCount: number;
  roomCode: string;
  action: 'TAMBAH' | 'HAPUS';
  valid: boolean;
  error?: string;
}

async function readTabularFile(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv')) {
    const text = await file.text();
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
  }
  const rows = await readSheet(file);
  return rows.map((row) => row.map((cell) => String(cell ?? '').trim()));
}

function normalizeTeacherRoleType(
  raw: string,
  jenjang: Jenjang
): TeacherAllocation['roleType'] {
  const val = raw.trim().toLowerCase();
  if (val.includes('kelas')) return 'Guru Kelas';
  if (val.includes('pilihan')) return 'Guru Mapel Pilihan';
  if (val.includes('mapel')) return 'Guru Mapel';
  return jenjang === 'SD' ? 'Guru Kelas' : 'Guru Mapel';
}

function normalizeSubjectCategory(
  raw: string,
  jenjang: Jenjang
): SubjectMaster['category'] {
  const val = raw.trim().toLowerCase();
  if (val.includes('kelas') || val.includes('tematik')) return 'Guru Kelas / Tematik';
  if (val.includes('pilihan') || val.includes('fase f')) return 'Mapel Pilihan Fase F';
  if (val.includes('lokal') || val.includes('mulok')) return 'Muatan Lokal';
  if (val.includes('wajib')) return 'Mapel Wajib';
  return jenjang === 'SD' ? 'Guru Kelas / Tematik' : 'Mapel Wajib';
}

export async function downloadTeachersTemplateExcel(jenjang: Jenjang): Promise<void> {
  const sampleRole =
    jenjang === 'SD' ? 'Guru Kelas' : jenjang === 'SMA' ? 'Guru Mapel Pilihan' : 'Guru Mapel';
  const sampleSubject =
    jenjang === 'SD'
      ? 'Tematik Guru Kelas, Matematika'
      : jenjang === 'SMP'
      ? 'Matematika'
      : 'Fisika, Matematika Tingkat Lanjut';
  const sampleRombel =
    jenjang === 'SD' ? '4A' : jenjang === 'SMP' ? '8A, 8B' : '11-F1, 12-F1';

  const schema: SheetData = [
    [
      { value: 'Nama Lengkap & Gelar', fontWeight: 'bold' },
      { value: 'NIP / NUPTK', fontWeight: 'bold' },
      { value: 'Email Dinas', fontWeight: 'bold' },
      { value: 'No. HP / WhatsApp', fontWeight: 'bold' },
      { value: 'Jenis Peran (Guru Kelas / Guru Mapel / Guru Mapel Pilihan)', fontWeight: 'bold' },
      { value: 'Mata Pelajaran (pisahkan koma)', fontWeight: 'bold' },
      { value: 'Rombel (pisahkan koma)', fontWeight: 'bold' },
      { value: 'JP Tatap Muka', fontWeight: 'bold' },
      { value: 'Tugas Tambahan', fontWeight: 'bold' },
      { value: 'JP Tugas Tambahan', fontWeight: 'bold' },
    ],
    [
      { value: 'Budi Hartono, M.Pd.' },
      { value: '198504102010011005' },
      { value: 'budi.hartono@sekolah.sch.id' },
      { value: '081234567890' },
      { value: sampleRole },
      { value: sampleSubject },
      { value: sampleRombel },
      { value: 24 },
      { value: 'Wali Kelas' },
      { value: 2 },
    ],
  ];

  await writeXlsxFile(schema, {
    sheet: `Template Guru ${jenjang}`,
  }).toFile(`Template_Master_Guru_${jenjang}_KuriSmart.xlsx`);
}

export async function exportTeachersToExcel(
  teachers: TeacherAllocation[],
  jenjang: Jenjang
): Promise<void> {
  const headerRow = [
    { value: 'Nama Lengkap & Gelar', fontWeight: 'bold' as const },
    { value: 'NIP / NUPTK', fontWeight: 'bold' as const },
    { value: 'Email Dinas', fontWeight: 'bold' as const },
    { value: 'No. HP', fontWeight: 'bold' as const },
    { value: 'Jenis Peran', fontWeight: 'bold' as const },
    { value: 'Mata Pelajaran', fontWeight: 'bold' as const },
    { value: 'Rombel', fontWeight: 'bold' as const },
    { value: 'JP Tatap Muka', fontWeight: 'bold' as const },
    { value: 'Tugas Tambahan', fontWeight: 'bold' as const },
    { value: 'JP Tugas Tambahan', fontWeight: 'bold' as const },
    { value: 'Total JTM', fontWeight: 'bold' as const },
  ];

  const dataRows = teachers.map((t) => [
    { value: t.name },
    { value: t.nip },
    { value: t.email || '' },
    { value: t.phone || '' },
    { value: t.roleType },
    { value: t.subjects.join(', ') },
    { value: t.rombelList.join(', ') },
    { value: t.teachingHours },
    { value: t.additionalDuty },
    { value: t.additionalHours },
    { value: t.teachingHours + t.additionalHours },
  ]);

  const sheetData: SheetData = [headerRow, ...dataRows];

  await writeXlsxFile(sheetData, {
    sheet: `Master Guru ${jenjang}`,
  }).toFile(`Master_Guru_${jenjang}_KuriSmart.xlsx`);
}

export async function parseTeachersExcelFile(
  file: File,
  jenjang: Jenjang
): Promise<ParsedTeacherImportRow[]> {
  const rawRows = await readTabularFile(file);
  if (rawRows.length <= 1) return [];

  return rawRows.slice(1).map((cols) => {
    const name = cols[0] || '';
    const nip = cols[1] || '-';
    const email = cols[2] || '';
    const phone = cols[3] || '';
    const roleType = normalizeTeacherRoleType(cols[4] || '', jenjang);
    const subjects = (cols[5] || '')
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const rombelList = (cols[6] || '')
      .split(/[,;]/)
      .map((r) => r.trim())
      .filter(Boolean);
    const teachingHours = Math.max(0, Number(cols[7]) || 0);
    const additionalDuty = cols[8] || 'Tidak Ada';
    const additionalHours = Math.max(0, Number(cols[9]) || 0);

    const errors: string[] = [];
    if (name.length < 2) errors.push('Nama guru minimal 2 karakter');
    if (subjects.length === 0) errors.push('Minimal 1 mata pelajaran');

    return {
      name,
      nip,
      email,
      phone,
      roleType,
      subjects: subjects.length > 0 ? subjects : ['Umum'],
      rombelList: rombelList.length > 0 ? rombelList : ['-'],
      teachingHours,
      additionalDuty,
      additionalHours,
      valid: errors.length === 0,
      error: errors.join('; '),
    };
  });
}

export async function downloadSubjectsTemplateExcel(jenjang: Jenjang): Promise<void> {
  const sampleCat =
    jenjang === 'SD'
      ? 'Guru Kelas / Tematik'
      : jenjang === 'SMA'
      ? 'Mapel Pilihan Fase F'
      : 'Mapel Wajib';

  const schema: SheetData = [
    [
      { value: 'Kode Mapel', fontWeight: 'bold' },
      { value: 'Nama Mata Pelajaran', fontWeight: 'bold' },
      {
        value:
          'Kategori (Guru Kelas / Tematik | Mapel Wajib | Mapel Pilihan Fase F | Muatan Lokal)',
        fontWeight: 'bold',
      },
      { value: 'Alokasi JP / Minggu', fontWeight: 'bold' },
      { value: 'KKTP (50-100)', fontWeight: 'bold' },
    ],
    [
      { value: jenjang === 'SD' ? 'IND-SD' : jenjang === 'SMP' ? 'PRA-SMP' : 'AST-P' },
      {
        value:
          jenjang === 'SD'
            ? 'Bahasa Daerah'
            : jenjang === 'SMP'
            ? 'Prakarya & Kewirausahaan'
            : 'Antropologi',
      },
      { value: sampleCat },
      { value: 4 },
      { value: 78 },
    ],
  ];

  await writeXlsxFile(schema, {
    sheet: `Template Mapel ${jenjang}`,
  }).toFile(`Template_Mata_Pelajaran_${jenjang}_KuriSmart.xlsx`);
}

export async function exportSubjectsToExcel(
  subjects: SubjectMaster[],
  jenjang: Jenjang
): Promise<void> {
  const headerRow = [
    { value: 'Kode Mapel', fontWeight: 'bold' as const },
    { value: 'Nama Mata Pelajaran', fontWeight: 'bold' as const },
    { value: 'Kategori Kurikulum', fontWeight: 'bold' as const },
    { value: 'Alokasi JP / Minggu', fontWeight: 'bold' as const },
    { value: 'KKTP', fontWeight: 'bold' as const },
  ];

  const dataRows = subjects.map((s) => [
    { value: s.code },
    { value: s.name },
    { value: s.category },
    { value: s.jpPerWeek },
    { value: s.kktp },
  ]);

  const sheetData: SheetData = [headerRow, ...dataRows];

  await writeXlsxFile(sheetData, {
    sheet: `Master Mapel ${jenjang}`,
  }).toFile(`Master_Mata_Pelajaran_${jenjang}_KuriSmart.xlsx`);
}

export async function parseSubjectsExcelFile(
  file: File,
  jenjang: Jenjang
): Promise<ParsedSubjectImportRow[]> {
  const rawRows = await readTabularFile(file);
  if (rawRows.length <= 1) return [];

  return rawRows.slice(1).map((cols) => {
    const code = (cols[0] || '').toUpperCase();
    const name = cols[1] || '';
    const category = normalizeSubjectCategory(cols[2] || '', jenjang);
    const jpPerWeek = Math.min(24, Math.max(1, Number(cols[3]) || 2));
    const kktp = Math.min(100, Math.max(50, Number(cols[4]) || 75));

    const errors: string[] = [];
    if (code.length < 2) errors.push('Kode mapel minimal 2 karakter');
    if (name.length < 2) errors.push('Nama mapel minimal 2 karakter');

    return {
      code,
      name,
      category,
      jpPerWeek,
      kktp,
      valid: errors.length === 0,
      error: errors.join('; '),
    };
  });
}

export async function downloadClassroomsTemplateExcel(jenjang: Jenjang): Promise<void> {
  const sampleGrade =
    jenjang === 'SD' ? 'Kelas 1' : jenjang === 'SMP' ? 'Kelas VII' : 'Kelas X';
  const sampleClass1 = jenjang === 'SD' ? '1A' : jenjang === 'SMP' ? '7A' : 'X-1';
  const sampleClass2 = jenjang === 'SD' ? '1B' : jenjang === 'SMP' ? '7B' : 'X-2';

  const schema: SheetData = [
    [
      { value: 'Nama Kelas / Rombel', fontWeight: 'bold' },
      { value: 'Tingkat', fontWeight: 'bold' },
      { value: 'Wali Kelas', fontWeight: 'bold' },
      { value: 'Jumlah Siswa', fontWeight: 'bold' },
      { value: 'Kode Ruang', fontWeight: 'bold' },
      { value: 'Aksi (TAMBAH / HAPUS)', fontWeight: 'bold' },
    ],
    [
      { value: sampleClass1 },
      { value: sampleGrade },
      { value: 'Nama Wali Kelas' },
      { value: 32 },
      { value: `R.${sampleClass1}` },
      { value: 'TAMBAH' },
    ],
    [
      { value: sampleClass2 },
      { value: sampleGrade },
      { value: '-' },
      { value: 30 },
      { value: `R.${sampleClass2}` },
      { value: 'HAPUS' },
    ],
  ];

  await writeXlsxFile(schema, {
    sheet: `Template Kelas ${jenjang}`,
  }).toFile(`Template_Kelas_Rombel_${jenjang}_KuriSmart.xlsx`);
}

export async function exportClassroomsToExcel(
  classrooms: ClassRoomMaster[],
  jenjang: Jenjang
): Promise<void> {
  const headerRow = [
    { value: 'Nama Kelas / Rombel', fontWeight: 'bold' as const },
    { value: 'Tingkat', fontWeight: 'bold' as const },
    { value: 'Wali Kelas', fontWeight: 'bold' as const },
    { value: 'Jumlah Siswa', fontWeight: 'bold' as const },
    { value: 'Kode Ruang', fontWeight: 'bold' as const },
    { value: 'Aksi (TAMBAH / HAPUS)', fontWeight: 'bold' as const },
  ];

  const dataRows = classrooms.map((c) => [
    { value: c.name },
    { value: c.gradeLevel },
    { value: c.homeroomTeacher || '-' },
    { value: c.studentCount },
    { value: c.roomCode || `R.${c.name}` },
    { value: 'TAMBAH' },
  ]);

  const sheetData: SheetData = [headerRow, ...dataRows];

  await writeXlsxFile(sheetData, {
    sheet: `Master Kelas ${jenjang}`,
  }).toFile(`Master_Kelas_Rombel_${jenjang}_KuriSmart.xlsx`);
}

export async function parseClassroomsExcelFile(
  file: File,
  jenjang: Jenjang,
  mode: 'AUTO' | 'TAMBAH' | 'HAPUS' = 'AUTO'
): Promise<ParsedClassroomImportRow[]> {
  const rawRows = await readTabularFile(file);
  if (rawRows.length <= 1) return [];

  const defaultGrade =
    jenjang === 'SD' ? 'Kelas 1' : jenjang === 'SMP' ? 'Kelas VII' : 'Kelas X';

  return rawRows.slice(1).map((cols) => {
    const name = (cols[0] || '').trim();
    const gradeLevel = (cols[1] || defaultGrade).trim();
    const homeroomTeacher = (cols[2] || '-').trim();
    const studentCount = Math.max(0, Number(cols[3]) || 30);
    const roomCode = (cols[4] || (name ? `R.${name}` : '-')).trim();
    const rawAction = (cols[5] || '').trim().toUpperCase();

    const action: 'TAMBAH' | 'HAPUS' =
      mode === 'TAMBAH'
        ? 'TAMBAH'
        : mode === 'HAPUS'
        ? 'HAPUS'
        : rawAction === 'HAPUS' || rawAction === 'DELETE' || rawAction === 'REMOVE'
        ? 'HAPUS'
        : 'TAMBAH';

    const errors: string[] = [];
    if (!name || name.length < 1) errors.push('Nama kelas / rombel wajib diisi');

    return {
      name,
      gradeLevel,
      homeroomTeacher,
      studentCount,
      roomCode,
      action,
      valid: errors.length === 0,
      error: errors.join('; '),
    };
  });
}

export interface ParsedStudentGradeImportRow {
  nisn: string;
  studentName: string;
  className: string;
  semester: 'Ganjil' | 'Genap';
  subject: string;
  teacherName: string;
  formativeScore: number;
  atsScore: number;
  aasScore: number;
  finalScore: number;
  kktp: number;
  valid: boolean;
  error?: string;
}

export function computeFinalStudentScore(
  formative: number,
  ats: number,
  aas: number
): number {
  const f = Math.min(100, Math.max(0, Number(formative) || 0));
  const t = Math.min(100, Math.max(0, Number(ats) || 0));
  const a = Math.min(100, Math.max(0, Number(aas) || 0));
  return Math.round((f * 0.4 + t * 0.25 + a * 0.35) * 10) / 10;
}

export async function downloadStudentGradesTemplateExcel(
  jenjang: Jenjang,
  semester: 'Ganjil' | 'Genap'
): Promise<void> {
  const sampleClass = jenjang === 'SD' ? '4A' : jenjang === 'SMP' ? '8A' : 'XI-F1';
  const sampleSubject = jenjang === 'SD' ? 'Matematika' : jenjang === 'SMP' ? 'IPA' : 'Fisika';

  const schema: SheetData = [
    [
      { value: 'NIS / NISN', fontWeight: 'bold' },
      { value: 'Nama Siswa', fontWeight: 'bold' },
      { value: 'Kelas / Rombel', fontWeight: 'bold' },
      { value: 'Semester (Ganjil / Genap)', fontWeight: 'bold' },
      { value: 'Mata Pelajaran', fontWeight: 'bold' },
      { value: 'Guru Pengampu', fontWeight: 'bold' },
      { value: 'Nilai Formatif (0-100)', fontWeight: 'bold' },
      { value: 'Nilai ATS (0-100)', fontWeight: 'bold' },
      { value: 'Nilai AAS (0-100)', fontWeight: 'bold' },
      { value: 'KKTP (50-100)', fontWeight: 'bold' },
    ],
    [
      { value: '0081234501' },
      { value: 'Ahmad Fauzan' },
      { value: sampleClass },
      { value: semester },
      { value: sampleSubject },
      { value: 'Budi Hartono, M.Pd.' },
      { value: 86 },
      { value: 82 },
      { value: 88 },
      { value: 78 },
    ],
    [
      { value: '0081234502' },
      { value: 'Siti Aisyah Putri' },
      { value: sampleClass },
      { value: semester },
      { value: sampleSubject },
      { value: 'Budi Hartono, M.Pd.' },
      { value: 72 },
      { value: 70 },
      { value: 74 },
      { value: 78 },
    ],
  ];

  await writeXlsxFile(schema, {
    sheet: `Template Nilai ${jenjang}`,
  }).toFile(`Template_Nilai_Siswa_${jenjang}_${semester}_KuriSmart.xlsx`);
}

export async function exportStudentGradesToExcel(
  grades: StudentGradeRecord[],
  jenjang: Jenjang,
  semesterLabel: string
): Promise<void> {
  const headerRow = [
    { value: 'NIS / NISN', fontWeight: 'bold' as const },
    { value: 'Nama Siswa', fontWeight: 'bold' as const },
    { value: 'Kelas / Rombel', fontWeight: 'bold' as const },
    { value: 'Semester', fontWeight: 'bold' as const },
    { value: 'Mata Pelajaran', fontWeight: 'bold' as const },
    { value: 'Guru Pengampu', fontWeight: 'bold' as const },
    { value: 'Formatif', fontWeight: 'bold' as const },
    { value: 'ATS', fontWeight: 'bold' as const },
    { value: 'AAS', fontWeight: 'bold' as const },
    { value: 'Nilai Akhir', fontWeight: 'bold' as const },
    { value: 'KKTP', fontWeight: 'bold' as const },
    { value: 'Status Ketuntasan', fontWeight: 'bold' as const },
  ];

  const dataRows = grades.map((g) => [
    { value: g.nisn },
    { value: g.studentName },
    { value: g.className },
    { value: g.semester },
    { value: g.subject },
    { value: g.teacherName },
    { value: g.formativeScore },
    { value: g.atsScore },
    { value: g.aasScore },
    { value: g.finalScore },
    { value: g.kktp },
    { value: g.finalScore >= g.kktp ? 'Tuntas' : 'Remedial' },
  ]);

  const sheetData: SheetData = [headerRow, ...dataRows];

  await writeXlsxFile(sheetData, {
    sheet: `Analisis Nilai ${jenjang}`,
  }).toFile(`Rekap_Analisis_Nilai_${jenjang}_${semesterLabel}_KuriSmart.xlsx`);
}

export async function parseStudentGradesExcelFile(
  file: File,
  defaultSemester: 'Ganjil' | 'Genap'
): Promise<ParsedStudentGradeImportRow[]> {
  const rawRows = await readTabularFile(file);
  if (rawRows.length <= 1) return [];

  return rawRows.slice(1).map((cols) => {
    const nisn = (cols[0] || '-').trim();
    const studentName = (cols[1] || '').trim();
    const className = (cols[2] || '').trim();
    const rawSem = (cols[3] || defaultSemester).trim().toLowerCase();
    const semester: 'Ganjil' | 'Genap' = rawSem.includes('genap') ? 'Genap' : 'Ganjil';
    const subject = (cols[4] || '').trim();
    const teacherName = (cols[5] || 'Guru Pengampu').trim();
    const formativeScore = Math.min(100, Math.max(0, Number(cols[6]) || 0));
    const atsScore = Math.min(100, Math.max(0, Number(cols[7]) || 0));
    const aasScore = Math.min(100, Math.max(0, Number(cols[8]) || 0));
    const kktp = Math.min(100, Math.max(50, Number(cols[9]) || 75));
    const finalScore = computeFinalStudentScore(formativeScore, atsScore, aasScore);

    const errors: string[] = [];
    if (studentName.length < 2) errors.push('Nama siswa wajib diisi');
    if (!className) errors.push('Kelas/rombel wajib diisi');
    if (!subject) errors.push('Mata pelajaran wajib diisi');

    return {
      nisn,
      studentName,
      className,
      semester,
      subject,
      teacherName,
      formativeScore,
      atsScore,
      aasScore,
      finalScore,
      kktp,
      valid: errors.length === 0,
      error: errors.join('; '),
    };
  });
}

