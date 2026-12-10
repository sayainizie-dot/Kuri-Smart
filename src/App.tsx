import React, { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  AcademicBackupPayload,
  AcademicBackupSnapshot,
  AcademicBackupSummary,
  AssessmentQuestion,
  BackupReason,
  ClassRoomMaster,
  ExamSchedule,
  Jenjang,
  KaldikEvent,
  KokurikulerProject,
  KspDocument,
  ModuleId,
  ModuleReviewStatus,
  PmeMonthEntry,
  ProjectLogbook,
  ProjectModuleDoc,
  ScheduleSlot,
  SchoolSettings,
  SnbpStudent,
  StudentGradeRecord,
  SubjectMaster,
  SubstituteAssignment,
  SupervisionRecord,
  SupervisionScores,
  SystemNotification,
  TeacherAllocation,
  TeachingModule,
  UserAccount,
  UserRole,
} from './types/kurismart';
import { DEFAULT_PROJECT_TYPES } from './constants/curriculumMeta';
import {
  connectWorkspaceWithGoogle,
  deleteRecordFromFirestore,
  disconnectWorkspace,
  ensureSchoolWorkspace,
  fetchSchoolRecords,
  getWorkspaceAccessToken,
  initPrimaryAuth,
  initWorkspaceAuth,
  signInPrimaryWithGoogle,
  signOutPrimary,
  syncRecordToFirestore,
  testConnection,
  upsertUserProfile,
} from './services/firebase';
import {
  createDriveFolder,
  createSpreadsheetReport,
  deleteDriveFile,
  DriveFileItem,
  DriveFolderItem,
  ensureKuriSmartFolder,
  ensureNamedSubfolder,
  extractDriveFolderId,
  listDriveFiles,
  listDriveFolders,
  uploadBinaryFileToDrive,
  uploadDocumentToDrive,
} from './services/workspaceService';
import { ParsedAccountImportRow } from './utils/excelAccounts';
import {
  ParsedClassroomImportRow,
  ParsedStudentGradeImportRow,
  ParsedSubjectImportRow,
  ParsedTeacherImportRow,
} from './utils/excelMasterData';
import { LoginPage } from './components/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardModule } from './components/modules/DashboardModule';
import { KaldikKspModule } from './components/modules/KaldikKspModule';
import { TimetablingModule } from './components/modules/TimetablingModule';
import { PerangkatSupervisiModule } from './components/modules/PerangkatSupervisiModule';
import { AsesmenRaporModule } from './components/modules/AsesmenRaporModule';
import { KokurikulerModule } from './components/modules/KokurikulerModule';
import { MasterGuruMapelModule } from './components/modules/MasterGuruMapelModule';
import { AccountManagementModule } from './components/modules/AccountManagementModule';
import { SchoolSettingsModule } from './components/modules/SchoolSettingsModule';
import { IntegrasiModule } from './components/modules/IntegrasiModule';

interface PendingConfirm {
  title: string;
  description: string;
  itemsSummary?: string[];
  confirmLabel: string;
  variant?: 'primary' | 'danger';
  action: () => Promise<void>;
  onCancel?: () => void;
}

const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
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
  driveFolderPerangkatName: 'KuriSmart_Perangkat_Ajar',
  driveFolderSoalId: '',
  driveFolderSoalName: 'KuriSmart_Soal_Asesmen',
  driveFolderProjekId: '',
  driveFolderProjekName: 'KuriSmart_Projek_Kokurikuler',
};

const LOCAL_BACKUPS_KEY = 'kurismart_auto_backups';

function readLocalBackups(): AcademicBackupSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AcademicBackupSnapshot[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBackups(list: AcademicBackupSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // Ignore localStorage quota exceeded
  }
}

function toBackupSummary(snap: AcademicBackupSnapshot): AcademicBackupSummary {
  return {
    id: snap.id,
    label: snap.label,
    reason: snap.reason,
    academicYear: snap.academicYear,
    semester: snap.semester,
    createdAt: snap.createdAt,
    createdBy: snap.createdBy,
    stats: snap.stats,
  };
}

function isValidJenjang(val: unknown): val is Jenjang {
  return val === 'SD' || val === 'SMP' || val === 'SMA';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'string' && err.trim()) return err;
  if (err instanceof Error && typeof err.message === 'string' && err.message.trim()) {
    return err.message;
  }
  if (err && typeof err === 'object' && 'error' in err) {
    const nested = (err as { error?: unknown }).error;
    if (typeof nested === 'string' && nested.trim()) return nested;
  }
  return fallback;
}

function sanitizeKaldikEvent(raw: unknown): KaldikEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '';
  const title = typeof r.title === 'string' ? r.title : '';
  if (!id || !title) return null;
  const jenjangVal: Jenjang = isValidJenjang(r.jenjang) ? r.jenjang : 'SMA';
  const semesterVal: 'Ganjil' | 'Genap' = r.semester === 'Genap' ? 'Genap' : 'Ganjil';
  const validCategories = ['Efektif', 'Libur', 'Ujian', 'Kokurikuler', 'Rapat'] as const;
  const categoryVal = validCategories.includes(r.category as (typeof validCategories)[number])
    ? (r.category as KaldikEvent['category'])
    : 'Efektif';
  const validStatuses = ['Selesai', 'Berlangsung', 'Direncanakan'] as const;
  const executionStatusVal = validStatuses.includes(
    r.executionStatus as (typeof validStatuses)[number]
  )
    ? (r.executionStatus as KaldikEvent['executionStatus'])
    : undefined;
  return {
    id,
    jenjang: jenjangVal,
    semester: semesterVal,
    month: typeof r.month === 'string' ? r.month : 'Juli',
    startDate: typeof r.startDate === 'string' ? r.startDate : '',
    endDate: typeof r.endDate === 'string' ? r.endDate : '',
    title,
    category: categoryVal,
    daysCount: Number(r.daysCount) || 0,
    ...(typeof r.progressPct === 'number' ? { progressPct: r.progressPct } : {}),
    ...(executionStatusVal ? { executionStatus: executionStatusVal } : {}),
  };
}

