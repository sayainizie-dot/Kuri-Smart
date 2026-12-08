export type Jenjang = 'SD' | 'SMP' | 'SMA';

export type UserRole = 'wakasek' | 'staff_kurikulum' | 'kepsek' | 'guru';

export type ModuleId =
  | 'dashboard'
  | 'kaldik'
  | 'jadwal'
  | 'perangkat'
  | 'asesmen'
  | 'projek'
  | 'master_data'
  | 'akun'
  | 'setting'
  | 'integrasi';

export interface SchoolSettings {
  jenjang: Jenjang;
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

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  nip: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface ClassRoomMaster {
  id: string;
  jenjang: Jenjang;
  name: string;
  gradeLevel: string;
  homeroomTeacher: string;
  studentCount: number;
  roomCode: string;
}

export interface SubjectMaster {
  id: string;
  jenjang: Jenjang;
  code: string;
  name: string;
  category: 'Guru Kelas / Tematik' | 'Mapel Wajib' | 'Mapel Pilihan Fase F' | 'Muatan Lokal';
  jpPerWeek: number;
  kktp: number;
}

export type KaldikCategory = 'Efektif' | 'Libur' | 'Ujian' | 'Kokurikuler' | 'Rapat';

export interface KaldikEvent {
  id: string;
  jenjang: Jenjang;
  semester: 'Ganjil' | 'Genap';
  month: string;
  title: string;
  startDate: string;
  endDate: string;
  category: KaldikCategory;
  daysCount: number;
  progressPct?: number;
  executionStatus?: 'Selesai' | 'Berlangsung' | 'Direncanakan';
}

export interface KspDocument {
  id: string;
  jenjang: Jenjang;
  title: string;
  category:
    | 'Bab I - Karakteristik'
    | 'Bab II - Visi Misi'
    | 'Bab III - Struktur Kurikulum'
    | 'Bab IV - Perencanaan'
    | 'Lampiran SK';
  version: string;
  updatedAt: string;
  uploadedBy: string;
  status: 'Disahkan' | 'Menunggu Pengesahan' | 'Draft';
  driveUrl?: string;
  driveFileId?: string;
}

export interface TeacherAllocation {
  id: string;
  jenjang: Jenjang;
  name: string;
  nip: string;
  email?: string;
  phone?: string;
  roleType: 'Guru Kelas' | 'Guru Mapel' | 'Guru Mapel Pilihan';
  subjects: string[];
  rombelList: string[];
  teachingHours: number;
  additionalDuty: string;
  additionalHours: number;
  statusHadir: 'Hadir' | 'Izin' | 'Sakit' | 'Dinas Luar';
}

export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat';

export interface ScheduleSlot {
  id: string;
  jenjang: Jenjang;
  day: DayOfWeek;
  period: number;
  timeLabel: string;
  className: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  room: string;
}

export interface SubstituteAssignment {
  id: string;
  jenjang: Jenjang;
  date: string;
  absentTeacherId: string;
  absentTeacherName: string;
  reason: 'Izin' | 'Sakit' | 'Dinas Luar';
  day: DayOfWeek;
  period: number;
  className: string;
  subject: string;
  substituteTeacherId: string;
  substituteTeacherName: string;
  status: 'Menunggu' | 'Ditugaskan' | 'Selesai';
  notes: string;
}

export type ModuleDocType = 'ATP' | 'Modul Ajar' | 'Prota' | 'Promes';
export type ModuleReviewStatus = 'Draft' | 'Menunggu Review' | 'Disetujui' | 'Perlu Revisi';

export interface TeachingModule {
  id: string;
  jenjang: Jenjang;
  teacherName: string;
  subject: string;
  gradeLevel: string;
  docType: ModuleDocType;
  title: string;
  updatedAt: string;
  status: ModuleReviewStatus;
  reviewNote: string;
  fileName?: string;
  driveUrl?: string;
  driveFileId?: string;
}

export interface SupervisionScores {
  perencanaan: number;
  pembukaan: number;
  intiDiferensiasi: number;
  asesmenPenutup: number;
}

export interface SupervisionRecord {
  id: string;
  jenjang: Jenjang;
  teacherName: string;
  supervisorName: string;
  subject: string;
  className: string;
  date: string;
  status: 'Terjadwal' | 'Selesai';
  scores: SupervisionScores;
  totalScore: number;
  predicate: 'Amat Baik' | 'Baik' | 'Cukup' | 'Belum Dinilai';
  notes: string;
}

export interface ExamSchedule {
  id: string;
  jenjang: Jenjang;
  examType: 'ATS' | 'AAS';
  date: string;
  timeSlot: string;
  subject: string;
  gradeLevel: string;
  room: string;
  proctorName: string;
  studentRange: string;
}

export interface AssessmentQuestion {
  id: string;
  jenjang: Jenjang;
  examType: 'ATS' | 'AAS' | 'Asesmen Sumatif' | 'Try Out';
  teacherName: string;
  subject: string;
  gradeLevel: string;
  title: string;
  fileName?: string;
  status: 'Belum Setor' | 'Sudah Setor' | 'Terverifikasi' | 'Perlu Revisi';
  updatedAt: string;
  notes?: string;
  driveUrl?: string;
  driveFileId?: string;
}

export interface RaporProgress {
  id: string;
  jenjang: Jenjang;
  teacherName: string;
  subject: string;
  className: string;
  questionStatus: 'Belum Setor' | 'Sudah Setor' | 'Terverifikasi';
  gradeInputPct: number;
  kktpAvg: number;
}

export interface SnbpStudent {
  id: string;
  studentName: string;
  nisn: string;
  className: string;
  electivePackage: string;
  sem1to5Avg: number;
  strongSubjects: string;
  targetMajor: string;
}

export interface KokurikulerProject {
  id: string;
  jenjang: Jenjang;
  category: string;
  theme: string;
  title: string;
  gradeLevel: string;
  coordinator: string;
  facilitators: string[];
  jpAllocation: number;
  progressPct: number;
}

export type ProjectDocType = 'Modul Projek' | 'LKPD' | 'Rubrik Penilaian' | 'Asesmen Projek';

export interface ProjectModuleDoc {
  id: string;
  jenjang: Jenjang;
  projectId: string;
  projectTitle: string;
  docType: ProjectDocType;
  title: string;
  teacherName: string;
  updatedAt: string;
  fileName?: string;
  notes?: string;
  driveUrl?: string;
  driveFileId?: string;
}

export interface ProjectLogbook {
  id: string;
  jenjang: Jenjang;
  projectId: string;
  projectTitle: string;
  date: string;
  stage: 'Pengenalan' | 'Kontekstualisasi' | 'Aksi' | 'Refleksi & Tindak Lanjut';
  authorName: string;
  summary: string;
  completionPct: number;
}

export interface SystemNotification {
  id: string;
  jenjang: Jenjang;
  recipientName: string;
  title: string;
  message: string;
  category: 'Jadwal Pengganti' | 'Perubahan Jadwal' | 'Review Perangkat' | 'Supervisi';
  timestamp: string;
  read: boolean;
}

export interface PmeMonthEntry {
  id: string;
  jenjang: Jenjang;
  semester: 'Ganjil' | 'Genap';
  monthName: string;
  monthOrder: number;
  totalWeeks: number;
  nonEffectiveWeeks: number;
  jpPerWeek: number;
  note: string;
}

export interface StudentGradeRecord {
  id: string;
  jenjang: Jenjang;
  semester: 'Ganjil' | 'Genap';
  academicYear: string;
  nisn: string;
  studentName: string;
  className: string;
  subject: string;
  teacherName: string;
  formativeScore: number;
  atsScore: number;
  aasScore: number;
  finalScore: number;
  kktp: number;
}

export type BackupReason = 'manual' | 'academic_year_change' | 'pre_restore';

export interface AcademicBackupPayload {
  schoolSettings: SchoolSettings;
  kaldikEvents: KaldikEvent[];
  pmeEntries: PmeMonthEntry[];
  kspDocs: KspDocument[];
  subjects: SubjectMaster[];
  teachers: TeacherAllocation[];
  classrooms: ClassRoomMaster[];
  schedules: ScheduleSlot[];
  substitutes: SubstituteAssignment[];
  modules: TeachingModule[];
  supervisions: SupervisionRecord[];
  exams: ExamSchedule[];
  assessmentQuestions: AssessmentQuestion[];
  studentGrades: StudentGradeRecord[];
  snbpStudents: SnbpStudent[];
  projects: KokurikulerProject[];
  projectDocs: ProjectModuleDoc[];
  projectLogs: ProjectLogbook[];
  projectTypes: string[];
  notifications: SystemNotification[];
}

export interface AcademicBackupStats {
  teachers: number;
  subjects: number;
  classrooms: number;
  schedules: number;
  modules: number;
  studentGrades: number;
  projects: number;
  kaldikEvents: number;
}

export interface AcademicBackupSummary {
  id: string;
  label: string;
  reason: BackupReason;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  createdAt: string;
  createdBy: string;
  stats: AcademicBackupStats;
}

export interface AcademicBackupSnapshot extends AcademicBackupSummary {
  data: AcademicBackupPayload;
}
