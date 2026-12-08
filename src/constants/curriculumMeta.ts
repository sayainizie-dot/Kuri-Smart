import { Jenjang } from '../types/kurismart';

export interface JenjangMetaInfo {
  label: string;
  schoolName: string;
  npsn: string;
  totalRombel: number;
  gradeLevels: string[];
  classes: string[];
  curriculumFocus: string;
  subjects: string[];
  electiveSubjects: string[];
}

export const JENJANG_META: Record<Jenjang, JenjangMetaInfo> = {
  SD: {
    label: 'Sekolah Dasar (SD)',
    schoolName: 'SD Negeri Harapan Nusantara',
    npsn: '20104512',
    totalRombel: 12,
    gradeLevels: ['Kelas 1', 'Kelas 2', 'Kelas 3', 'Kelas 4', 'Kelas 5', 'Kelas 6'],
    classes: ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B', '5A', '5B', '6A', '6B'],
    curriculumFocus: 'Guru Kelas Tematik (Fase A–C) + Guru Mapel PJOK & PAI',
    subjects: [
      'Tematik / Guru Kelas',
      'Pendidikan Pancasila',
      'Bahasa Indonesia',
      'Matematika',
      'IPAS',
      'PJOK',
      'Pendidikan Agama',
      'Seni Budaya',
    ],
    electiveSubjects: [],
  },
  SMP: {
    label: 'Sekolah Menengah Pertama (SMP)',
    schoolName: 'SMP Negeri 3 Cendekia',
    npsn: '20107723',
    totalRombel: 9,
    gradeLevels: ['Kelas VII', 'Kelas VIII', 'Kelas IX'],
    classes: ['7A', '7B', '7C', '8A', '8B', '8C', '9A', '9B', '9C'],
    curriculumFocus: 'Guru Mata Pelajaran (Fase D)',
    subjects: [
      'Pendidikan Agama',
      'Pendidikan Pancasila',
      'Bahasa Indonesia',
      'Matematika',
      'IPA Terpadu',
      'IPS Terpadu',
      'Bahasa Inggris',
      'Informatika',
      'PJOK',
      'Seni & Prakarya',
    ],
    electiveSubjects: [],
  },
  SMA: {
    label: 'Sekolah Menengah Atas (SMA)',
    schoolName: 'SMA Negeri 8 Cendekia',
    npsn: '20108841',
    totalRombel: 9,
    gradeLevels: ['Kelas X', 'Kelas XI', 'Kelas XII'],
    classes: ['X-1', 'X-2', 'X-3', 'XI-F1', 'XI-F2', 'XI-F3', 'XII-F1', 'XII-F2', 'XII-F3'],
    curriculumFocus: 'Guru Mapel Umum (Fase E) & Mapel Pilihan Peminatan (Fase F) + SNBP',
    subjects: [
      'Pendidikan Agama',
      'Pendidikan Pancasila',
      'Bahasa Indonesia',
      'Matematika Wajib',
      'Bahasa Inggris',
      'Sejarah',
      'PJOK',
      'Seni Budaya',
    ],
    electiveSubjects: [
      'Fisika (Pilihan)',
      'Kimia (Pilihan)',
      'Biologi (Pilihan)',
      'Ekonomi (Pilihan)',
      'Sosiologi (Pilihan)',
      'Informatika (Pilihan)',
      'Matematika Lanjut (Pilihan)',
    ],
  },
};

export const DEFAULT_PROJECT_TYPES: string[] = [
  'STEAM',
  'Mata Pelajaran Terintegrasi',
  'Projek',
];