function mergeById<T extends { id: string }>(prev: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return prev;
  const map = new Map(prev.map((item) => [item.id, item]));
  incoming.forEach((item) => {
    if (item && typeof item.id === 'string' && item.id) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

function KuriSmartApp() {
  // Authentication & Portal Session (token kept strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState<boolean>(false);
  const [authBootstrapping, setAuthBootstrapping] = useState<boolean>(true);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);

  // School Settings & Jenjang
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);
  const [jenjang, setJenjang] = useState<Jenjang>('SMA');
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('kurismart_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  // Academic & Master States (initialized clean without mockSchoolData)
  const [kaldikEvents, setKaldikEvents] = useState<KaldikEvent[]>([]);
  const [pmeEntries, setPmeEntries] = useState<PmeMonthEntry[]>([]);
  const [kspDocs, setKspDocs] = useState<KspDocument[]>([]);
  const [subjects, setSubjects] = useState<SubjectMaster[]>([]);
  const [teachers, setTeachers] = useState<TeacherAllocation[]>([]);
  const [classrooms, setClassrooms] = useState<ClassRoomMaster[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSlot[]>([]);
  const [substitutes, setSubstitutes] = useState<SubstituteAssignment[]>([]);
  const [modules, setModules] = useState<TeachingModule[]>([]);
  const [supervisions, setSupervisions] = useState<SupervisionRecord[]>([]);
  const [exams, setExams] = useState<ExamSchedule[]>([]);
  const [assessmentQuestions, setAssessmentQuestions] = useState<AssessmentQuestion[]>([]);
  const [studentGrades, setStudentGrades] = useState<StudentGradeRecord[]>([]);
  const [snbpStudents, setSnbpStudents] = useState<SnbpStudent[]>([]);
  const [projects, setProjects] = useState<KokurikulerProject[]>([]);
  const [projectDocs, setProjectDocs] = useState<ProjectModuleDoc[]>([]);
  const [projectTypes, setProjectTypes] = useState<string[]>(DEFAULT_PROJECT_TYPES);
  const [projectLogs, setProjectLogs] = useState<ProjectLogbook[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [backups, setBackups] = useState<AcademicBackupSummary[]>(() =>
    readLocalBackups().map(toBackupSummary)
  );
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Firebase & Workspace States
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [isSyncingFirestore, setIsSyncingFirestore] = useState(false);

  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [workspaceConnected, setWorkspaceConnected] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveFolders, setDriveFolders] = useState<DriveFolderItem[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [lastCreatedSheetUrl, setLastCreatedSheetUrl] = useState<string | null>(null);

  // UI Feedback & Confirm Modal
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(
    null
  );
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const role: UserRole = currentUser?.role || 'guru';

  const showToast = useCallback(
    (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
      const safeText = typeof text === 'string' ? text : String(text ?? '');
      setToast({ text: safeText, tone });
      setTimeout(() => {
        setToast((prev) => (prev?.text === safeText ? null : prev));
      }, 4500);
    },
    []
  );

  // Sync theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('kurismart_theme', theme);
  }, [theme]);

  // Fetch initial bootstrap status & school settings
  useEffect(() => {
    let active = true;
    fetch('/api/auth/bootstrap-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setNeedsBootstrap(Boolean(data.needsBootstrap));
        if (data.schoolSettings) {
          const safeJenjang: Jenjang = isValidJenjang(data.schoolSettings.jenjang)
            ? data.schoolSettings.jenjang
            : 'SMA';
          setSchoolSettings({
            ...DEFAULT_SCHOOL_SETTINGS,
            ...data.schoolSettings,
            jenjang: safeJenjang,
          });
          setJenjang(safeJenjang);
        }
      })
      .catch(() => {
        // Keep safe defaults if server check fails temporarily
      })
      .finally(() => {
        if (active) setAuthBootstrapping(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load user accounts list for Super Admin (wakasek)
  const fetchAccountsList = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.accounts)) {
        setAccounts(data.accounts);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const fetchBackupsList = useCallback(async (token: string) => {
    const localSummaries = readLocalBackups().map(toBackupSummary);
    try {
      const res = await fetch('/api/backups', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setBackups(localSummaries);
        return;
      }
      const data = await res.json();
      const serverList: AcademicBackupSummary[] = Array.isArray(data.backups)
        ? data.backups
        : [];
      const seen = new Set(serverList.map((b) => b.id));
      const merged = [...serverList, ...localSummaries.filter((b) => !seen.has(b.id))];
      merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setBackups(merged);
    } catch {
      setBackups(localSummaries);
    }
  }, []);

  // Startup Firestore connection check & auth listener
  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));

    const unsubPrimary = initPrimaryAuth(async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const sid = await ensureSchoolWorkspace(user);
          setSchoolId(sid);
          await upsertUserProfile(user, 'guru', 'SMA');
          const remote = await fetchSchoolRecords(sid);
          if (remote.length > 0) {
            const pick = <T extends { id: string }>(moduleType: string): T[] =>
              remote
                .filter((r) => r.moduleType === moduleType && r.payload && typeof r.payload === 'object')
                .map((r) => r.payload as unknown as T);

            const kaldikRemote = remote
              .filter((r) => r.moduleType === 'kaldik')
              .map((r) => sanitizeKaldikEvent(r.payload))
              .filter((item): item is KaldikEvent => item !== null);
            if (kaldikRemote.length > 0) setKaldikEvents((prev) => mergeById(prev, kaldikRemote));

            const pmeRemote = pick<PmeMonthEntry>('pme');
            if (pmeRemote.length > 0) setPmeEntries((prev) => mergeById(prev, pmeRemote));

            const kspRemote = pick<KspDocument>('ksp');
            if (kspRemote.length > 0) setKspDocs((prev) => mergeById(prev, kspRemote));

            const subjectRemote = pick<SubjectMaster>('subject');
            if (subjectRemote.length > 0) setSubjects((prev) => mergeById(prev, subjectRemote));

            const teacherRemote = pick<TeacherAllocation>('teacher');
            if (teacherRemote.length > 0) setTeachers((prev) => mergeById(prev, teacherRemote));

            const classroomRemote = pick<ClassRoomMaster>('classroom');
            if (classroomRemote.length > 0) setClassrooms((prev) => mergeById(prev, classroomRemote));

            const scheduleRemote = pick<ScheduleSlot>('schedule');
            if (scheduleRemote.length > 0) setSchedules((prev) => mergeById(prev, scheduleRemote));

            const moduleRemote = pick<TeachingModule>('module');
            if (moduleRemote.length > 0) setModules((prev) => mergeById(prev, moduleRemote));

            const supervisionRemote = pick<SupervisionRecord>('supervision');
            if (supervisionRemote.length > 0)
              setSupervisions((prev) => mergeById(prev, supervisionRemote));

            const examRemote = pick<ExamSchedule>('exam');
            if (examRemote.length > 0) setExams((prev) => mergeById(prev, examRemote));

            const questionRemote = pick<AssessmentQuestion>('question');
            if (questionRemote.length > 0)
              setAssessmentQuestions((prev) => mergeById(prev, questionRemote));

            const studentGradeRemote = pick<StudentGradeRecord>('studentGrade');
            if (studentGradeRemote.length > 0)
              setStudentGrades((prev) => mergeById(prev, studentGradeRemote));

            const snbpRemote = pick<SnbpStudent>('snbp');
            if (snbpRemote.length > 0) setSnbpStudents((prev) => mergeById(prev, snbpRemote));

            const projectRemote = pick<KokurikulerProject>('project');
            if (projectRemote.length > 0) setProjects((prev) => mergeById(prev, projectRemote));

            const projectDocRemote = pick<ProjectModuleDoc>('projectDoc');
            if (projectDocRemote.length > 0)
              setProjectDocs((prev) => mergeById(prev, projectDocRemote));

            const projectLogRemote = pick<ProjectLogbook>('projectLog');
            if (projectLogRemote.length > 0)
              setProjectLogs((prev) => mergeById(prev, projectLogRemote));
          }
        } catch (err) {
          console.error('Firestore initialization sync error:', err);
        }
      } else {
        setSchoolId(null);
      }
    });

    const unsubWorkspace = initWorkspaceAuth(
      (user) => {
        setWorkspaceUser(user);
        setWorkspaceConnected(true);
      },
      () => {
        setWorkspaceUser(null);
        setWorkspaceConnected(false);
        setDriveFiles([]);
        setDriveFolders([]);
      }
    );

    return () => {
      unsubPrimary();
      unsubWorkspace();
    };
  }, []);

  const persistRecord = useCallback(
    async (
      id: string,
      moduleType: string,
      recJenjang: Jenjang,
      title: string,
      status: string,
      payload: Record<string, unknown>
    ) => {
      if (!firebaseUser || !schoolId) return;
      try {
        await syncRecordToFirestore(schoolId, {
          id,
          moduleType,
          jenjang: recJenjang,
          title,
          status,
          payload,
        });
      } catch (err) {
        console.error('Failed persisting record:', err);
      }
    },
    [firebaseUser, schoolId]
  );

  const pushNotification = useCallback(
    (notif: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => {
      const fullNotif: SystemNotification = {
        ...notif,
        id: `notif-${Date.now()}`,
        timestamp: 'Baru saja',
        read: false,
      };
      setNotifications((prev) => [fullNotif, ...prev]);
      persistRecord(
        fullNotif.id,
        'notification',
        fullNotif.jenjang,
        fullNotif.title,
        'unread',
        fullNotif as unknown as Record<string, unknown>
      );
    },
    [persistRecord]
  );

  const handleLoginSuccess = (
    token: string,
    user: UserAccount,
    selectedJenjang: Jenjang
  ) => {
    const safeJenjang: Jenjang = isValidJenjang(selectedJenjang)
      ? selectedJenjang
      : isValidJenjang(schoolSettings.jenjang)
      ? schoolSettings.jenjang
      : 'SMA';
    setAuthToken(token);
    setCurrentUser(user);
    setJenjang(safeJenjang);
    setNeedsBootstrap(false);
    setActiveModule('dashboard');
    if (user.role === 'wakasek') {
      fetchAccountsList(token);
    }
    fetchBackupsList(token);
    showToast(`Selamat datang, ${user.name} (Jenjang ${safeJenjang})`, 'success');
  };

  const handleSignInGoogle = async (selectedJenjang?: Jenjang, _selectedRole?: UserRole) => {
    try {
      const user = await signInPrimaryWithGoogle();
      const targetJenjang: Jenjang = isValidJenjang(selectedJenjang)
        ? selectedJenjang
        : isValidJenjang(schoolSettings.jenjang)
        ? schoolSettings.jenjang
        : 'SMA';
      setJenjang(targetJenjang);
      if (!currentUser) {
        const googleViewerAccount: UserAccount = {
          id: user.uid,
          name: user.displayName || user.email || 'Pengguna Google',
          username: user.email || user.uid,
          nip: '-',
          role: 'guru',
          active: true,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        setCurrentUser(googleViewerAccount);
        setActiveModule('dashboard');
      }
      showToast(
        `Berhasil masuk dengan akun Google (${user.displayName || user.email}) · Jenjang ${targetJenjang}`,
        'success'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal masuk dengan akun Google.'), 'error');
    }
  };

  const handleLogout = async () => {
    setAuthToken(null);
    setCurrentUser(null);
    setAccounts([]);
    setWorkspaceUser(null);
    setWorkspaceConnected(false);
    setDriveFiles([]);
    setDriveFolders([]);
    setActiveModule('dashboard');
    if (firebaseUser) {
      await signOutPrimary().catch(console.error);
    }
    showToast('Anda telah keluar dari sistem KuriSmart.', 'info');
  };

  // Account Management Handlers (Super Admin only)
  const handleCreateAccount = async (payload: {
    name: string;
    username: string;
    nip: string;
    role: UserRole;
    password: string;
  }) => {
    if (!authToken) {
      showToast('Masuk sebagai Super Admin untuk mendaftarkan akun.', 'error');
      return;
    }
    const res = await fetch('/api/accounts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(extractErrorMessage(data, 'Gagal mendaftarkan akun.'), 'error');
      return;
    }
    setAccounts((prev) => [data.account, ...prev]);
    showToast(`Akun ${data.account.name} (${data.account.role}) berhasil didaftarkan.`, 'success');
  };

  const handleImportAccounts = async (rows: ParsedAccountImportRow[]) => {
    if (!authToken) {
      showToast('Masuk sebagai Super Admin untuk mengimpor akun Excel.', 'error');
      return;
    }
    const res = await fetch('/api/accounts/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ rows }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(extractErrorMessage(data, 'Gagal mengimpor data akun Excel.'), 'error');
      return;
    }
    if (Array.isArray(data.accounts)) {
      setAccounts(data.accounts);
    }
    showToast(
      `Import selesai: ${data.importedCount} akun baru, ${data.updatedCount} diperbarui, ${data.skippedCount} dilewati.`,
      'success'
    );
  };

  const handleUpdateAccount = async (
    id: string,
    patch: { role?: UserRole; active?: boolean; password?: string }
  ) => {
    if (!authToken) return;
    const res = await fetch(`/api/accounts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(extractErrorMessage(data, 'Gagal memperbarui akun.'), 'error');
      return;
    }
    setAccounts((prev) => prev.map((a) => (a.id === id ? data.account : a)));
    showToast('Data akun berhasil diperbarui.', 'success');
  };

  const handleDeleteAccount = (acc: UserAccount) => {
    if (!authToken) return;
    setConfirmState({
      title: 'Hapus Akun Pengguna?',
      description: `Akun "${acc.name}" (${acc.username}) akan dihapus permanen dan tidak lagi dapat mengakses KuriSmart.`,
      itemsSummary: [`Nama: ${acc.name}`, `Username: ${acc.username}`, `Peran: ${acc.role}`],
      confirmLabel: 'Hapus Akun',
      variant: 'danger',
      action: async () => {
        const res = await fetch(`/api/accounts/${encodeURIComponent(acc.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(extractErrorMessage(data, 'Gagal menghapus akun.'));
        }
        setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
        showToast(`Akun ${acc.name} telah dihapus.`, 'info');
      },
    });
  };

  // Build & Manage Full Backups (Server + LocalStorage + JSON + Drive)
  const buildBackupPayload = useCallback(
    (overrideSettings?: SchoolSettings): AcademicBackupPayload => ({
      schoolSettings: overrideSettings || schoolSettings,
      kaldikEvents,
      pmeEntries,
      kspDocs,
      subjects,
      teachers,
      classrooms,
      schedules,
      substitutes,
      modules,
      supervisions,
      exams,
      assessmentQuestions,
      studentGrades,
      snbpStudents,
      projects,
      projectDocs,
      projectLogs,
      projectTypes,
      notifications,
    }),
    [
      schoolSettings,
      kaldikEvents,
      pmeEntries,
      kspDocs,
      subjects,
      teachers,
      classrooms,
      schedules,
      substitutes,
      modules,
      supervisions,
      exams,
      assessmentQuestions,
      studentGrades,
      snbpStudents,
      projects,
      projectDocs,
      projectLogs,
      projectTypes,
      notifications,
    ]
  );

  const createBackupSnapshot = useCallback(
    async (
      reason: BackupReason,
      customLabel?: string,
      overrideSettings?: SchoolSettings
    ): Promise<AcademicBackupSummary | null> => {
      const targetSettings = overrideSettings || schoolSettings;
      const payload = buildBackupPayload(targetSettings);
      const label =
        customLabel?.trim() ||
        (reason === 'academic_year_change'
          ? `Arsip Tahun Ajaran ${targetSettings.academicYear} (${targetSettings.semester})`
          : reason === 'pre_restore'
          ? `Cadangan Pra-Restore (${new Date().toLocaleDateString('id-ID')})`
          : `Backup Kurikulum TA ${targetSettings.academicYear}`);

      const stats = {
        teachers: payload.teachers.length,
        subjects: payload.subjects.length,
        classrooms: payload.classrooms.length,
        schedules: payload.schedules.length,
        modules: payload.modules.length,
        studentGrades: payload.studentGrades.length,
        projects: payload.projects.length,
        kaldikEvents: payload.kaldikEvents.length,
      };

      let createdSnapshot: AcademicBackupSnapshot = {
        id: `bak-local-${Date.now()}`,
        label,
        reason,
        academicYear: targetSettings.academicYear,
        semester: targetSettings.semester,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.name || 'Admin Kurikulum',
        stats,
        data: payload,
      };

      setIsBackingUp(true);
      try {
        if (authToken) {
          const res = await fetch('/api/backups', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              label,
              reason,
              academicYear: targetSettings.academicYear,
              semester: targetSettings.semester,
              data: payload,
            }),
          });
          if (res.ok) {
            const json = await res.json();
            if (json.backup?.id) {
              createdSnapshot = {
                ...json.backup,
                data: payload,
              };
            }
          }
        }

        const localExisting = readLocalBackups();
        const nextLocal = [
          createdSnapshot,
          ...localExisting.filter((b) => b.id !== createdSnapshot.id),
        ];
        writeLocalBackups(nextLocal);

        const summary = toBackupSummary(createdSnapshot);
        setBackups((prev) => [summary, ...prev.filter((b) => b.id !== summary.id)]);

        if (firebaseUser && schoolId) {
          persistRecord(
            summary.id,
            'academicBackup',
            targetSettings.jenjang,
            summary.label,
            summary.reason,
            summary as unknown as Record<string, unknown>
          ).catch(() => {});
        }

        return summary;
      } catch (err) {
        console.error('Create backup snapshot error:', err);
        return null;
      } finally {
        setIsBackingUp(false);
      }
    },
    [authToken, buildBackupPayload, currentUser?.name, firebaseUser, persistRecord, schoolId, schoolSettings]
  );

  // School Identity, Logo, Login Wallpaper & Superadmin Drive Settings Handler
  const handleSaveSchoolSettings = async (next: SchoolSettings) => {
    if (!authToken) {
      showToast('Masuk sebagai Super Admin atau Staff Kurikulum untuk menyimpan pengaturan.', 'error');
      return;
    }

    const prevYear = schoolSettings.academicYear.trim();
    const nextYear = next.academicYear.trim();
    const isYearTransition = Boolean(prevYear && nextYear && prevYear !== nextYear);
    let archivedSummary: AcademicBackupSummary | null = null;

    if (isYearTransition) {
      archivedSummary = await createBackupSnapshot(
        'academic_year_change',
        `Arsip Otomatis TA ${prevYear} → ${nextYear}`,
        schoolSettings
      );
    }

    const res = await fetch('/api/school-settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(extractErrorMessage(data, 'Gagal menyimpan pengaturan sekolah.'), 'error');
      return;
    }
    const nextJenjang: Jenjang = isValidJenjang(data.settings?.jenjang)
      ? data.settings.jenjang
      : 'SMA';
    setSchoolSettings({ ...DEFAULT_SCHOOL_SETTINGS, ...data.settings, jenjang: nextJenjang });
    setJenjang(nextJenjang);
    persistRecord(
      'school-settings-active',
      'schoolSetting',
      nextJenjang,
      data.settings.schoolName,
      'Aktif',
      data.settings as unknown as Record<string, unknown>
    );
    showToast(
      isYearTransition
        ? `Tahun ajaran diperbarui ke ${nextYear}. ${
            archivedSummary
              ? `Seluruh data TA ${prevYear} otomatis dicadangkan ("${archivedSummary.label}").`
              : 'Data tahun sebelumnya dicadangkan.'
          }`
        : 'Identitas sekolah, kepala sekolah, wallpaper, dan folder Google Drive berhasil disimpan.',
      'success'
    );
  };

  // Master Guru, Mata Pelajaran & Kelas/Rombel Integrated CRUD Handlers
  const handleAddTeacher = (t: Omit<TeacherAllocation, 'id'>) => {
    const newT: TeacherAllocation = { ...t, id: `t-${Date.now()}` };
    setTeachers((prev) => [newT, ...prev]);
    persistRecord(
      newT.id,
      'teacher',
      newT.jenjang,
      newT.name,
      newT.statusHadir,
      newT as unknown as Record<string, unknown>
    );
    showToast(`Identitas guru "${newT.name}" ditambahkan & terintegrasi ke seluruh modul.`, 'success');
  };

  const handleUpdateTeacher = (
    id: string,
    next: Partial<TeacherAllocation>,
    prevName: string
  ) => {
    const currentTeacher = teachers.find((t) => t.id === id);
    const updatedTeacher = currentTeacher ? { ...currentTeacher, ...next } : null;
    setTeachers((prev) => prev.map((t) => (t.id === id ? { ...t, ...next } : t)));
    if (updatedTeacher) {
      persistRecord(
        updatedTeacher.id,
        'teacher',
        updatedTeacher.jenjang,
        updatedTeacher.name,
        updatedTeacher.statusHadir,
        updatedTeacher as unknown as Record<string, unknown>
      );
    }
    if (next.name && next.name !== prevName) {
      const nextName = next.name;
      setSchedules((prev) =>
        prev.map((s) =>
          s.teacherId === id || s.teacherName === prevName
            ? { ...s, teacherName: nextName }
            : s
        )
      );
      setSubstitutes((prev) =>
        prev.map((sub) => ({
          ...sub,
          absentTeacherName:
            sub.absentTeacherId === id || sub.absentTeacherName === prevName
              ? nextName
              : sub.absentTeacherName,
          substituteTeacherName:
            sub.substituteTeacherId === id || sub.substituteTeacherName === prevName
              ? nextName
              : sub.substituteTeacherName,
        }))
      );
      setModules((prev) =>
        prev.map((m) => (m.teacherName === prevName ? { ...m, teacherName: nextName } : m))
      );
      setSupervisions((prev) =>
        prev.map((sup) =>
          sup.teacherName === prevName ? { ...sup, teacherName: nextName } : sup
        )
      );
      setExams((prev) =>
        prev.map((ex) => (ex.proctorName === prevName ? { ...ex, proctorName: nextName } : ex))
      );
      setAssessmentQuestions((prev) =>
        prev.map((q) => (q.teacherName === prevName ? { ...q, teacherName: nextName } : q))
      );
      setStudentGrades((prev) =>
        prev.map((g) => (g.teacherName === prevName ? { ...g, teacherName: nextName } : g))
      );
      setProjects((prev) =>
        prev.map((p) => (p.coordinator === prevName ? { ...p, coordinator: nextName } : p))
      );
      setProjectDocs((prev) =>
        prev.map((d) => (d.teacherName === prevName ? { ...d, teacherName: nextName } : d))
      );
      setProjectLogs((prev) =>
        prev.map((l) => (l.authorName === prevName ? { ...l, authorName: nextName } : l))
      );
    }
    showToast('Identitas guru diperbarui di Master Data & seluruh modul terkait.', 'success');
  };

  const handleDeleteTeacher = (t: TeacherAllocation) => {
    setConfirmState({
      title: 'Hapus Identitas Guru?',
      description: `Guru "${t.name}" akan dihapus dari Master Guru dan slot jadwal KBM yang mengacu pada guru ini akan dibersihkan.`,
      itemsSummary: [`Nama: ${t.name}`, `NIP: ${t.nip}`, `Mapel: ${t.subjects.join(', ')}`],
      confirmLabel: 'Hapus Guru',
      variant: 'danger',
      action: async () => {
        setTeachers((prev) => prev.filter((item) => item.id !== t.id));
        setSchedules((prev) => prev.filter((s) => s.teacherId !== t.id));
        if (schoolId) deleteRecordFromFirestore(schoolId, t.id).catch(console.error);
        showToast(`Data guru "${t.name}" telah dihapus.`, 'info');
      },
    });
  };

  const handleAddSubject = (s: Omit<SubjectMaster, 'id'>) => {
    const newS: SubjectMaster = { ...s, id: `subj-${Date.now()}` };
    setSubjects((prev) => [newS, ...prev]);
    persistRecord(
      newS.id,
      'subject',
      newS.jenjang,
      newS.name,
      newS.category,
      newS as unknown as Record<string, unknown>
    );
    showToast(`Mata pelajaran "${newS.name}" ditambahkan & siap digunakan di KBM.`, 'success');
  };

  const handleUpdateSubject = (
    id: string,
    next: Partial<SubjectMaster>,
    prevName: string
  ) => {
    const currentSubj = subjects.find((s) => s.id === id);
    const updatedSubj = currentSubj ? { ...currentSubj, ...next } : null;
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...next } : s)));
    if (updatedSubj) {
      persistRecord(
        updatedSubj.id,
        'subject',
        updatedSubj.jenjang,
        updatedSubj.name,
        updatedSubj.category,
        updatedSubj as unknown as Record<string, unknown>
      );
    }
    if (next.name && next.name !== prevName) {
      const nextName = next.name;
      setTeachers((prev) =>
        prev.map((t) => ({
          ...t,
          subjects: t.subjects.map((sb) => (sb === prevName ? nextName : sb)),
        }))
      );
      setSchedules((prev) =>
        prev.map((sch) => (sch.subject === prevName ? { ...sch, subject: nextName } : sch))
      );
      setModules((prev) =>
        prev.map((m) => (m.subject === prevName ? { ...m, subject: nextName } : m))
      );
      setSupervisions((prev) =>
        prev.map((sup) => (sup.subject === prevName ? { ...sup, subject: nextName } : sup))
      );
      setExams((prev) =>
        prev.map((ex) => (ex.subject === prevName ? { ...ex, subject: nextName } : ex))
      );
      setAssessmentQuestions((prev) =>
        prev.map((q) => (q.subject === prevName ? { ...q, subject: nextName } : q))
      );
      setStudentGrades((prev) =>
        prev.map((g) => (g.subject === prevName ? { ...g, subject: nextName } : g))
      );
    }
    showToast('Mata pelajaran diperbarui & disinkronkan ke Jadwal, Perangkat, dan Analisis Nilai.', 'success');
  };

  const handleDeleteSubject = (s: SubjectMaster) => {
    setConfirmState({
      title: 'Hapus Mata Pelajaran?',
      description: `Mata pelajaran "${s.name}" (${s.code}) akan dihapus dari daftar master jenjang ${s.jenjang}.`,
      itemsSummary: [`Kode: ${s.code}`, `Nama Mapel: ${s.name}`, `Kategori: ${s.category}`],
      confirmLabel: 'Hapus Mapel',
      variant: 'danger',
      action: async () => {
        setSubjects((prev) => prev.filter((item) => item.id !== s.id));
        if (schoolId) deleteRecordFromFirestore(schoolId, s.id).catch(console.error);
        showToast(`Mata pelajaran "${s.name}" dihapus.`, 'info');
      },
    });
  };

  const handleImportTeachers = (rows: ParsedTeacherImportRow[]) => {
    const newEntries: TeacherAllocation[] = rows.map((r, idx) => ({
      id: `t-imp-${Date.now()}-${idx}`,
      jenjang,
      name: r.name,
      nip: r.nip || '-',
      email: r.email || '',
      phone: r.phone || '',
      roleType: r.roleType,
      subjects: r.subjects,
      rombelList: r.rombelList,
      teachingHours: r.teachingHours,
      additionalDuty: r.additionalDuty || 'Tidak Ada',
      additionalHours: r.additionalHours,
      statusHadir: 'Hadir',
    }));
    setTeachers((prev) => [...newEntries, ...prev]);
    newEntries.forEach((entry) =>
      persistRecord(
        entry.id,
        'teacher',
        entry.jenjang,
        entry.name,
        entry.statusHadir,
        entry as unknown as Record<string, unknown>
      )
    );
    showToast(`${newEntries.length} data guru berhasil diimpor dari Excel.`, 'success');
  };

  const handleImportSubjects = (rows: ParsedSubjectImportRow[]) => {
    const newEntries: SubjectMaster[] = rows.map((r, idx) => ({
      id: `subj-imp-${Date.now()}-${idx}`,
      jenjang,
      code: r.code,
      name: r.name,
      category: r.category,
      jpPerWeek: r.jpPerWeek,
      kktp: r.kktp,
    }));
    setSubjects((prev) => [...newEntries, ...prev]);
    newEntries.forEach((entry) =>
      persistRecord(
        entry.id,
        'subject',
        entry.jenjang,
        entry.name,
        entry.category,
        entry as unknown as Record<string, unknown>
      )
    );
    showToast(`${newEntries.length} mata pelajaran berhasil diimpor dari Excel.`, 'success');
  };

  // Classroom / Rombel Handlers
  const handleAddClassroom = (c: Omit<ClassRoomMaster, 'id'>) => {
    const newC: ClassRoomMaster = { ...c, id: `cls-${Date.now()}` };
    setClassrooms((prev) => [newC, ...prev]);
    persistRecord(
      newC.id,
      'classroom',
      newC.jenjang,
      newC.name,
      newC.gradeLevel,
      newC as unknown as Record<string, unknown>
    );
    showToast(`Kelas / Rombel "${newC.name}" ditambahkan.`, 'success');
  };

  const handleUpdateClassroom = (
    id: string,
    next: Partial<ClassRoomMaster>,
    prevName: string
  ) => {
    const existing = classrooms.find((c) => c.id === id);
    const updated = existing ? { ...existing, ...next } : null;
    setClassrooms((prev) => prev.map((c) => (c.id === id ? { ...c, ...next } : c)));
    if (updated) {
      persistRecord(
        updated.id,
        'classroom',
        updated.jenjang,
        updated.name,
        updated.gradeLevel,
        updated as unknown as Record<string, unknown>
      );
    }
    if (next.name && next.name !== prevName) {
      const nextName = next.name;
      setSchedules((prev) =>
        prev.map((s) => (s.className === prevName ? { ...s, className: nextName } : s))
      );
      setStudentGrades((prev) =>
        prev.map((g) => (g.className === prevName ? { ...g, className: nextName } : g))
      );
    }
    showToast('Data kelas / rombel berhasil diperbarui.', 'success');
  };

  const handleDeleteClassroom = (c: ClassRoomMaster) => {
    setConfirmState({
      title: 'Hapus Kelas / Rombel?',
      description: `Kelas "${c.name}" (${c.gradeLevel}) akan dihapus dari master rombel jenjang ${c.jenjang}.`,
      itemsSummary: [`Rombel: ${c.name}`, `Tingkat: ${c.gradeLevel}`, `Wali Kelas: ${c.homeroomTeacher}`],
      confirmLabel: 'Hapus Kelas',
      variant: 'danger',
      action: async () => {
        setClassrooms((prev) => prev.filter((item) => item.id !== c.id));
        if (schoolId) deleteRecordFromFirestore(schoolId, c.id).catch(console.error);
        showToast(`Kelas "${c.name}" dihapus.`, 'info');
      },
    });
  };

  const handleBulkDeleteClassrooms = (ids: string[]) => {
    if (ids.length === 0) return;
    setConfirmState({
      title: `Hapus ${ids.length} Kelas / Rombel Terpilih?`,
      description: `Sebanyak ${ids.length} rombel yang dicentang akan dihapus dari master data jenjang ${jenjang}.`,
      confirmLabel: 'Hapus Terpilih',
      variant: 'danger',
      action: async () => {
        const idSet = new Set(ids);
        setClassrooms((prev) => prev.filter((c) => !idSet.has(c.id)));
        if (schoolId) {
          ids.forEach((id) => deleteRecordFromFirestore(schoolId, id).catch(console.error));
        }
        showToast(`${ids.length} kelas / rombel berhasil dihapus.`, 'info');
      },
    });
  };

  const handleApplyClassroomExcelBatch = (
    toAdd: ParsedClassroomImportRow[],
    toDeleteNames: string[]
  ) => {
    const executeBatch = () => {
      const deleteSet = new Set(toDeleteNames.map((n) => n.trim().toLowerCase()));
      const removedIds: string[] = [];

      setClassrooms((prev) => {
        const afterDelete = prev.filter((c) => {
          const shouldDelete =
            c.jenjang === jenjang && deleteSet.has(c.name.trim().toLowerCase());
          if (shouldDelete) removedIds.push(c.id);
          return !shouldDelete;
        });

        const existingMap = new Map(
          afterDelete
            .filter((c) => c.jenjang === jenjang)
            .map((c) => [c.name.trim().toLowerCase(), c])
        );

        const nextList = [...afterDelete];
        toAdd.forEach((row, idx) => {
          const key = row.name.trim().toLowerCase();
          const existing = existingMap.get(key);
          if (existing) {
            const updated: ClassRoomMaster = {
              ...existing,
              gradeLevel: row.gradeLevel,
              homeroomTeacher: row.homeroomTeacher,
              studentCount: row.studentCount,
              roomCode: row.roomCode,
            };
            const pos = nextList.findIndex((item) => item.id === existing.id);
            if (pos >= 0) nextList[pos] = updated;
            persistRecord(
              updated.id,
              'classroom',
              updated.jenjang,
              updated.name,
              updated.gradeLevel,
              updated as unknown as Record<string, unknown>
            );
          } else {
            const created: ClassRoomMaster = {
              id: `cls-imp-${Date.now()}-${idx}`,
              jenjang,
              name: row.name,
              gradeLevel: row.gradeLevel,
              homeroomTeacher: row.homeroomTeacher,
              studentCount: row.studentCount,
              roomCode: row.roomCode,
            };
            nextList.unshift(created);
            persistRecord(
              created.id,
              'classroom',
              created.jenjang,
              created.name,
              created.gradeLevel,
              created as unknown as Record<string, unknown>
            );
          }
        });
        return nextList;
      });

      if (schoolId && removedIds.length > 0) {
        removedIds.forEach((id) => deleteRecordFromFirestore(schoolId, id).catch(console.error));
      }

      showToast(
        `Proses Excel kelas selesai: ${toAdd.length} ditambahkan/diperbarui, ${toDeleteNames.length} dihapus.`,
        'success'
      );
    };

    if (toDeleteNames.length > 0) {
      setConfirmState({
        title: 'Proses Batch Excel Kelas / Rombel?',
        description: `Template Excel berisi ${toAdd.length} baris Tambah/Update dan ${toDeleteNames.length} baris Hapus untuk jenjang ${jenjang}.`,
        itemsSummary: [
          `Ditambah/Diperbarui: ${toAdd.length} rombel`,
          `Dihapus: ${toDeleteNames.join(', ')}`,
        ],
        confirmLabel: 'Proses Excel',
        variant: 'danger',
        action: async () => {
          executeBatch();
        },
      });
    } else {
      executeBatch();
    }
  };

  const handleSyncAllToFirestore = async () => {
    if (!firebaseUser || !schoolId) {
      showToast('Silakan hubungkan akun Google pada menu Integrasi Cloud terlebih dahulu.', 'error');
      return;
    }
    setIsSyncingFirestore(true);
    try {
      const batchTasks: Promise<void>[] = [];
      const push = (
        id: string,
        moduleType: string,
        recJenjang: Jenjang,
        title: string,
        status: string,
        payload: unknown
      ) => {
        batchTasks.push(
          syncRecordToFirestore(schoolId, {
            id,
            moduleType,
            jenjang: recJenjang,
            title,
            status,
            payload: payload as Record<string, unknown>,
          })
        );
      };

      kaldikEvents.filter((e) => e.jenjang === jenjang).forEach((ev) => push(ev.id, 'kaldik', ev.jenjang, ev.title, ev.category, ev));
      pmeEntries.filter((p) => p.jenjang === jenjang).forEach((p) => push(p.id, 'pme', p.jenjang, `${p.monthName} (${p.semester})`, p.semester, p));
      kspDocs.filter((d) => d.jenjang === jenjang).forEach((d) => push(d.id, 'ksp', d.jenjang, d.title, d.status, d));
      teachers.filter((t) => t.jenjang === jenjang).forEach((t) => push(t.id, 'teacher', t.jenjang, t.name, t.statusHadir, t));
      subjects.filter((s) => s.jenjang === jenjang).forEach((s) => push(s.id, 'subject', s.jenjang, s.name, s.category, s));
      classrooms.filter((c) => c.jenjang === jenjang).forEach((c) => push(c.id, 'classroom', c.jenjang, c.name, c.gradeLevel, c));
      schedules.filter((s) => s.jenjang === jenjang).forEach((s) => push(s.id, 'schedule', s.jenjang, `${s.day} Jam ${s.period} ${s.className}`, 'Aktif', s));
      modules.filter((m) => m.jenjang === jenjang).forEach((m) => push(m.id, 'module', m.jenjang, m.title, m.status, m));
      supervisions.filter((s) => s.jenjang === jenjang).forEach((s) => push(s.id, 'supervision', s.jenjang, s.teacherName, s.status, s));
      exams.filter((e) => e.jenjang === jenjang).forEach((e) => push(e.id, 'exam', e.jenjang, `${e.examType} ${e.subject}`, e.date, e));
      assessmentQuestions.filter((q) => q.jenjang === jenjang).forEach((q) => push(q.id, 'question', q.jenjang, q.title, q.status, q));
      studentGrades.filter((g) => g.jenjang === jenjang).forEach((g) => push(g.id, 'studentGrade', g.jenjang, `${g.studentName} - ${g.subject}`, g.semester, g));
      snbpStudents.forEach((st) => push(st.id, 'snbp', 'SMA', st.studentName, st.className, st));
      projects.filter((p) => p.jenjang === jenjang).forEach((p) => push(p.id, 'project', p.jenjang, p.title, p.category, p));
      projectDocs.filter((d) => d.jenjang === jenjang).forEach((d) => push(d.id, 'projectDoc', d.jenjang, d.title, d.docType, d));
      projectLogs.filter((l) => l.jenjang === jenjang).forEach((l) => push(l.id, 'projectLog', l.jenjang, l.projectTitle, l.stage, l));

      await Promise.all(batchTasks);
      showToast(
        `Seluruh data jenjang ${jenjang} berhasil disinkronkan ke Firestore.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyinkronkan data ke Firestore.',
        'error'
      );
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  // Workspace Drive & Sheets Handlers
  const handleRefreshDriveFolders = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) return;
    try {
      const folders = await listDriveFolders(token);
      setDriveFolders(folders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat folder Drive.', 'error');
    }
  };

  const handleRefreshDriveFiles = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) return;
    setIsLoadingDrive(true);
    try {
      const [files, folders] = await Promise.all([
        listDriveFiles(token),
        listDriveFolders(token),
      ]);
      setDriveFiles(files);
      setDriveFolders(folders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat berkas Drive.', 'error');
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleConnectWorkspace = async () => {
    try {
      const res = await connectWorkspaceWithGoogle();
      setWorkspaceUser(res.user);
      setWorkspaceConnected(true);
      showToast('Google Drive & Google Sheets berhasil dihubungkan.', 'success');
      await handleRefreshDriveFiles();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghubungkan Google Workspace.',
        'error'
      );
    }
  };

  const handleDisconnectWorkspace = async () => {
    await disconnectWorkspace();
    setWorkspaceUser(null);
    setWorkspaceConnected(false);
    setDriveFiles([]);
    setDriveFolders([]);
    showToast('Koneksi Google Drive & Sheets diputuskan.', 'info');
  };

  const ensureDriveTokenOrPrompt = async (): Promise<string | null> => {
    let token = getWorkspaceAccessToken();
    if (!token) {
      const res = await connectWorkspaceWithGoogle();
      setWorkspaceUser(res.user);
      setWorkspaceConnected(true);
      token = res.accessToken;
    }
    return token;
  };

  const handleCreateDriveFolderSetting = async (
    targetKey: 'perangkat' | 'soal' | 'projek',
    folderName: string
  ): Promise<DriveFolderItem | null> => {
    const cleanName = folderName.trim() || `KuriSmart_${targetKey}`;
    return new Promise((resolve) => {
      setConfirmState({
        title: 'Buat Folder Google Drive Baru?',
        description: `Folder "${cleanName}" akan dibuat di Google Drive Anda untuk menampung unggahan guru.`,
        itemsSummary: [`Nama Folder: ${cleanName}`, `Kategori: ${targetKey.toUpperCase()}`],
        confirmLabel: 'Buat Folder Drive',
        action: async () => {
          const token = await ensureDriveTokenOrPrompt();
          if (!token) {
            resolve(null);
            return;
          }
          const created = await createDriveFolder(token, cleanName);
          await handleRefreshDriveFolders();
          showToast(`Folder "${created.name}" berhasil dibuat di Google Drive.`, 'success');
          resolve(created);
        },
        onCancel: () => resolve(null),
      });
    });
  };

  const getSuperadminDriveTarget = (targetKey: 'perangkat' | 'soal' | 'projek') => {
    if (targetKey === 'perangkat') {
      return {
        rawIdOrUrl: schoolSettings.driveFolderPerangkatId || '',
        folderName: schoolSettings.driveFolderPerangkatName || 'KuriSmart_Perangkat_Ajar',
      };
    }
    if (targetKey === 'soal') {
      return {
        rawIdOrUrl: schoolSettings.driveFolderSoalId || '',
        folderName: schoolSettings.driveFolderSoalName || 'KuriSmart_Soal_Asesmen',
      };
    }
    return {
      rawIdOrUrl: schoolSettings.driveFolderProjekId || '',
      folderName: schoolSettings.driveFolderProjekName || 'KuriSmart_Projek_Kokurikuler',
    };
  };

  const handleUploadAssetToSuperadminDrive = async (
    targetKey: 'perangkat' | 'soal' | 'projek',
    fileName: string,
    textFallbackContent: string,
    binaryFile?: File | null
  ): Promise<DriveFileItem | null> => {
    const { rawIdOrUrl, folderName } = getSuperadminDriveTarget(targetKey);
    const displayFileName = binaryFile ? binaryFile.name : fileName;

    return new Promise((resolve) => {
      setConfirmState({
        title: 'Simpan Berkas ke Google Drive Tujuan?',
        description: `Berkas "${displayFileName}" akan diunggah dan disimpan ke folder Google Drive yang ditetapkan Superadmin ("${folderName}").`,
        itemsSummary: [
          `Berkas: ${displayFileName}`,
          `Folder Tujuan: ${folderName}${rawIdOrUrl ? ` (${extractDriveFolderId(rawIdOrUrl)})` : ''}`,
        ],
        confirmLabel: 'Simpan ke Google Drive',
        action: async () => {
          const token = await ensureDriveTokenOrPrompt();
          if (!token) {
            resolve(null);
            return;
          }
          const explicitFolderId = extractDriveFolderId(rawIdOrUrl);
          let targetFolderId: string =
            explicitFolderId || (await ensureNamedSubfolder(token, folderName)).id;

          let uploaded: DriveFileItem;
          try {
            if (binaryFile) {
              uploaded = await uploadBinaryFileToDrive(
                token,
                binaryFile,
                binaryFile.name,
                targetFolderId
              );
            } else {
              uploaded = await uploadDocumentToDrive(
                token,
                fileName,
                textFallbackContent,
                targetFolderId
              );
            }
          } catch (uploadErr) {
            if (explicitFolderId) {
              targetFolderId = (await ensureNamedSubfolder(token, folderName)).id;
              if (binaryFile) {
                uploaded = await uploadBinaryFileToDrive(
                  token,
                  binaryFile,
                  binaryFile.name,
                  targetFolderId
                );
              } else {
                uploaded = await uploadDocumentToDrive(
                  token,
                  fileName,
                  textFallbackContent,
                  targetFolderId
                );
              }
            } else {
              throw uploadErr;
            }
          }

          showToast(
            `"${uploaded.name}" berhasil disimpan ke folder "${folderName}" di Google Drive.`,
            'success'
          );
          await handleRefreshDriveFiles();
          resolve(uploaded);
        },
        onCancel: () => resolve(null),
      });
    });
  };

  const handleUploadTextToDrive = async (
    fileName: string,
    content: string
  ): Promise<DriveFileItem | null> => {
    return new Promise((resolve) => {
      setConfirmState({
        title: 'Unggah Dokumen ke Google Drive?',
        description: `Berkas "${fileName}" akan disimpan ke folder "KuriSmart Repository" pada akun Google Drive Anda.`,
        itemsSummary: [`Nama Berkas: ${fileName}`, 'Folder Tujuan: KuriSmart Repository'],
        confirmLabel: 'Ya, Unggah ke Drive',
        action: async () => {
          const token = await ensureDriveTokenOrPrompt();
          if (!token) {
            resolve(null);
            return;
          }
          const folderId = await ensureKuriSmartFolder(token);
          const uploaded = await uploadDocumentToDrive(token, fileName, content, folderId);
          showToast(`"${uploaded.name}" berhasil disimpan ke Google Drive.`, 'success');
          await handleRefreshDriveFiles();
          resolve(uploaded);
        },
        onCancel: () => resolve(null),
      });
    });
  };

  const handleExportGoogleSheet = (
    title: string,
    tabName: string,
    headers: string[],
    rows: (string | number)[][]
  ) => {
    setConfirmState({
      title: 'Buat Google Spreadsheet Baru?',
      description: `KuriSmart akan membuat berkas Google Sheets baru berjudul "${title}" berisi ${rows.length} baris data.`,
      itemsSummary: [
        `Judul Spreadsheet: ${title}`,
        `Tab Sheet: ${tabName}`,
        `Jumlah Baris Data: ${rows.length} baris`,
      ],
      confirmLabel: 'Buat Spreadsheet',
      action: async () => {
        const token = await ensureDriveTokenOrPrompt();
        if (!token) return;
        const created = await createSpreadsheetReport(token, title, tabName, headers, rows);
        setLastCreatedSheetUrl(created.spreadsheetUrl);
        showToast('Spreadsheet berhasil dibuat di Google Sheets!', 'success');
        await handleRefreshDriveFiles();
      },
    });
  };

  const handleRequestDeleteDriveFile = (file: DriveFileItem) => {
    setConfirmState({
      title: 'Hapus Berkas dari Google Drive?',
      description: `Apakah Anda yakin ingin menghapus berkas "${file.name}" secara permanen dari Google Drive? Tindakan ini tidak dapat dibatalkan.`,
      itemsSummary: [`Nama File: ${file.name}`, `ID Drive: ${file.id}`],
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      action: async () => {
        const token = await ensureDriveTokenOrPrompt();
        if (!token) return;
        await deleteDriveFile(token, file.id);
        showToast(`Berkas "${file.name}" telah dihapus dari Google Drive.`, 'info');
        await handleRefreshDriveFiles();
      },
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operasi gagal dijalankan.', 'error');
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  };

  const cancelConfirmedAction = () => {
    if (confirmLoading) return;
    confirmState?.onCancel?.();
    setConfirmState(null);
  };

  // Loading state while checking auth bootstrap status
  if (authBootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Memuat portal KuriSmart...
      </div>
    );
  }

  // Login Starting Page
  if (!currentUser) {
    return (
      <>
        <LoginPage
          schoolSettings={schoolSettings}
          needsBootstrap={needsBootstrap}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onLoginSuccess={handleLoginSuccess}
          onGoogleLogin={handleSignInGoogle}
        />
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-xs font-medium shadow-lg ${
              toast.tone === 'success'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : toast.tone === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.text}
          </div>
        )}
      </>
    );
  }

  // Filtered datasets for active Jenjang
  const jKaldik = kaldikEvents.filter((e) => e.jenjang === jenjang);
  const jPme = pmeEntries.filter((p) => p.jenjang === jenjang);
  const jKsp = kspDocs.filter((d) => d.jenjang === jenjang);
  const jSubjects = subjects.filter((s) => s.jenjang === jenjang);
  const jTeachers = teachers.filter((t) => t.jenjang === jenjang);
  const jClassrooms = classrooms.filter((c) => c.jenjang === jenjang);
  const jSchedules = schedules.filter((s) => s.jenjang === jenjang);
  const jSubstitutes = substitutes.filter((s) => s.jenjang === jenjang);
  const jModules = modules.filter((m) => m.jenjang === jenjang);
  const jSupervisions = supervisions.filter((s) => s.jenjang === jenjang);
  const jExams = exams.filter((e) => e.jenjang === jenjang);
  const jQuestions = assessmentQuestions.filter((q) => q.jenjang === jenjang);
  const jStudentGrades = studentGrades.filter((g) => g.jenjang === jenjang);
  const jProjects = projects.filter((p) => p.jenjang === jenjang);
  const jProjectDocs = projectDocs.filter((d) => d.jenjang === jenjang);
  const jProjectLogs = projectLogs.filter((l) => l.jenjang === jenjang);

  const canManageMaster = role === 'wakasek' || role === 'staff_kurikulum';

  // Restore / Download / Delete Backup Handlers
  const applyRestoredPayload = async (payload: AcademicBackupPayload, sourceLabel: string) => {
    setIsRestoring(true);
    try {
      await createBackupSnapshot('pre_restore', `Cadangan Sebelum Restore (${sourceLabel})`);

      if (Array.isArray(payload.kaldikEvents)) setKaldikEvents(payload.kaldikEvents);
      if (Array.isArray(payload.pmeEntries)) setPmeEntries(payload.pmeEntries);
      if (Array.isArray(payload.kspDocs)) setKspDocs(payload.kspDocs);
      if (Array.isArray(payload.subjects)) setSubjects(payload.subjects);
      if (Array.isArray(payload.teachers)) setTeachers(payload.teachers);
      if (Array.isArray(payload.classrooms)) setClassrooms(payload.classrooms);
      if (Array.isArray(payload.schedules)) setSchedules(payload.schedules);
      if (Array.isArray(payload.substitutes)) setSubstitutes(payload.substitutes);
      if (Array.isArray(payload.modules)) setModules(payload.modules);
      if (Array.isArray(payload.supervisions)) setSupervisions(payload.supervisions);
      if (Array.isArray(payload.exams)) setExams(payload.exams);
      if (Array.isArray(payload.assessmentQuestions)) setAssessmentQuestions(payload.assessmentQuestions);
      if (Array.isArray(payload.studentGrades)) setStudentGrades(payload.studentGrades);
      if (Array.isArray(payload.snbpStudents)) setSnbpStudents(payload.snbpStudents);
      if (Array.isArray(payload.projects)) setProjects(payload.projects);
      if (Array.isArray(payload.projectDocs)) setProjectDocs(payload.projectDocs);
      if (Array.isArray(payload.projectLogs)) setProjectLogs(payload.projectLogs);
      if (Array.isArray(payload.projectTypes) && payload.projectTypes.length > 0) {
        setProjectTypes(payload.projectTypes);
      }
      if (Array.isArray(payload.notifications)) setNotifications(payload.notifications);

      if (payload.schoolSettings) {
        const safeJ: Jenjang = isValidJenjang(payload.schoolSettings.jenjang)
          ? payload.schoolSettings.jenjang
          : jenjang;
        const mergedSettings = {
          ...DEFAULT_SCHOOL_SETTINGS,
          ...payload.schoolSettings,
          jenjang: safeJ,
        };
        setSchoolSettings(mergedSettings);
        setJenjang(safeJ);
        if (authToken) {
          fetch('/api/school-settings', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(mergedSettings),
          }).catch(() => {});
        }
      }

      showToast(`Seluruh data berhasil dipulihkan dari "${sourceLabel}".`, 'success');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleDownloadBackupJson = async (backupId?: string) => {
    let snapshot: AcademicBackupSnapshot | null = null;
    if (backupId) {
      const localMatch = readLocalBackups().find((b) => b.id === backupId);
      if (localMatch) {
        snapshot = localMatch;
      } else if (authToken) {
        try {
          const res = await fetch(`/api/backups/${encodeURIComponent(backupId)}`, {
            headers: { Authorization: `Bearer ${authToken}` },
          });
          if (res.ok) {
            const json = await res.json();
            if (json.backup?.data) snapshot = json.backup;
          }
        } catch {
          // ignore
        }
      }
    } else {
      const payload = buildBackupPayload();
      snapshot = {
        id: `bak-export-${Date.now()}`,
        label: `Backup Lengkap KuriSmart TA ${schoolSettings.academicYear}`,
        reason: 'manual',
        academicYear: schoolSettings.academicYear,
        semester: schoolSettings.semester,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.name || 'Kurikulum',
        stats: {
          teachers: payload.teachers.length,
          subjects: payload.subjects.length,
          classrooms: payload.classrooms.length,
          schedules: payload.schedules.length,
          modules: payload.modules.length,
          studentGrades: payload.studentGrades.length,
          projects: payload.projects.length,
          kaldikEvents: payload.kaldikEvents.length,
        },
        data: payload,
      };
    }

    if (!snapshot) {
      showToast('Data snapshot backup tidak ditemukan.', 'error');
      return;
    }

    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KuriSmart_Backup_${snapshot.academicYear.replace('/', '-')}_${snapshot.createdAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('File backup (.json) berhasil diunduh.', 'success');
  };

  const handleRestoreBackup = (summary: AcademicBackupSummary) => {
    setConfirmState({
      title: 'Pulihkan Sistem dari Snapshot Backup?',
      description: `Data saat ini akan digantikan oleh snapshot "${summary.label}" (TA ${summary.academicYear}). KuriSmart otomatis membuat backup keamanan pra-restore terlebih dahulu.`,
      itemsSummary: [
        `Snapshot: ${summary.label}`,
        `Tahun Ajaran: ${summary.academicYear} (${summary.semester})`,
        `Data: ${summary.stats.teachers} Guru, ${summary.stats.schedules} Jadwal, ${summary.stats.studentGrades} Nilai`,
      ],
      confirmLabel: 'Ya, Pulihkan Data',
      variant: 'danger',
      action: async () => {
        let payload: AcademicBackupPayload | null = null;
        if (authToken) {
          try {
            const res = await fetch(`/api/backups/${encodeURIComponent(summary.id)}`, {
              headers: { Authorization: `Bearer ${authToken}` },
            });
            if (res.ok) {
              const json = await res.json();
              if (json.backup?.data) payload = json.backup.data;
            }
          } catch {
            // fallback to localStorage below
          }
        }
        if (!payload) {
          const localSnap = readLocalBackups().find((b) => b.id === summary.id);
          if (localSnap?.data) payload = localSnap.data;
        }
        if (!payload) {
          throw new Error('Payload snapshot tidak ditemukan di server maupun cache lokal.');
        }
        await applyRestoredPayload(payload, summary.label);
      },
    });
  };

  const handleRestoreFromJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const payload: AcademicBackupPayload | undefined =
          parsed?.data && typeof parsed.data === 'object'
            ? parsed.data
            : parsed?.schoolSettings && Array.isArray(parsed?.teachers)
            ? parsed
            : undefined;
        if (!payload || !payload.schoolSettings) {
          showToast('Format file backup JSON tidak valid.', 'error');
          return;
        }
        setConfirmState({
          title: 'Pulihkan Data dari File Backup (.json)?',
          description: `Seluruh data KuriSmart akan dipulihkan dari berkas "${file.name}". Snapshot keamanan dibuat otomatis sebelum pemulihan.`,
          itemsSummary: [
            `Berkas: ${file.name}`,
            `Sekolah: ${payload.schoolSettings.schoolName} (${payload.schoolSettings.academicYear})`,
            `Cakupan: ${payload.teachers?.length || 0} Guru, ${payload.schedules?.length || 0} Jadwal, ${payload.studentGrades?.length || 0} Nilai`,
          ],
          confirmLabel: 'Pulihkan dari File',
          variant: 'danger',
          action: async () => {
            await applyRestoredPayload(payload, file.name);
          },
        });
      } catch {
        showToast('Gagal membaca file backup JSON. Pastikan berkas tidak rusak.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteBackup = (summary: AcademicBackupSummary) => {
    setConfirmState({
      title: 'Hapus Snapshot Backup?',
      description: `Snapshot "${summary.label}" akan dihapus dari riwayat backup.`,
      itemsSummary: [`Label: ${summary.label}`, `TA: ${summary.academicYear}`],
      confirmLabel: 'Hapus Snapshot',
      variant: 'danger',
      action: async () => {
        if (authToken) {
          await fetch(`/api/backups/${encodeURIComponent(summary.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
        const nextLocal = readLocalBackups().filter((b) => b.id !== summary.id);
        writeLocalBackups(nextLocal);
        setBackups((prev) => prev.filter((b) => b.id !== summary.id));
        showToast(`Snapshot "${summary.label}" dihapus.`, 'info');
      },
    });
  };

  const handleUploadBackupToDrive = async () => {
    const payload = buildBackupPayload();
    const snap: AcademicBackupSnapshot = {
      id: `bak-drive-${Date.now()}`,
      label: `Backup Drive TA ${schoolSettings.academicYear}`,
      reason: 'manual',
      academicYear: schoolSettings.academicYear,
      semester: schoolSettings.semester,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.name || 'Kurikulum',
      stats: {
        teachers: payload.teachers.length,
        subjects: payload.subjects.length,
        classrooms: payload.classrooms.length,
        schedules: payload.schedules.length,
        modules: payload.modules.length,
        studentGrades: payload.studentGrades.length,
        projects: payload.projects.length,
        kaldikEvents: payload.kaldikEvents.length,
      },
      data: payload,
    };
    const fileName = `KuriSmart_Backup_${schoolSettings.academicYear.replace('/', '-')}_${snap.createdAt.slice(0, 10)}.json`;
    await handleUploadTextToDrive(fileName, JSON.stringify(snap, null, 2));
  };

  // Drive upload helpers per category
  const uploadModuleToSuperadminDrive = async (mod: TeachingModule, file?: File | null) => {
    const uploaded = await handleUploadAssetToSuperadminDrive(
      'perangkat',
      `${mod.docType}_${mod.subject}_${mod.gradeLevel}.txt`,
      `PERANGKAT AJAR KURISMART (${mod.jenjang})\nSekolah: ${schoolSettings.schoolName}\nJenis: ${mod.docType}\nJudul: ${mod.title}\nGuru: ${mod.teacherName}\nMapel: ${mod.subject} (${mod.gradeLevel})\nStatus: ${mod.status}\nCatatan: ${mod.reviewNote || '-'}`,
      file
    );
    if (uploaded) {
      setModules((prev) =>
        prev.map((m) =>
          m.id === mod.id
            ? { ...m, driveUrl: uploaded.webViewLink, driveFileId: uploaded.id }
            : m
        )
      );
      persistRecord(
        mod.id,
        'module',
        mod.jenjang,
        mod.title,
        mod.status,
        {
          ...mod,
          driveUrl: uploaded.webViewLink,
          driveFileId: uploaded.id,
        } as unknown as Record<string, unknown>
      );
    }
  };

  const uploadQuestionToSuperadminDrive = async (
    q: AssessmentQuestion,
    file?: File | null
  ) => {
    const uploaded = await handleUploadAssetToSuperadminDrive(
      'soal',
      `${q.examType}_${q.subject}_${q.gradeLevel}.txt`,
      `NASKAH SOAL ASESMEN KURISMART (${q.jenjang})\nSekolah: ${schoolSettings.schoolName}\nJenis Ujian: ${q.examType}\nJudul: ${q.title}\nGuru Penyusun: ${q.teacherName}\nMapel: ${q.subject} (${q.gradeLevel})\nStatus: ${q.status}\nCatatan: ${q.notes || '-'}`,
      file
    );
    if (uploaded) {
      setAssessmentQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id
            ? { ...item, driveUrl: uploaded.webViewLink, driveFileId: uploaded.id }
            : item
        )
      );
      persistRecord(
        q.id,
        'question',
        q.jenjang,
        q.title,
        q.status,
        {
          ...q,
          driveUrl: uploaded.webViewLink,
          driveFileId: uploaded.id,
        } as unknown as Record<string, unknown>
      );
    }
  };

  const uploadProjectDocToSuperadminDrive = async (
    docItem: ProjectModuleDoc,
    file?: File | null
  ) => {
    const uploaded = await handleUploadAssetToSuperadminDrive(
      'projek',
      `${docItem.docType}_${docItem.title.replace(/[^\w\s-]/g, '')}.txt`,
      `PERANGKAT PROJEK KOKURIKULER KURISMART (${docItem.jenjang})\nSekolah: ${schoolSettings.schoolName}\nProjek: ${docItem.projectTitle}\nJenis: ${docItem.docType}\nJudul: ${docItem.title}\nPenyusun: ${docItem.teacherName}\nCatatan: ${docItem.notes || '-'}`,
      file
    );
    if (uploaded) {
      setProjectDocs((prev) =>
        prev.map((d) =>
          d.id === docItem.id
            ? { ...d, driveUrl: uploaded.webViewLink, driveFileId: uploaded.id }
            : d
        )
      );
      persistRecord(
        docItem.id,
        'projectDoc',
        docItem.jenjang,
        docItem.title,
        docItem.docType,
        {
          ...docItem,
          driveUrl: uploaded.webViewLink,
          driveFileId: uploaded.id,
        } as unknown as Record<string, unknown>
      );
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        jenjang={jenjang}
        role={role}
        schoolSettings={schoolSettings}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeModule={activeModule}
          jenjang={jenjang}
          role={role}
          currentUser={currentUser}
          schoolSettings={schoolSettings}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onMarkOneRead={(id) =>
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, read: true } : n))
            )
          }
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardModule
              jenjang={jenjang}
              role={role}
              schoolSettings={schoolSettings}
              subjects={jSubjects}
              teachers={jTeachers}
              classrooms={jClassrooms}
              modules={jModules}
              studentGrades={jStudentGrades}
              supervisions={jSupervisions}
              substitutes={jSubstitutes}
              schedules={jSchedules}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'kaldik' && (
            <KaldikKspModule
              jenjang={jenjang}
              role={role}
              events={jKaldik}
              pmeEntries={jPme}
              kspDocs={jKsp}
              workspaceConnected={workspaceConnected}
              onAddEvent={(ev) => {
                const newEv: KaldikEvent = { ...ev, id: `kd-${Date.now()}` };
                setKaldikEvents((prev) => [...prev, newEv]);
                persistRecord(
                  newEv.id,
                  'kaldik',
                  newEv.jenjang,
                  newEv.title,
                  newEv.category,
                  newEv as unknown as Record<string, unknown>
                );
                showToast('Agenda Kaldik berhasil ditambahkan.', 'success');
              }}
              onUpdateEvent={(id, patch) => {
                setKaldikEvents((prev) =>
                  prev.map((e) => (e.id === id ? { ...e, ...patch } : e))
                );
              }}
              onDeleteEvent={(id) => {
                setKaldikEvents((prev) => prev.filter((e) => e.id !== id));
                if (schoolId) deleteRecordFromFirestore(schoolId, id).catch(console.error);
                showToast('Agenda Kaldik dihapus.', 'info');
              }}
              onInitPmeTemplate={(targetSemester) => {
                const ganjilMonths = ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                const genapMonths = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'];
                const months = targetSemester === 'Ganjil' ? ganjilMonths : genapMonths;
                const defaultJp = jenjang === 'SD' ? 32 : jenjang === 'SMP' ? 38 : 42;
                const newEntries: PmeMonthEntry[] = months.map((m, idx) => ({
                  id: `pme-${jenjang}-${targetSemester}-${Date.now()}-${idx}`,
                  jenjang,
                  semester: targetSemester,
                  monthName: m,
                  monthOrder: idx + 1,
                  totalWeeks: idx === 1 || idx === 3 ? 5 : 4,
                  nonEffectiveWeeks: idx === 0 || idx === 5 ? 1 : 0,
                  jpPerWeek: defaultJp,
                  note:
                    idx === 0
                      ? 'MPLS / Awal Semester'
                      : idx === 5
                      ? 'Asesmen Akhir & Libur Semester'
                      : 'KBM Reguler',
                }));
                setPmeEntries((prev) => [
                  ...prev.filter((p) => !(p.jenjang === jenjang && p.semester === targetSemester)),
                  ...newEntries,
                ]);
                newEntries.forEach((entry) =>
                  persistRecord(
                    entry.id,
                    'pme',
                    entry.jenjang,
                    `${entry.monthName} (${entry.semester})`,
                    entry.semester,
                    entry as unknown as Record<string, unknown>
                  )
                );
                showToast(
                  `Template 6 bulan PME Semester ${targetSemester} berhasil dimuat.`,
                  'success'
                );
              }}
              onAddPmeEntry={(entry) => {
                const created: PmeMonthEntry = { ...entry, id: `pme-${Date.now()}` };
                setPmeEntries((prev) => [...prev, created]);
                persistRecord(
                  created.id,
                  'pme',
                  created.jenjang,
                  `${created.monthName} (${created.semester})`,
                  created.semester,
                  created as unknown as Record<string, unknown>
                );
                showToast(`Data PME bulan ${created.monthName} ditambahkan.`, 'success');
              }}
              onUpdatePmeEntry={(id, patch) => {
                const existing = pmeEntries.find((p) => p.id === id);
                const updated = existing ? { ...existing, ...patch } : null;
                setPmeEntries((prev) =>
                  prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
                );
                if (updated) {
                  persistRecord(
                    updated.id,
                    'pme',
                    updated.jenjang,
                    `${updated.monthName} (${updated.semester})`,
                    updated.semester,
                    updated as unknown as Record<string, unknown>
                  );
                }
              }}
              onDeletePmeEntry={(id) => {
                setPmeEntries((prev) => prev.filter((p) => p.id !== id));
                if (schoolId) deleteRecordFromFirestore(schoolId, id).catch(console.error);
                showToast('Baris perhitungan PME dihapus.', 'info');
              }}
              onAddKspDoc={(docItem) => {
                const newDoc: KspDocument = { ...docItem, id: `ksp-${Date.now()}` };
                setKspDocs((prev) => [newDoc, ...prev]);
                persistRecord(
                  newDoc.id,
                  'ksp',
                  newDoc.jenjang,
                  newDoc.title,
                  newDoc.status,
                  newDoc as unknown as Record<string, unknown>
                );
                showToast('Dokumen KSP disimpan ke repositori.', 'success');
              }}
              onUpdateKspDoc={(id, patch) => {
                setKspDocs((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
                );
                showToast('Dokumen KSP berhasil diperbarui.', 'success');
              }}
              onDeleteKspDoc={(docItem) => {
                setConfirmState({
                  title: 'Hapus Dokumen KSP?',
                  description: `Dokumen "${docItem.title}" (${docItem.version}) akan dihapus dari repositori KSP jenjang ${docItem.jenjang}.`,
                  itemsSummary: [
                    `Judul: ${docItem.title}`,
                    `Kategori: ${docItem.category}`,
                    `Versi: ${docItem.version}`,
                  ],
                  confirmLabel: 'Hapus Dokumen',
                  variant: 'danger',
                  action: async () => {
                    setKspDocs((prev) => prev.filter((d) => d.id !== docItem.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, docItem.id).catch(console.error);
                    showToast(`Dokumen KSP "${docItem.title}" dihapus.`, 'info');
                  },
                });
              }}
              onUpdateKspStatus={(id, status) => {
                setKspDocs((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, status } : d))
                );
                showToast(`Status dokumen KSP diperbarui menjadi ${status}.`, 'success');
              }}
              onUploadKspToDrive={async (docItem) => {
                const uploaded = await handleUploadTextToDrive(
                  `${docItem.title.replace(/[^\w\s-]/g, '')}.txt`,
                  `DOKUMEN KSP KURISMART (${docItem.jenjang})\nSekolah: ${schoolSettings.schoolName}\nKepala Sekolah: ${schoolSettings.principalName}\nJudul: ${docItem.title}\nKategori: ${docItem.category}\nVersi: ${docItem.version}\nStatus: ${docItem.status}\nDiunggah oleh: ${docItem.uploadedBy}`
                );
                if (uploaded) {
                  setKspDocs((prev) =>
                    prev.map((d) =>
                      d.id === docItem.id
                        ? { ...d, driveUrl: uploaded.webViewLink, driveFileId: uploaded.id }
                        : d
                    )
                  );
                }
              }}
            />
          )}

          {activeModule === 'jadwal' && (
            <TimetablingModule
              jenjang={jenjang}
              role={role}
              authToken={authToken}
              teachers={jTeachers}
              subjects={jSubjects}
              classrooms={jClassrooms}
              schedules={jSchedules}
              substitutes={jSubstitutes}
              onAddTeacherAllocation={handleAddTeacher}
              onUpdateTeacherHours={(id, teachingHours, additionalHours) => {
                setTeachers((prev) =>
                  prev.map((t) =>
                    t.id === id ? { ...t, teachingHours, additionalHours } : t
                  )
                );
              }}
              onAddScheduleSlot={(slot) => {
                const newSlot: ScheduleSlot = { ...slot, id: `sch-${Date.now()}` };
                setSchedules((prev) => [...prev, newSlot]);
                persistRecord(
                  newSlot.id,
                  'schedule',
                  newSlot.jenjang,
                  `${newSlot.day} Jam ${newSlot.period} ${newSlot.className}`,
                  'Aktif',
                  newSlot as unknown as Record<string, unknown>
                );
                pushNotification({
                  jenjang: newSlot.jenjang,
                  recipientName: newSlot.teacherName,
                  title: `Jadwal Mengajar Baru (${newSlot.className})`,
                  message: `Ditambahkan jadwal ${newSlot.subject} pada ${newSlot.day} Jam ke-${newSlot.period} di ${newSlot.room}.`,
                  category: 'Perubahan Jadwal',
                });
                showToast('Slot jadwal ditambahkan & notifikasi dikirim ke guru.', 'success');
              }}
              onApplyAiSchedule={(slots, replaceExisting) => {
                const generated: ScheduleSlot[] = slots.map((s, idx) => ({
                  ...s,
                  id: `sch-ai-${Date.now()}-${idx}`,
                }));
                setSchedules((prev) => {
                  const kept = replaceExisting
                    ? prev.filter((item) => item.jenjang !== jenjang)
                    : prev;
                  return [...kept, ...generated];
                });
                generated.forEach((slot) =>
                  persistRecord(
                    slot.id,
                    'schedule',
                    slot.jenjang,
                    `${slot.day} Jam ${slot.period} ${slot.className}`,
                    'Aktif',
                    slot as unknown as Record<string, unknown>
                  )
                );
                showToast(
                  `${generated.length} slot jadwal otomatis AI diterapkan untuk jenjang ${jenjang}.`,
                  'success'
                );
              }}
              onDeleteScheduleSlot={(id) => {
                setSchedules((prev) => prev.filter((s) => s.id !== id));
                if (schoolId) deleteRecordFromFirestore(schoolId, id).catch(console.error);
                showToast('Slot jadwal dihapus.', 'info');
              }}
              onAssignSubstitute={(subId, subTeacherId, subTeacherName, notes) => {
                const targetSub = substitutes.find((s) => s.id === subId);
                setSubstitutes((prev) =>
                  prev.map((s) =>
                    s.id === subId
                      ? {
                          ...s,
                          substituteTeacherId: subTeacherId,
                          substituteTeacherName: subTeacherName,
                          status: 'Ditugaskan',
                        }
                      : s
                  )
                );
                if (targetSub) {
                  pushNotification({
                    jenjang: targetSub.jenjang,
                    recipientName: subTeacherName,
                    title: `Tugas Guru Pengganti Kelas ${targetSub.className}`,
                    message: `Anda ditugaskan menggantikan ${targetSub.absentTeacherName} pada ${targetSub.day} Jam ke-${targetSub.period} (${targetSub.subject}). Catatan: ${notes}`,
                    category: 'Jadwal Pengganti',
                  });
                }
                showToast(
                  `Guru pengganti ${subTeacherName} ditugaskan & notifikasi terkirim.`,
                  'success'
                );
              }}
              onCreateSubstituteRequest={(req) => {
                const newSub: SubstituteAssignment = { ...req, id: `sub-${Date.now()}` };
                setSubstitutes((prev) => [newSub, ...prev]);
                setTeachers((prev) =>
                  prev.map((t) =>
                    t.id === req.absentTeacherId ? { ...t, statusHadir: req.reason } : t
                  )
                );
                showToast('Data guru berhalangan dicatat. Silakan pilih guru piket.', 'info');
              }}
              onExportGoogleSheet={handleExportGoogleSheet}
            />
          )}

          {activeModule === 'perangkat' && (
            <PerangkatSupervisiModule
              jenjang={jenjang}
              role={role}
              principalName={schoolSettings.principalName}
              teachers={jTeachers}
              subjects={jSubjects}
              classrooms={jClassrooms}
              modules={jModules}
              supervisions={jSupervisions}
              driveTargetFolderName={schoolSettings.driveFolderPerangkatName}
              driveTargetFolderId={schoolSettings.driveFolderPerangkatId}
              onAddModule={async (mod, file) => {
                const newMod: TeachingModule = { ...mod, id: `mod-${Date.now()}` };
                setModules((prev) => [newMod, ...prev]);
                persistRecord(
                  newMod.id,
                  'module',
                  newMod.jenjang,
                  newMod.title,
                  newMod.status,
                  newMod as unknown as Record<string, unknown>
                );
                showToast('Perangkat ajar berhasil ditambahkan.', 'success');
                if (file) {
                  await uploadModuleToSuperadminDrive(newMod, file);
                }
              }}
              onUpdateModule={async (id, mod, file) => {
                const updatedMod: TeachingModule = { ...mod, id };
                setModules((prev) =>
                  prev.map((item) => (item.id === id ? updatedMod : item))
                );
                persistRecord(
                  updatedMod.id,
                  'module',
                  updatedMod.jenjang,
                  updatedMod.title,
                  updatedMod.status,
                  updatedMod as unknown as Record<string, unknown>
                );
                showToast('Perangkat ajar berhasil diperbarui.', 'success');
                if (file) {
                  await uploadModuleToSuperadminDrive(updatedMod, file);
                }
              }}
              onDeleteModule={(mod) => {
                setConfirmState({
                  title: 'Hapus Perangkat Ajar?',
                  description: `Perangkat "${mod.title}" (${mod.docType}) milik ${mod.teacherName} akan dihapus.`,
                  itemsSummary: [
                    `Jenis: ${mod.docType}`,
                    `Judul: ${mod.title}`,
                    `Guru: ${mod.teacherName}`,
                  ],
                  confirmLabel: 'Hapus Perangkat',
                  variant: 'danger',
                  action: async () => {
                    setModules((prev) => prev.filter((item) => item.id !== mod.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, mod.id).catch(console.error);
                    showToast(`Perangkat ajar "${mod.title}" dihapus.`, 'info');
                  },
                });
              }}
              onUpdateModuleStatus={(id, status: ModuleReviewStatus, reviewNote: string) => {
                const target = modules.find((m) => m.id === id);
                setModules((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, status, reviewNote } : m))
                );
                if (target) {
                  persistRecord(
                    target.id,
                    'module',
                    target.jenjang,
                    target.title,
                    status,
                    { ...target, status, reviewNote } as unknown as Record<string, unknown>
                  );
                  pushNotification({
                    jenjang: target.jenjang,
                    recipientName: target.teacherName,
                    title: `Review ${target.docType}: ${status}`,
                    message: `${target.title} berstatus "${status}". Catatan: ${reviewNote}`,
                    category: 'Review Perangkat',
                  });
                }
                showToast(`Perangkat ajar diperbarui ke status "${status}".`, 'success');
              }}
              onAddSupervision={(sup) => {
                const newSup: SupervisionRecord = { ...sup, id: `sup-${Date.now()}` };
                setSupervisions((prev) => [newSup, ...prev]);
                persistRecord(
                  newSup.id,
                  'supervision',
                  newSup.jenjang,
                  newSup.teacherName,
                  newSup.status,
                  newSup as unknown as Record<string, unknown>
                );
                showToast('Jadwal supervisi kelas berhasil dibuat.', 'success');
              }}
              onUpdateSupervision={(id, patch) => {
                const existing = supervisions.find((s) => s.id === id);
                const updated = existing ? { ...existing, ...patch } : null;
                setSupervisions((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
                );
                if (updated) {
                  persistRecord(
                    updated.id,
                    'supervision',
                    updated.jenjang,
                    updated.teacherName,
                    updated.status,
                    updated as unknown as Record<string, unknown>
                  );
                }
                showToast('Jadwal supervisi kelas berhasil diperbarui.', 'success');
              }}
              onDeleteSupervision={(sup) => {
                setConfirmState({
                  title: 'Hapus Jadwal Supervisi?',
                  description: `Jadwal supervisi untuk ${sup.teacherName} (${sup.subject} · ${sup.className}) akan dihapus.`,
                  itemsSummary: [
                    `Guru: ${sup.teacherName}`,
                    `Mapel & Kelas: ${sup.subject} · ${sup.className}`,
                    `Tanggal: ${sup.date}`,
                  ],
                  confirmLabel: 'Hapus Supervisi',
                  variant: 'danger',
                  action: async () => {
                    setSupervisions((prev) => prev.filter((item) => item.id !== sup.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, sup.id).catch(console.error);
                    showToast(`Jadwal supervisi ${sup.teacherName} dihapus.`, 'info');
                  },
                });
              }}
              onSaveSupervisionScores={(id, scores: SupervisionScores, notes: string) => {
                const totalScore = Math.round(
                  ((scores.perencanaan +
                    scores.pembukaan +
                    scores.intiDiferensiasi +
                    scores.asesmenPenutup) /
                    16) *
                    100
                );
                const predicate: SupervisionRecord['predicate'] =
                  totalScore >= 90 ? 'Amat Baik' : totalScore >= 75 ? 'Baik' : 'Cukup';
                const target = supervisions.find((s) => s.id === id);
                setSupervisions((prev) =>
                  prev.map((s) =>
                    s.id === id
                      ? { ...s, status: 'Selesai', scores, totalScore, predicate, notes }
                      : s
                  )
                );
                if (target) {
                  persistRecord(
                    target.id,
                    'supervision',
                    target.jenjang,
                    target.teacherName,
                    'Selesai',
                    {
                      ...target,
                      status: 'Selesai',
                      scores,
                      totalScore,
                      predicate,
                      notes,
                    } as unknown as Record<string, unknown>
                  );
                  pushNotification({
                    jenjang: target.jenjang,
                    recipientName: target.teacherName,
                    title: 'Hasil Supervisi Kelas Digital Terbit',
                    message: `Supervisi ${target.subject} (${target.className}) selesai dengan skor ${totalScore}/100 (${predicate}).`,
                    category: 'Supervisi',
                  });
                }
                showToast(`Skor supervisi ${totalScore}/100 (${predicate}) disimpan.`, 'success');
              }}
              onUploadModuleToDrive={uploadModuleToSuperadminDrive}
            />
          )}

          {activeModule === 'asesmen' && (
            <AsesmenRaporModule
              jenjang={jenjang}
              role={role}
              semester={schoolSettings.semester}
              academicYear={schoolSettings.academicYear}
              schoolAccreditation={schoolSettings.accreditation}
              teachers={jTeachers}
              subjects={jSubjects}
              classrooms={jClassrooms}
              exams={jExams}
              questions={jQuestions}
              studentGrades={jStudentGrades}
              snbpStudents={snbpStudents}
              driveTargetFolderName={schoolSettings.driveFolderSoalName}
              driveTargetFolderId={schoolSettings.driveFolderSoalId}
              onAddExam={(ex) => {
                const newEx: ExamSchedule = { ...ex, id: `ex-${Date.now()}` };
                setExams((prev) => [...prev, newEx]);
                persistRecord(
                  newEx.id,
                  'exam',
                  newEx.jenjang,
                  `${newEx.examType} ${newEx.subject}`,
                  newEx.date,
                  newEx as unknown as Record<string, unknown>
                );
                showToast('Sesi jadwal ujian berhasil ditambahkan.', 'success');
              }}
              onUpdateExam={(id, ex) => {
                const updated: ExamSchedule = { ...ex, id };
                setExams((prev) => prev.map((item) => (item.id === id ? updated : item)));
                persistRecord(
                  updated.id,
                  'exam',
                  updated.jenjang,
                  `${updated.examType} ${updated.subject}`,
                  updated.date,
                  updated as unknown as Record<string, unknown>
                );
                showToast('Jadwal ujian berhasil diperbarui.', 'success');
              }}
              onDeleteExam={(ex) => {
                setConfirmState({
                  title: 'Hapus Jadwal Ujian?',
                  description: `Sesi ${ex.examType} mata pelajaran ${ex.subject} (${ex.date}) akan dihapus dari daftar.`,
                  itemsSummary: [
                    `Mapel: ${ex.subject}`,
                    `Tanggal & Waktu: ${ex.date} (${ex.timeSlot})`,
                    `Ruang: ${ex.room}`,
                  ],
                  confirmLabel: 'Hapus Jadwal',
                  variant: 'danger',
                  action: async () => {
                    setExams((prev) => prev.filter((item) => item.id !== ex.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, ex.id).catch(console.error);
                    showToast(`Jadwal ujian ${ex.subject} dihapus.`, 'info');
                  },
                });
              }}
              onAddQuestion={async (q, file) => {
                const newQ: AssessmentQuestion = { ...q, id: `q-${Date.now()}` };
                setAssessmentQuestions((prev) => [newQ, ...prev]);
                persistRecord(
                  newQ.id,
                  'question',
                  newQ.jenjang,
                  newQ.title,
                  newQ.status,
                  newQ as unknown as Record<string, unknown>
                );
                showToast('Naskah soal asesmen berhasil ditambahkan.', 'success');
                if (file) {
                  await uploadQuestionToSuperadminDrive(newQ, file);
                }
              }}
              onUpdateQuestion={async (id, q, file) => {
                const updatedQ: AssessmentQuestion = { ...q, id };
                setAssessmentQuestions((prev) =>
                  prev.map((item) => (item.id === id ? updatedQ : item))
                );
                persistRecord(
                  updatedQ.id,
                  'question',
                  updatedQ.jenjang,
                  updatedQ.title,
                  updatedQ.status,
                  updatedQ as unknown as Record<string, unknown>
                );
                showToast('Data naskah soal asesmen diperbarui.', 'success');
                if (file) {
                  await uploadQuestionToSuperadminDrive(updatedQ, file);
                }
              }}
              onDeleteQuestion={(q) => {
                setConfirmState({
                  title: 'Hapus Naskah Soal Asesmen?',
                  description: `Naskah soal "${q.title}" (${q.examType} · ${q.subject}) akan dihapus.`,
                  itemsSummary: [
                    `Ujian: ${q.examType}`,
                    `Judul: ${q.title}`,
                    `Guru: ${q.teacherName}`,
                  ],
                  confirmLabel: 'Hapus Soal',
                  variant: 'danger',
                  action: async () => {
                    setAssessmentQuestions((prev) => prev.filter((item) => item.id !== q.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, q.id).catch(console.error);
                    showToast(`Naskah soal "${q.title}" dihapus.`, 'info');
                  },
                });
              }}
              onUpdateQuestionStatus={(id, status, notes) => {
                const target = assessmentQuestions.find((q) => q.id === id);
                setAssessmentQuestions((prev) =>
                  prev.map((q) => (q.id === id ? { ...q, status, notes } : q))
                );
                if (target) {
                  persistRecord(
                    target.id,
                    'question',
                    target.jenjang,
                    target.title,
                    status,
                    { ...target, status, notes } as unknown as Record<string, unknown>
                  );
                }
                showToast(`Status naskah soal diperbarui menjadi "${status}".`, 'success');
              }}
              onUploadQuestionToDrive={uploadQuestionToSuperadminDrive}
              onAddStudentGrade={(entry) => {
                const created: StudentGradeRecord = { ...entry, id: `grd-${Date.now()}` };
                setStudentGrades((prev) => [created, ...prev]);
                persistRecord(
                  created.id,
                  'studentGrade',
                  created.jenjang,
                  `${created.studentName} - ${created.subject}`,
                  created.semester,
                  created as unknown as Record<string, unknown>
                );
                showToast(`Nilai ${created.studentName} (${created.subject}) tersimpan & dianalisis.`, 'success');
              }}
              onUpdateStudentGrade={(id, entry) => {
                const updated: StudentGradeRecord = { ...entry, id };
                setStudentGrades((prev) =>
                  prev.map((item) => (item.id === id ? updated : item))
                );
                persistRecord(
                  updated.id,
                  'studentGrade',
                  updated.jenjang,
                  `${updated.studentName} - ${updated.subject}`,
                  updated.semester,
                  updated as unknown as Record<string, unknown>
                );
                showToast(`Nilai ${updated.studentName} diperbarui.`, 'success');
              }}
              onDeleteStudentGrade={(entry) => {
                setConfirmState({
                  title: 'Hapus Data Nilai Siswa?',
                  description: `Nilai ${entry.subject} atas nama ${entry.studentName} (${entry.className}) akan dihapus.`,
                  itemsSummary: [
                    `Siswa: ${entry.studentName} (${entry.nisn})`,
                    `Mapel & Kelas: ${entry.subject} · ${entry.className}`,
                    `Nilai Akhir: ${entry.finalScore}`,
                  ],
                  confirmLabel: 'Hapus Nilai',
                  variant: 'danger',
                  action: async () => {
                    setStudentGrades((prev) => prev.filter((item) => item.id !== entry.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, entry.id).catch(console.error);
                    showToast(`Nilai ${entry.studentName} dihapus.`, 'info');
                  },
                });
              }}
              onImportStudentGrades={(rows: ParsedStudentGradeImportRow[]) => {
                const imported: StudentGradeRecord[] = rows.map((r, idx) => ({
                  id: `grd-imp-${Date.now()}-${idx}`,
                  jenjang,
                  semester: r.semester,
                  academicYear: schoolSettings.academicYear,
                  nisn: r.nisn,
                  studentName: r.studentName,
                  className: r.className,
                  subject: r.subject,
                  teacherName: r.teacherName,
                  formativeScore: r.formativeScore,
                  atsScore: r.atsScore,
                  aasScore: r.aasScore,
                  finalScore: r.finalScore,
                  kktp: r.kktp,
                }));
                setStudentGrades((prev) => [...imported, ...prev]);
                imported.forEach((item) =>
                  persistRecord(
                    item.id,
                    'studentGrade',
                    item.jenjang,
                    `${item.studentName} - ${item.subject}`,
                    item.semester,
                    item as unknown as Record<string, unknown>
                  )
                );
                showToast(`${imported.length} nilai siswa diimpor dari Excel & dianalisis otomatis.`, 'success');
              }}
              onAddSnbpStudent={(student) => {
                const newStudent: SnbpStudent = { ...student, id: `snbp-${Date.now()}` };
                setSnbpStudents((prev) => [...prev, newStudent]);
                persistRecord(
                  newStudent.id,
                  'snbp',
                  'SMA',
                  newStudent.studentName,
                  newStudent.className,
                  newStudent as unknown as Record<string, unknown>
                );
                showToast('Data siswa pemetaan SNBP ditambahkan.', 'success');
              }}
              onUpdateSnbpStudent={(id, student) => {
                const updated: SnbpStudent = { ...student, id };
                setSnbpStudents((prev) =>
                  prev.map((item) => (item.id === id ? updated : item))
                );
                persistRecord(
                  updated.id,
                  'snbp',
                  'SMA',
                  updated.studentName,
                  updated.className,
                  updated as unknown as Record<string, unknown>
                );
                showToast('Data siswa pemetaan SNBP diperbarui.', 'success');
              }}
              onDeleteSnbpStudent={(student) => {
                setConfirmState({
                  title: 'Hapus Data Siswa SNBP?',
                  description: `Siswa ${student.studentName} (NISN ${student.nisn}) akan dihapus dari daftar pemetaan SNBP.`,
                  itemsSummary: [
                    `Nama: ${student.studentName}`,
                    `Kelas: ${student.className}`,
                    `Rata-rata: ${student.sem1to5Avg.toFixed(2)}`,
                  ],
                  confirmLabel: 'Hapus Siswa',
                  variant: 'danger',
                  action: async () => {
                    setSnbpStudents((prev) =>
                      prev.filter((item) => item.id !== student.id)
                    );
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, student.id).catch(console.error);
                    showToast(`Data siswa ${student.studentName} dihapus.`, 'info');
                  },
                });
              }}
              onExportGoogleSheet={handleExportGoogleSheet}
            />
          )}

          {activeModule === 'projek' && (
            <KokurikulerModule
              jenjang={jenjang}
              role={role}
              teachers={jTeachers}
              projects={jProjects}
              projectDocs={jProjectDocs}
              logs={jProjectLogs}
              projectTypes={projectTypes}
              driveTargetFolderName={schoolSettings.driveFolderProjekName}
              driveTargetFolderId={schoolSettings.driveFolderProjekId}
              onAddProjectType={(newType) => {
                setProjectTypes((prev) =>
                  prev.some((t) => t.toLowerCase() === newType.toLowerCase())
                    ? prev
                    : [...prev, newType]
                );
                showToast(`Jenis projek "${newType}" ditambahkan.`, 'success');
              }}
              onAddProject={(prj) => {
                const newPrj: KokurikulerProject = { ...prj, id: `prj-${Date.now()}` };
                setProjects((prev) => [newPrj, ...prev]);
                persistRecord(
                  newPrj.id,
                  'project',
                  newPrj.jenjang,
                  newPrj.title,
                  newPrj.category,
                  newPrj as unknown as Record<string, unknown>
                );
                showToast('Tema projek kokurikuler berhasil ditambahkan.', 'success');
              }}
              onUpdateProject={(id, prj) => {
                const updated: KokurikulerProject = { ...prj, id };
                setProjects((prev) =>
                  prev.map((item) => (item.id === id ? updated : item))
                );
                setProjectLogs((prev) =>
                  prev.map((log) =>
                    log.projectId === id ? { ...log, projectTitle: prj.title } : log
                  )
                );
                setProjectDocs((prev) =>
                  prev.map((doc) =>
                    doc.projectId === id ? { ...doc, projectTitle: prj.title } : doc
                  )
                );
                persistRecord(
                  updated.id,
                  'project',
                  updated.jenjang,
                  updated.title,
                  updated.category,
                  updated as unknown as Record<string, unknown>
                );
                showToast('Projek kokurikuler berhasil diperbarui.', 'success');
              }}
              onDeleteProject={(prj) => {
                setConfirmState({
                  title: 'Hapus Projek Kokurikuler?',
                  description: `Projek "${prj.title}" (${prj.category}) beserta perangkat dan catatan logbook terkait akan dihapus.`,
                  itemsSummary: [
                    `Judul: ${prj.title}`,
                    `Jenis: ${prj.category}`,
                    `Koordinator: ${prj.coordinator}`,
                  ],
                  confirmLabel: 'Hapus Projek',
                  variant: 'danger',
                  action: async () => {
                    setProjects((prev) => prev.filter((item) => item.id !== prj.id));
                    setProjectLogs((prev) =>
                      prev.filter((log) => log.projectId !== prj.id)
                    );
                    setProjectDocs((prev) =>
                      prev.filter((doc) => doc.projectId !== prj.id)
                    );
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, prj.id).catch(console.error);
                    showToast(`Projek "${prj.title}" dihapus.`, 'info');
                  },
                });
              }}
              onAddProjectDoc={async (docItem, file) => {
                const newDoc: ProjectModuleDoc = { ...docItem, id: `pdoc-${Date.now()}` };
                setProjectDocs((prev) => [newDoc, ...prev]);
                persistRecord(
                  newDoc.id,
                  'projectDoc',
                  newDoc.jenjang,
                  newDoc.title,
                  newDoc.docType,
                  newDoc as unknown as Record<string, unknown>
                );
                showToast('Perangkat projek kokurikuler berhasil ditambahkan.', 'success');
                if (file) {
                  await uploadProjectDocToSuperadminDrive(newDoc, file);
                }
              }}
              onUpdateProjectDoc={async (id, docItem, file) => {
                const updatedDoc: ProjectModuleDoc = { ...docItem, id };
                setProjectDocs((prev) =>
                  prev.map((item) => (item.id === id ? updatedDoc : item))
                );
                persistRecord(
                  updatedDoc.id,
                  'projectDoc',
                  updatedDoc.jenjang,
                  updatedDoc.title,
                  updatedDoc.docType,
                  updatedDoc as unknown as Record<string, unknown>
                );
                showToast('Perangkat projek kokurikuler berhasil diperbarui.', 'success');
                if (file) {
                  await uploadProjectDocToSuperadminDrive(updatedDoc, file);
                }
              }}
              onDeleteProjectDoc={(docItem) => {
                setConfirmState({
                  title: 'Hapus Perangkat Projek?',
                  description: `Perangkat "${docItem.title}" (${docItem.docType}) milik ${docItem.teacherName} akan dihapus.`,
                  itemsSummary: [
                    `Projek: ${docItem.projectTitle}`,
                    `Judul: ${docItem.title}`,
                    `Jenis: ${docItem.docType}`,
                  ],
                  confirmLabel: 'Hapus Perangkat',
                  variant: 'danger',
                  action: async () => {
                    setProjectDocs((prev) => prev.filter((item) => item.id !== docItem.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, docItem.id).catch(console.error);
                    showToast(`Perangkat projek "${docItem.title}" dihapus.`, 'info');
                  },
                });
              }}
              onUploadProjectDocToDrive={uploadProjectDocToSuperadminDrive}
              onAddProjectLog={(log) => {
                const newLog: ProjectLogbook = { ...log, id: `log-${Date.now()}` };
                setProjectLogs((prev) => [newLog, ...prev]);
                setProjects((prev) =>
                  prev.map((p) =>
                    p.id === log.projectId ? { ...p, progressPct: log.completionPct } : p
                  )
                );
                persistRecord(
                  newLog.id,
                  'projectLog',
                  newLog.jenjang,
                  newLog.projectTitle,
                  newLog.stage,
                  newLog as unknown as Record<string, unknown>
                );
                showToast('Logbook kegiatan kokurikuler dicatat.', 'success');
              }}
              onUpdateProjectLog={(id, log) => {
                const updated: ProjectLogbook = { ...log, id };
                setProjectLogs((prev) =>
                  prev.map((item) => (item.id === id ? updated : item))
                );
                setProjects((prev) =>
                  prev.map((p) =>
                    p.id === log.projectId ? { ...p, progressPct: log.completionPct } : p
                  )
                );
                persistRecord(
                  updated.id,
                  'projectLog',
                  updated.jenjang,
                  updated.projectTitle,
                  updated.stage,
                  updated as unknown as Record<string, unknown>
                );
                showToast('Catatan logbook kokurikuler diperbarui.', 'success');
              }}
              onDeleteProjectLog={(log) => {
                setConfirmState({
                  title: 'Hapus Catatan Logbook?',
                  description: `Catatan tahap ${log.stage} untuk projek "${log.projectTitle}" akan dihapus.`,
                  itemsSummary: [
                    `Projek: ${log.projectTitle}`,
                    `Tanggal: ${log.date}`,
                    `Tahap: ${log.stage}`,
                  ],
                  confirmLabel: 'Hapus Logbook',
                  variant: 'danger',
                  action: async () => {
                    setProjectLogs((prev) => prev.filter((item) => item.id !== log.id));
                    if (schoolId)
                      deleteRecordFromFirestore(schoolId, log.id).catch(console.error);
                    showToast('Catatan logbook dihapus.', 'info');
                  },
                });
              }}
            />
          )}

          {activeModule === 'master_data' && (
            <MasterGuruMapelModule
              jenjang={jenjang}
              canEdit={canManageMaster}
              teachers={jTeachers}
              subjects={jSubjects}
              classrooms={jClassrooms}
              onAddTeacher={handleAddTeacher}
              onImportTeachers={handleImportTeachers}
              onUpdateTeacher={handleUpdateTeacher}
              onDeleteTeacher={handleDeleteTeacher}
              onAddSubject={handleAddSubject}
              onImportSubjects={handleImportSubjects}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onAddClassroom={handleAddClassroom}
              onUpdateClassroom={handleUpdateClassroom}
              onDeleteClassroom={handleDeleteClassroom}
              onBulkDeleteClassrooms={handleBulkDeleteClassrooms}
              onApplyClassroomExcelBatch={handleApplyClassroomExcelBatch}
            />
          )}

          {activeModule === 'akun' && role === 'wakasek' && (
            <AccountManagementModule
              currentUserId={currentUser.id}
              accounts={accounts}
              onCreateAccount={handleCreateAccount}
              onImportAccounts={handleImportAccounts}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {activeModule === 'setting' && canManageMaster && (
            <SchoolSettingsModule
              settings={schoolSettings}
              role={role}
              canEdit={canManageMaster}
              workspaceConnected={workspaceConnected}
              driveFolders={driveFolders}
              onConnectWorkspace={handleConnectWorkspace}
              onRefreshDriveFolders={handleRefreshDriveFolders}
              onCreateDriveFolderSetting={handleCreateDriveFolderSetting}
              onSaveSettings={handleSaveSchoolSettings}
            />
          )}

          {activeModule === 'integrasi' && (
            <IntegrasiModule
              jenjang={jenjang}
              role={role}
              academicYear={schoolSettings.academicYear}
              semester={schoolSettings.semester}
              schoolSettings={schoolSettings}
              firebaseUser={firebaseUser}
              schoolId={schoolId}
              firestoreConnected={firestoreConnected}
              isSyncingFirestore={isSyncingFirestore}
              onSignInGoogle={() => handleSignInGoogle(jenjang)}
              onSyncAllToFirestore={handleSyncAllToFirestore}
              workspaceUser={workspaceUser}
              workspaceConnected={workspaceConnected}
              driveFiles={driveFiles}
              isLoadingDrive={isLoadingDrive}
              onConnectWorkspace={handleConnectWorkspace}
              onDisconnectWorkspace={handleDisconnectWorkspace}
              onRefreshDriveFiles={handleRefreshDriveFiles}
              onRequestDeleteDriveFile={handleRequestDeleteDriveFile}
              onUploadCustomNoteToDrive={async (name, body) => {
                await handleUploadTextToDrive(name, body);
              }}
              onExportGoogleSheet={handleExportGoogleSheet}
              teachers={jTeachers}
              schedules={jSchedules}
              lastCreatedSheetUrl={lastCreatedSheetUrl}
              backups={backups}
              isBackingUp={isBackingUp}
              isRestoring={isRestoring}
              onCreateBackup={async (label) => {
                const res = await createBackupSnapshot('manual', label);
                if (res) {
                  showToast(`Backup "${res.label}" berhasil dibuat.`, 'success');
                }
              }}
              onDownloadBackupJson={handleDownloadBackupJson}
              onRestoreBackup={handleRestoreBackup}
              onRestoreFromJsonFile={handleRestoreFromJsonFile}
              onDeleteBackup={handleDeleteBackup}
              onUploadBackupToDrive={handleUploadBackupToDrive}
            />
          )}
        </main>
      </div>

      {/* Confirmation Dialog for destructive or Drive/Sheets mutations */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        itemsSummary={confirmState?.itemsSummary}
        confirmLabel={confirmState?.confirmLabel || 'Konfirmasi'}
        variant={confirmState?.variant || 'primary'}
        loading={confirmLoading}
        onConfirm={executeConfirmedAction}
        onCancel={cancelConfirmedAction}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-xs font-medium shadow-lg transition-all ${
            toast.tone === 'success'
              ? 'bg-emerald-600 text-white border-emerald-700'
              : toast.tone === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700 dark:bg-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KuriSmartApp />
    </ErrorBoundary>
  );
}
