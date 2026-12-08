import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Paperclip,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  AssessmentQuestion,
  ClassRoomMaster,
  ExamSchedule,
  Jenjang,
  SnbpStudent,
  StudentGradeRecord,
  SubjectMaster,
  TeacherAllocation,
  UserRole,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';
import { exportToCsv } from '../../utils/csvExport';
import {
  computeFinalStudentScore,
  downloadStudentGradesTemplateExcel,
  exportStudentGradesToExcel,
  ParsedStudentGradeImportRow,
  parseStudentGradesExcelFile,
} from '../../utils/excelMasterData';

interface AsesmenRaporModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  semester: 'Ganjil' | 'Genap';
  academicYear: string;
  schoolAccreditation: 'A' | 'B' | 'C';
  teachers: TeacherAllocation[];
  subjects: SubjectMaster[];
  classrooms: ClassRoomMaster[];
  exams: ExamSchedule[];
  questions: AssessmentQuestion[];
  studentGrades: StudentGradeRecord[];
  snbpStudents: SnbpStudent[];
  driveTargetFolderName?: string;
  driveTargetFolderId?: string;
  onAddExam: (ex: Omit<ExamSchedule, 'id'>) => void;
  onUpdateExam: (id: string, ex: Omit<ExamSchedule, 'id'>) => void;
  onDeleteExam: (ex: ExamSchedule) => void;
  onAddQuestion: (q: Omit<AssessmentQuestion, 'id'>, file?: File | null) => Promise<void> | void;
  onUpdateQuestion: (
    id: string,
    q: Omit<AssessmentQuestion, 'id'>,
    file?: File | null
  ) => Promise<void> | void;
  onDeleteQuestion: (q: AssessmentQuestion) => void;
  onUpdateQuestionStatus: (
    id: string,
    status: AssessmentQuestion['status'],
    notes?: string
  ) => void;
  onUploadQuestionToDrive: (q: AssessmentQuestion, file?: File | null) => Promise<void>;
  onAddStudentGrade: (entry: Omit<StudentGradeRecord, 'id'>) => void;
  onUpdateStudentGrade: (id: string, entry: Omit<StudentGradeRecord, 'id'>) => void;
  onDeleteStudentGrade: (entry: StudentGradeRecord) => void;
  onImportStudentGrades: (rows: ParsedStudentGradeImportRow[]) => void;
  onAddSnbpStudent: (student: Omit<SnbpStudent, 'id'>) => void;
  onUpdateSnbpStudent: (id: string, student: Omit<SnbpStudent, 'id'>) => void;
  onDeleteSnbpStudent: (student: SnbpStudent) => void;
  onExportGoogleSheet: (
    title: string,
    tabName: string,
    headers: string[],
    rows: (string | number)[][]
  ) => void;
}

export const AsesmenRaporModule: React.FC<AsesmenRaporModuleProps> = ({
  jenjang,
  role,
  semester,
  academicYear,
  schoolAccreditation,
  teachers,
  subjects,
  classrooms,
  exams,
  questions,
  studentGrades,
  snbpStudents,
  driveTargetFolderName,
  driveTargetFolderId,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onUpdateQuestionStatus,
  onUploadQuestionToDrive,
  onAddStudentGrade,
  onUpdateStudentGrade,
  onDeleteStudentGrade,
  onImportStudentGrades,
  onAddSnbpStudent,
  onUpdateSnbpStudent,
  onDeleteSnbpStudent,
  onExportGoogleSheet,
}) => {
  const [activeTab, setActiveTab] = useState<'ujian' | 'soal' | 'nilai' | 'snbp'>('ujian');
  const [examTypeFilter, setExamTypeFilter] = useState<'Semua' | 'ATS' | 'AAS'>('Semua');
  const [questionExamFilter, setQuestionExamFilter] = useState<
    'Semua' | AssessmentQuestion['examType']
  >('Semua');
  const defaultQuota = schoolAccreditation === 'A' ? 40 : schoolAccreditation === 'B' ? 25 : 5;
  const [snbpQuotaPct, setSnbpQuotaPct] = useState(defaultQuota);

  useEffect(() => {
    setSnbpQuotaPct(
      schoolAccreditation === 'A' ? 40 : schoolAccreditation === 'B' ? 25 : 5
    );
  }, [schoolAccreditation]);

  const meta = JENJANG_META[jenjang];
  const allSubjects =
    subjects.length > 0
      ? subjects.map((s) => s.name)
      : [...meta.subjects, ...meta.electiveSubjects];
  const availableClasses =
    classrooms.length > 0 ? classrooms.map((c) => c.name) : meta.classes;

  const canEditExams = role === 'wakasek' || role === 'staff_kurikulum';
  const canInputGrades =
    role === 'wakasek' || role === 'staff_kurikulum' || role === 'guru';
  const canUploadQuestion =
    role === 'wakasek' || role === 'staff_kurikulum' || role === 'guru';

  // Form Exam (Create & Edit)
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [exType, setExType] = useState<'ATS' | 'AAS'>('AAS');
  const [exDate, setExDate] = useState('2026-12-10');
  const [exTime, setExTime] = useState('07:30 - 09:30');
  const [exSubject, setExSubject] = useState(allSubjects[0] || '');
  const [exGrade, setExGrade] = useState(meta.gradeLevels[0] || '');
  const [exRoom, setExRoom] = useState('Ruang 01 - 08');
  const [exProctor, setExProctor] = useState(teachers[0]?.name || '');
  const [exRange, setExRange] = useState('No. 001 - 240');

  // Form Upload & Monitoring Soal Asesmen
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qExamType, setQExamType] = useState<AssessmentQuestion['examType']>('AAS');
  const [qTeacher, setQTeacher] = useState(teachers[0]?.name || '');
  const [qSubject, setQSubject] = useState(allSubjects[0] || '');
  const [qGrade, setQGrade] = useState(meta.gradeLevels[0] || '');
  const [qTitle, setQTitle] = useState('');
  const [qNotes, setQNotes] = useState('');
  const [qStatus, setQStatus] = useState<AssessmentQuestion['status']>('Sudah Setor');
  const [qSelectedFile, setQSelectedFile] = useState<File | null>(null);
  const [qFileCache, setQFileCache] = useState<Record<string, File>>({});
  const qFileInputRef = useRef<HTMLInputElement>(null);

  // Rekap & Analisis Nilai Siswa (Per Semester)
  const [gradeSemFilter, setGradeSemFilter] = useState<'Semua' | 'Ganjil' | 'Genap'>(semester);
  const [gradeClassFilter, setGradeClassFilter] = useState<string>('Semua');
  const [gradeSubjectFilter, setGradeSubjectFilter] = useState<string>('Semua');
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [gNisn, setGNisn] = useState('');
  const [gStudentName, setGStudentName] = useState('');
  const [gClass, setGClass] = useState(availableClasses[0] || meta.gradeLevels[0] || '');
  const [gSemester, setGSemester] = useState<'Ganjil' | 'Genap'>(semester);
  const [gSubject, setGSubject] = useState(allSubjects[0] || '');
  const [gTeacher, setGTeacher] = useState(teachers[0]?.name || '');
  const [gFormative, setGFormative] = useState(80);
  const [gAts, setGAts] = useState(78);
  const [gAas, setGAas] = useState(82);
  const [gKktp, setGKktp] = useState(78);
  const [gradeImportPreview, setGradeImportPreview] = useState<
    ParsedStudentGradeImportRow[] | null
  >(null);
  const [gradeImportError, setGradeImportError] = useState('');
  const gradeExcelInputRef = useRef<HTMLInputElement>(null);

  // Form Pemetaan SNBP (Create & Edit)
  const [editingSnbpId, setEditingSnbpId] = useState<string | null>(null);
  const [snbpName, setSnbpName] = useState('');
  const [snbpNisn, setSnbpNisn] = useState('');
  const [snbpClass, setSnbpClass] = useState('XII-1');
  const [snbpPackage, setSnbpPackage] = useState('');
  const [snbpAvg, setSnbpAvg] = useState(90);
  const [snbpStrong, setSnbpStrong] = useState('');
  const [snbpTarget, setSnbpTarget] = useState('');

  useEffect(() => {
    setEditingExamId(null);
    setExSubject(allSubjects[0] || '');
    setExGrade(meta.gradeLevels[0] || '');
    setExProctor(teachers[0]?.name || '');
    setEditingQuestionId(null);
    setQTeacher(teachers[0]?.name || '');
    setQSubject(allSubjects[0] || '');
    setQGrade(meta.gradeLevels[0] || '');
    setQSelectedFile(null);
    setEditingGradeId(null);
    setGClass(availableClasses[0] || meta.gradeLevels[0] || '');
    setGSubject(allSubjects[0] || '');
    setGTeacher(teachers[0]?.name || '');
    setGradeImportPreview(null);
    setGradeImportError('');
    setEditingSnbpId(null);
  }, [jenjang]);

  const filteredExams = exams.filter(
    (e) => examTypeFilter === 'Semua' || e.examType === examTypeFilter
  );
  const filteredQuestions = questions.filter(
    (q) => questionExamFilter === 'Semua' || q.examType === questionExamFilter
  );

  // Student Grades Analytics
  const gradeClassesInScope = Array.from(
    new Set([
      ...availableClasses,
      ...studentGrades.map((g) => g.className).filter(Boolean),
    ])
  );
  const gradeSubjectsInScope = Array.from(
    new Set([
      ...allSubjects,
      ...studentGrades.map((g) => g.subject).filter(Boolean),
    ])
  );

  const filteredGrades = studentGrades.filter((g) => {
    const matchSem = gradeSemFilter === 'Semua' || g.semester === gradeSemFilter;
    const matchClass = gradeClassFilter === 'Semua' || g.className === gradeClassFilter;
    const matchSubj = gradeSubjectFilter === 'Semua' || g.subject === gradeSubjectFilter;
    return matchSem && matchClass && matchSubj;
  });

  const sortedGrades = [...filteredGrades].sort((a, b) => b.finalScore - a.finalScore);
  const totalGradeRows = filteredGrades.length;
  const uniqueStudentsCount = new Set(
    filteredGrades.map((g) => `${g.nisn}::${g.studentName.toLowerCase()}`)
  ).size;
  const overallAvgScore = totalGradeRows
    ? Number(
        (
          filteredGrades.reduce((acc, g) => acc + g.finalScore, 0) / totalGradeRows
        ).toFixed(1)
      )
    : 0;
  const passedGradesCount = filteredGrades.filter((g) => g.finalScore >= g.kktp).length;
  const remedialGradesCount = totalGradeRows - passedGradesCount;
  const overallPassPct = totalGradeRows
    ? Math.round((passedGradesCount / totalGradeRows) * 100)
    : 0;

  const bandA = filteredGrades.filter((g) => g.finalScore >= 90).length;
  const bandB = filteredGrades.filter(
    (g) => g.finalScore >= 80 && g.finalScore < 90
  ).length;
  const bandC = filteredGrades.filter(
    (g) => g.finalScore >= g.kktp && g.finalScore < 80
  ).length;
  const bandD = filteredGrades.filter((g) => g.finalScore < g.kktp).length;

  // Group by Subject + Class for automatic per-mapel/rombel recap
  const subjectRecapRows = Array.from(
    filteredGrades
      .reduce((acc, g) => {
        const key = `${g.subject}__${g.className}__${g.semester}`;
        const list = acc.get(key) || [];
        list.push(g);
        acc.set(key, list);
        return acc;
      }, new Map<string, StudentGradeRecord[]>())
      .entries()
  )
    .map(([key, rows]) => {
      const [subjectName, className, sem] = key.split('__');
      const count = rows.length;
      const avg =
        Math.round((rows.reduce((s, r) => s + r.finalScore, 0) / count) * 10) / 10;
      const minScore = Math.min(...rows.map((r) => r.finalScore));
      const maxScore = Math.max(...rows.map((r) => r.finalScore));
      const passed = rows.filter((r) => r.finalScore >= r.kktp).length;
      const passPct = Math.round((passed / count) * 100);
      return {
        key,
        subject: subjectName,
        className,
        semester: sem,
        count,
        avg,
        minScore,
        maxScore,
        passed,
        remedial: count - passed,
        passPct,
      };
    })
    .sort((a, b) => b.passPct - a.passPct);

  // Automatic SNBP ranking (sorted descending by sem1to5Avg)
  const rankedSnbp = [...snbpStudents].sort((a, b) => b.sem1to5Avg - a.sem1to5Avg);
  const eligibleCount = Math.max(1, Math.floor((rankedSnbp.length * snbpQuotaPct) / 100));

  const soalReadyCount = questions.filter(
    (q) => q.status === 'Sudah Setor' || q.status === 'Terverifikasi'
  ).length;
  const soalPct = questions.length
    ? Math.round((soalReadyCount / questions.length) * 100)
    : 0;

  const allGradesPassPct = studentGrades.length
    ? Math.round(
        (studentGrades.filter((g) => g.finalScore >= g.kktp).length /
          studentGrades.length) *
          100
      )
    : 0;
  const allGradesAvg = studentGrades.length
    ? Number(
        (
          studentGrades.reduce((acc, g) => acc + g.finalScore, 0) /
          studentGrades.length
        ).toFixed(1)
      )
    : 0;

  const resetExamForm = () => {
    setEditingExamId(null);
    setExType('AAS');
    setExDate('2026-12-10');
    setExTime('07:30 - 09:30');
    setExSubject(allSubjects[0] || '');
    setExGrade(meta.gradeLevels[0] || '');
    setExRoom('Ruang 01 - 08');
    setExProctor(teachers[0]?.name || '');
    setExRange('No. 001 - 240');
  };

  const handleSubmitExam = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<ExamSchedule, 'id'> = {
      jenjang,
      examType: exType,
      date: exDate,
      timeSlot: exTime,
      subject: exSubject,
      gradeLevel: exGrade,
      room: exRoom,
      proctorName: exProctor || teachers[0]?.name || 'Pengawas Ruang',
      studentRange: exRange,
    };
    if (editingExamId) {
      onUpdateExam(editingExamId, payload);
      resetExamForm();
    } else {
      onAddExam(payload);
    }
  };

  const handleStartEditExam = (ex: ExamSchedule) => {
    setEditingExamId(ex.id);
    setExType(ex.examType);
    setExDate(ex.date);
    setExTime(ex.timeSlot);
    setExSubject(ex.subject);
    setExGrade(ex.gradeLevel);
    setExRoom(ex.room);
    setExProctor(ex.proctorName);
    setExRange(ex.studentRange);
  };

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setQExamType('AAS');
    setQTeacher(teachers[0]?.name || '');
    setQSubject(allSubjects[0] || '');
    setQGrade(meta.gradeLevels[0] || '');
    setQTitle('');
    setQNotes('');
    setQStatus('Sudah Setor');
    setQSelectedFile(null);
    if (qFileInputRef.current) qFileInputRef.current.value = '';
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qTitle.trim() && !qSelectedFile) return;

    const existing = editingQuestionId
      ? questions.find((q) => q.id === editingQuestionId)
      : undefined;

    const payload: Omit<AssessmentQuestion, 'id'> = {
      jenjang,
      examType: qExamType,
      teacherName: qTeacher || teachers[0]?.name || 'Guru Mata Pelajaran',
      subject: qSubject || allSubjects[0] || 'Umum',
      gradeLevel: qGrade || meta.gradeLevels[0] || '-',
      title: qTitle.trim() || qSelectedFile?.name || `Naskah Soal ${qExamType} ${qSubject}`,
      fileName: qSelectedFile?.name || existing?.fileName,
      status: editingQuestionId ? qStatus : qSelectedFile ? 'Sudah Setor' : qStatus,
      updatedAt: new Date().toISOString().slice(0, 10),
      notes: qNotes.trim(),
      driveUrl: existing?.driveUrl,
      driveFileId: existing?.driveFileId,
    };

    if (editingQuestionId) {
      await onUpdateQuestion(editingQuestionId, payload, qSelectedFile);
      if (qSelectedFile) {
        setQFileCache((prev) => ({ ...prev, [editingQuestionId]: qSelectedFile }));
      }
    } else {
      await onAddQuestion(payload, qSelectedFile);
    }
    resetQuestionForm();
  };

  const handleStartEditQuestion = (q: AssessmentQuestion) => {
    setEditingQuestionId(q.id);
    setQExamType(q.examType);
    setQTeacher(q.teacherName);
    setQSubject(q.subject);
    setQGrade(q.gradeLevel);
    setQTitle(q.title);
    setQNotes(q.notes || '');
    setQStatus(q.status);
    setQSelectedFile(null);
    if (qFileInputRef.current) qFileInputRef.current.value = '';
  };

  const resetGradeForm = () => {
    setEditingGradeId(null);
    setGNisn('');
    setGStudentName('');
    setGClass(availableClasses[0] || meta.gradeLevels[0] || '');
    setGSemester(semester);
    setGSubject(allSubjects[0] || '');
    setGTeacher(teachers[0]?.name || '');
    setGFormative(80);
    setGAts(78);
    setGAas(82);
    setGKktp(78);
  };

  const handleSubmitGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gStudentName.trim() || !gSubject.trim() || !gClass.trim()) return;
    const finalScore = computeFinalStudentScore(gFormative, gAts, gAas);
    const payload: Omit<StudentGradeRecord, 'id'> = {
      jenjang,
      semester: gSemester,
      academicYear,
      nisn: gNisn.trim() || '-',
      studentName: gStudentName.trim(),
      className: gClass.trim(),
      subject: gSubject.trim(),
      teacherName: gTeacher.trim() || teachers[0]?.name || 'Guru Pengampu',
      formativeScore: Math.min(100, Math.max(0, Number(gFormative) || 0)),
      atsScore: Math.min(100, Math.max(0, Number(gAts) || 0)),
      aasScore: Math.min(100, Math.max(0, Number(gAas) || 0)),
      finalScore,
      kktp: Math.min(100, Math.max(50, Number(gKktp) || 75)),
    };
    if (editingGradeId) {
      onUpdateStudentGrade(editingGradeId, payload);
    } else {
      onAddStudentGrade(payload);
    }
    resetGradeForm();
  };

  const handleStartEditGrade = (row: StudentGradeRecord) => {
    setEditingGradeId(row.id);
    setGNisn(row.nisn);
    setGStudentName(row.studentName);
    setGClass(row.className);
    setGSemester(row.semester);
    setGSubject(row.subject);
    setGTeacher(row.teacherName);
    setGFormative(row.formativeScore);
    setGAts(row.atsScore);
    setGAas(row.aasScore);
    setGKktp(row.kktp);
  };

  const handleUploadGradeExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGradeImportError('');
    try {
      const parsed = await parseStudentGradesExcelFile(
        file,
        gradeSemFilter === 'Semua' ? semester : gradeSemFilter
      );
      if (parsed.length === 0) {
        setGradeImportError('File Excel kosong atau format kolom tidak sesuai template.');
        setGradeImportPreview(null);
      } else {
        setGradeImportPreview(parsed);
      }
    } catch (err) {
      setGradeImportError(
        err instanceof Error ? err.message : 'Gagal membaca file Excel nilai siswa.'
      );
      setGradeImportPreview(null);
    } finally {
      if (gradeExcelInputRef.current) gradeExcelInputRef.current.value = '';
    }
  };

  const handleConfirmImportGrades = () => {
    if (!gradeImportPreview) return;
    const validRows = gradeImportPreview.filter((r) => r.valid);
    if (validRows.length === 0) return;
    onImportStudentGrades(validRows);
    setGradeImportPreview(null);
  };

  const handleExportGradesSheets = () => {
    const headers = [
      'NISN',
      'Nama Siswa',
      'Kelas',
      'Semester',
      'Mata Pelajaran',
      'Guru Pengampu',
      'Formatif',
      'ATS',
      'AAS',
      'Nilai Akhir',
      'KKTP',
      'Status Ketuntasan',
    ];
    const rows = sortedGrades.map((g) => [
      g.nisn,
      g.studentName,
      g.className,
      g.semester,
      g.subject,
      g.teacherName,
      g.formativeScore,
      g.atsScore,
      g.aasScore,
      g.finalScore,
      g.kktp,
      g.finalScore >= g.kktp ? 'Tuntas' : 'Remedial',
    ]);
    onExportGoogleSheet(
      `KuriSmart — Rekap Nilai ${jenjang} (${gradeSemFilter})`,
      'Analisis Nilai Semester',
      headers,
      rows
    );
  };

  const resetSnbpForm = () => {
    setEditingSnbpId(null);
    setSnbpName('');
    setSnbpNisn('');
    setSnbpClass('XII-1');
    setSnbpPackage('');
    setSnbpAvg(90);
    setSnbpStrong('');
    setSnbpTarget('');
  };

  const handleSubmitSnbp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!snbpName.trim() || !snbpNisn.trim()) return;
    const payload: Omit<SnbpStudent, 'id'> = {
      studentName: snbpName.trim(),
      nisn: snbpNisn.trim(),
      className: snbpClass.trim() || 'XII-1',
      electivePackage: snbpPackage.trim() || 'Matematika Lanjut, Fisika, Kimia',
      sem1to5Avg: Math.min(100, Math.max(0, Number(snbpAvg) || 0)),
      strongSubjects: snbpStrong.trim() || '-',
      targetMajor: snbpTarget.trim() || '-',
    };
    if (editingSnbpId) {
      onUpdateSnbpStudent(editingSnbpId, payload);
    } else {
      onAddSnbpStudent(payload);
    }
    resetSnbpForm();
  };

  const handleStartEditSnbp = (st: SnbpStudent) => {
    setEditingSnbpId(st.id);
    setSnbpName(st.studentName);
    setSnbpNisn(st.nisn);
    setSnbpClass(st.className);
    setSnbpPackage(st.electivePackage);
    setSnbpAvg(st.sem1to5Avg);
    setSnbpStrong(st.strongSubjects);
    setSnbpTarget(st.targetMajor);
  };

  const handleExportSnbpCsv = () => {
    const headers = [
      'Peringkat',
      'Nama Siswa',
      'NISN',
      'Kelas',
      'Paket Mapel Pilihan',
      'Rata-Rata Sem 1-5',
      'Status SNBP',
      'Mapel Unggulan',
      'Target PTN / Prodi',
    ];
    const rows = rankedSnbp.map((st, idx) => [
      idx + 1,
      st.studentName,
      st.nisn,
      st.className,
      st.electivePackage,
      st.sem1to5Avg.toFixed(2),
      idx < eligibleCount ? 'Eligible' : 'Cadangan',
      st.strongSubjects,
      st.targetMajor,
    ]);
    exportToCsv('KuriSmart_Pemetaan_SNBP_SMA.csv', headers, rows);
  };

  const handleExportSnbpSheets = () => {
    const headers = [
      'Rank',
      'Nama Siswa',
      'NISN',
      'Kelas',
      'Paket Mapel Pilihan',
      'Rata-Rata Sem 1-5',
      'Status Eligible',
      'Target PTN / Prodi',
    ];
    const rows = rankedSnbp.map((st, idx) => [
      idx + 1,
      st.studentName,
      st.nisn,
      st.className,
      st.electivePackage,
      st.sem1to5Avg.toFixed(2),
      idx < eligibleCount ? 'Eligible' : 'Cadangan',
      st.targetMajor,
    ]);
    onExportGoogleSheet('KuriSmart — Pemetaan SNBP SMA', 'Pemeringkatan SNBP', headers, rows);
  };

  const liveFinalPreview = computeFinalStudentScore(gFormative, gAts, gAas);

  return (
    <div className="space-y-6">
      {/* Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Kesiapan Naskah Soal Asesmen ({jenjang})
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {soalPct}%
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
              {soalReadyCount} dari {questions.length} naskah soal
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Ketuntasan Nilai Siswa ({jenjang})
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold font-mono tabular-nums text-[#0F294A] dark:text-sky-400">
              {allGradesPassPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Rata-rata {allGradesAvg} ({studentGrades.length} nilai)
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Sesi Ujian &amp; Ruang Terjadwal
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {exams.length} Sesi
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              ATS &amp; AAS Terpantau
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('ujian')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'ujian'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Jadwal &amp; Ruang Ujian
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('soal')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'soal'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Upload &amp; Monitoring Soal ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nilai')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'nilai'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Rekap &amp; Analisis Nilai Siswa ({studentGrades.length})
          </button>
          {jenjang === 'SMA' && (
            <button
              type="button"
              onClick={() => setActiveTab('snbp')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'snbp'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              Pemetaan SNBP (Khusus SMA)
            </button>
          )}
        </div>

        {activeTab === 'snbp' && jenjang === 'SMA' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportSnbpCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handleExportSnbpSheets}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Google Sheets
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Jadwal Ujian & Pembagian Ruang */}
      {activeTab === 'ujian' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Jadwal Ujian (ATS / AAS) &amp; Pembagian Ruang ({jenjang})
            </h3>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
              {(['Semua', 'ATS', 'AAS'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setExamTypeFilter(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    examTypeFilter === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {canEditExams && (
            <form
              onSubmit={handleSubmitExam}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={exType}
                onChange={(e) => setExType(e.target.value as 'ATS' | 'AAS')}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="ATS">ATS</option>
                <option value="AAS">AAS</option>
              </select>
              <input
                type="date"
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <select
                value={exSubject}
                onChange={(e) => setExSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={exRoom}
                onChange={(e) => setExRoom(e.target.value)}
                placeholder="Ruang Ujian"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <select
                value={exProctor}
                onChange={(e) => setExProctor(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.length === 0 ? (
                  <option value="Pengawas Ruang">Pengawas Ruang</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      Pengawas: {t.name}
                    </option>
                  ))
                )}
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  {editingExamId ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Simpan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Sesi
                    </>
                  )}
                </button>
                {editingExamId && (
                  <button
                    type="button"
                    onClick={resetExamForm}
                    title="Batal edit"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={exTime}
                  onChange={(e) => setExTime(e.target.value)}
                  placeholder="Waktu (07:30 - 09:30)"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={exGrade}
                  onChange={(e) => setExGrade(e.target.value)}
                  placeholder="Tingkat Peserta"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={exRange}
                  onChange={(e) => setExRange(e.target.value)}
                  placeholder="Nomor Peserta (No. 001 - 240)"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Jenis</th>
                  <th className="py-2.5 px-3 font-medium">Tanggal &amp; Waktu</th>
                  <th className="py-2.5 px-3 font-medium">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-medium">Tingkat</th>
                  <th className="py-2.5 px-3 font-medium">Pembagian Ruang</th>
                  <th className="py-2.5 px-3 font-medium">Peserta</th>
                  <th className="py-2.5 px-3 font-medium">Koordinator Pengawas</th>
                  {canEditExams && (
                    <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredExams.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEditExams ? 8 : 7}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada sesi ujian untuk kategori ini.
                    </td>
                  </tr>
                ) : (
                  filteredExams.map((ex) => (
                    <tr
                      key={ex.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        editingExamId === ex.id ? 'bg-sky-50/60 dark:bg-sky-950/30' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-bold text-[#0F294A] dark:text-sky-400">
                        {ex.examType}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {ex.date} · {ex.timeSlot}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {ex.subject}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {ex.gradeLevel}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                        {ex.room}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {ex.studentRange}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {ex.proctorName}
                      </td>
                      {canEditExams && (
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditExam(ex)}
                              title="Edit Jadwal Ujian"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingExamId === ex.id) resetExamForm();
                                onDeleteExam(ex);
                              }}
                              title="Hapus Jadwal Ujian"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Upload & Monitoring Soal Asesmen */}
      {activeTab === 'soal' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Upload &amp; Monitoring Soal Asesmen ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Guru mengunggah berkas soal yang akan diujikan (ATS/AAS) dan tersimpan ke folder Google Drive tujuan yang ditetapkan Superadmin.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] font-medium text-[#0F294A] dark:text-sky-300">
                <FolderOpen className="w-3.5 h-3.5" />
                Folder Drive:{' '}
                <strong>
                  {driveTargetFolderName ||
                    (driveTargetFolderId ? driveTargetFolderId : 'KuriSmart_Soal_Asesmen')}
                </strong>
              </span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {(['Semua', 'ATS', 'AAS', 'Asesmen Sumatif', 'Try Out'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setQuestionExamFilter(t)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      questionExamFilter === t
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {canUploadQuestion && (
            <form
              onSubmit={handleSubmitQuestion}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={qExamType}
                onChange={(e) =>
                  setQExamType(e.target.value as AssessmentQuestion['examType'])
                }
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="ATS">ATS (Sumatif Tengah Semester)</option>
                <option value="AAS">AAS (Sumatif Akhir Semester)</option>
                <option value="Asesmen Sumatif">Asesmen Sumatif</option>
                <option value="Try Out">Try Out</option>
              </select>
              <select
                value={qTeacher}
                onChange={(e) => setQTeacher(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.length === 0 ? (
                  <option value="Guru Pengampu">Guru Pengampu</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))
                )}
              </select>
              <select
                value={qSubject}
                onChange={(e) => setQSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={qGrade}
                onChange={(e) => setQGrade(e.target.value)}
                placeholder="Tingkat (mis. Kelas X)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={qTitle}
                onChange={(e) => setQTitle(e.target.value)}
                placeholder="Judul Paket Naskah Soal..."
                required={!qSelectedFile}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />

              <div className="md:col-span-3">
                <label className="flex items-center gap-2 px-3 py-2 text-xs rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer hover:border-[#0F294A] dark:hover:border-sky-500">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    {qSelectedFile
                      ? qSelectedFile.name
                      : 'Pilih Berkas Soal (PDF / DOCX / XLSX)...'}
                  </span>
                  <input
                    ref={qFileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                    onChange={(e) => setQSelectedFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={qNotes}
                onChange={(e) => setQNotes(e.target.value)}
                placeholder="Keterangan paket soal / kisi-kisi (opsional)..."
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  {editingQuestionId ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Simpan Soal
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      Upload Soal
                    </>
                  )}
                </button>
                {editingQuestionId && (
                  <button
                    type="button"
                    onClick={resetQuestionForm}
                    title="Batal edit"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Ujian</th>
                  <th className="py-2.5 px-3 font-medium">Judul Soal &amp; Berkas</th>
                  <th className="py-2.5 px-3 font-medium">Guru Penyusun</th>
                  <th className="py-2.5 px-3 font-medium">Mapel &amp; Tingkat</th>
                  <th className="py-2.5 px-3 font-medium">Status Validasi</th>
                  <th className="py-2.5 px-3 font-medium">Google Drive</th>
                  {canUploadQuestion && (
                    <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredQuestions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canUploadQuestion ? 7 : 6}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada naskah soal asesmen yang diunggah untuk jenjang {jenjang}.
                    </td>
                  </tr>
                ) : (
                  filteredQuestions.map((q) => (
                    <tr
                      key={q.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        editingQuestionId === q.id ? 'bg-sky-50/60 dark:bg-sky-950/30' : ''
                      }`}
                    >
                      <td className="py-3 pr-3 font-bold text-[#0F294A] dark:text-sky-400">
                        {q.examType}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {q.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {q.fileName ? `Berkas: ${q.fileName}` : 'Belum ada lampiran berkas'} ·{' '}
                          {q.updatedAt}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                        {q.teacherName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                        {q.subject} · {q.gradeLevel}
                      </td>
                      <td className="py-3 px-3">
                        {canEditExams ? (
                          <select
                            value={q.status}
                            onChange={(e) =>
                              onUpdateQuestionStatus(
                                q.id,
                                e.target.value as AssessmentQuestion['status'],
                                q.notes
                              )
                            }
                            className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          >
                            <option value="Belum Setor">Belum Setor</option>
                            <option value="Sudah Setor">Sudah Setor</option>
                            <option value="Terverifikasi">Terverifikasi</option>
                          </select>
                        ) : (
                          <span
                            className={`font-semibold ${
                              q.status === 'Terverifikasi'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : q.status === 'Sudah Setor'
                                ? 'text-[#0F294A] dark:text-sky-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {q.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {q.driveUrl ? (
                          <a
                            href={q.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka di Drive
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUploadQuestionToDrive(q, qFileCache[q.id] || null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500"
                          >
                            <UploadCloud className="w-3 h-3" />
                            Simpan Drive
                          </button>
                        )}
                      </td>
                      {canUploadQuestion && (
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditQuestion(q)}
                              title="Edit Naskah Soal"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingQuestionId === q.id) resetQuestionForm();
                                onDeleteQuestion(q);
                              }}
                              title="Hapus Naskah Soal"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Rekapitulasi & Analisis Nilai Siswa Per Semester */}
      {activeTab === 'nilai' && (
        <div className="space-y-6">
          {/* Header, Excel Template & Export Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <BarChart3 className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Rekapitulasi &amp; Analisis Nilai Siswa Per Semester ({jenjang})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Input nilai Formatif (40%), ATS (25%), dan AAS (35%) secara langsung atau unggah template Excel untuk menghasilkan rekap ketuntasan, distribusi predikat, dan analisis otomatis per mapel.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadStudentGradesTemplateExcel(
                      jenjang,
                      gradeSemFilter === 'Semua' ? semester : gradeSemFilter
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Template Excel
                </button>

                {canInputGrades && (
                  <>
                    <input
                      ref={gradeExcelInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleUploadGradeExcel}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => gradeExcelInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Upload Nilai Excel
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={sortedGrades.length === 0}
                  onClick={() =>
                    exportStudentGradesToExcel(sortedGrades, jenjang, gradeSemFilter)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Ekspor Excel
                </button>

                <button
                  type="button"
                  disabled={sortedGrades.length === 0}
                  onClick={handleExportGradesSheets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Google Sheets
                </button>
              </div>
            </div>

            {gradeImportError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {gradeImportError}
              </div>
            )}

            {gradeImportPreview && (
              <div className="p-4 rounded-lg bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#0F294A] dark:text-sky-300">
                    Pratinjau Import Nilai Excel:{' '}
                    {gradeImportPreview.filter((r) => r.valid).length} baris valid,{' '}
                    {gradeImportPreview.filter((r) => !r.valid).length} baris bermasalah.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGradeImportPreview(null)}
                      className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={gradeImportPreview.filter((r) => r.valid).length === 0}
                      onClick={handleConfirmImportGrades}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Simpan &amp; Analisis ({gradeImportPreview.filter((r) => r.valid).length} Siswa)
                    </button>
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto text-[11px] space-y-1">
                  {gradeImportPreview.slice(0, 8).map((row, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between px-2.5 py-1 rounded ${
                        row.valid
                          ? 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      <span>
                        {row.nisn} · <strong>{row.studentName || '(Tanpa Nama)'}</strong> ({row.className}) — {row.subject} ({row.semester})
                      </span>
                      <span className="font-mono font-semibold">
                        {row.valid ? `Nilai Akhir: ${row.finalScore}` : row.error}
                      </span>
                    </div>
                  ))}
                  {gradeImportPreview.length > 8 && (
                    <div className="text-slate-500 italic px-2">
                      ...dan {gradeImportPreview.length - 8} baris lainnya.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {(['Semua', 'Ganjil', 'Genap'] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setGradeSemFilter(sem)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      gradeSemFilter === sem
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sem === 'Semua' ? 'Semua Semester' : `Semester ${sem}`}
                  </button>
                ))}
              </div>
              <select
                value={gradeClassFilter}
                onChange={(e) => setGradeClassFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Semua">Semua Kelas / Rombel</option>
                {gradeClassesInScope.map((c) => (
                  <option key={c} value={c}>
                    Rombel {c}
                  </option>
                ))}
              </select>
              <select
                value={gradeSubjectFilter}
                onChange={(e) => setGradeSubjectFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Semua">Semua Mata Pelajaran</option>
                {gradeSubjectsInScope.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Manual Input / Edit Form */}
            {canInputGrades && (
              <form
                onSubmit={handleSubmitGrade}
                className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={gNisn}
                  onChange={(e) => setGNisn(e.target.value)}
                  placeholder="NIS / NISN"
                  className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={gStudentName}
                  onChange={(e) => setGStudentName(e.target.value)}
                  placeholder="Nama Lengkap Siswa..."
                  required
                  className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={gClass}
                  onChange={(e) => setGClass(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {availableClasses.map((c) => (
                    <option key={c} value={c}>
                      Rombel {c}
                    </option>
                  ))}
                </select>
                <select
                  value={gSemester}
                  onChange={(e) => setGSemester(e.target.value as 'Ganjil' | 'Genap')}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                </select>
                <select
                  value={gSubject}
                  onChange={(e) => setGSubject(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  value={gTeacher}
                  onChange={(e) => setGTeacher(e.target.value)}
                  className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {teachers.length === 0 ? (
                    <option value="Guru Pengampu">Guru Pengampu</option>
                  ) : (
                    teachers.map((t) => (
                      <option key={t.id} value={t.name}>
                        Guru: {t.name}
                      </option>
                    ))
                  )}
                </select>
                <div className="grid grid-cols-4 gap-2 md:col-span-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Formatif</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gFormative}
                      onChange={(e) => setGFormative(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">ATS</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gAts}
                      onChange={(e) => setGAts(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">AAS</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gAas}
                      onChange={(e) => setGAas(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">KKTP</label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      value={gKktp}
                      onChange={(e) => setGKktp(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div className="flex items-end gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                  >
                    {editingGradeId ? (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Simpan ({liveFinalPreview})
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Input ({liveFinalPreview})
                      </>
                    )}
                  </button>
                  {editingGradeId && (
                    <button
                      type="button"
                      onClick={resetGradeForm}
                      title="Batal edit"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Automatic Analysis Panel */}
          {totalGradeRows > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0F294A] dark:text-sky-400" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hasil Analisis Otomatis Nilai Semester ({gradeSemFilter})
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Tahun Ajaran {academicYear}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Total Nilai / Siswa Unik
                  </div>
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {totalGradeRows} ({uniqueStudentsCount} Siswa)
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900">
                  <div className="text-[11px] text-[#0F294A] dark:text-sky-300 font-medium">
                    Rata-Rata Nilai Semester
                  </div>
                  <div className="text-lg font-bold font-mono text-[#0F294A] dark:text-sky-300 mt-0.5 tabular-nums">
                    {overallAvgScore}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Ketuntasan Klasikal
                  </div>
                  <div className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                    {overallPassPct}% ({passedGradesCount} Tuntas)
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                  <div className="text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                    Perlu Remedial (&lt; KKTP)
                  </div>
                  <div className="text-lg font-bold font-mono text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums">
                    {remedialGradesCount} Nilai
                  </div>
                </div>
              </div>

              {/* Predicate Bands */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between">
                  <span className="font-medium text-emerald-800 dark:text-emerald-300">
                    Predikat A (90–100)
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {bandA}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20 flex items-center justify-between">
                  <span className="font-medium text-[#0F294A] dark:text-sky-300">
                    Predikat B (80–89)
                  </span>
                  <span className="font-mono font-bold text-[#0F294A] dark:text-sky-300">
                    {bandB}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between">
                  <span className="font-medium text-amber-800 dark:text-amber-300">
                    Predikat C (KKTP–79)
                  </span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                    {bandC}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between">
                  <span className="font-medium text-rose-800 dark:text-rose-300">
                    Predikat D (Remedial)
                  </span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                    {bandD}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                <AlertCircle className="w-4 h-4 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong>Kesimpulan Analisis Otomatis:</strong> Dari{' '}
                  <strong>{totalGradeRows} capaian nilai</strong>, rata-rata keseluruhan adalah{' '}
                  <strong>{overallAvgScore}</strong> dengan ketuntasan klasikal{' '}
                  <strong>{overallPassPct}%</strong>.{' '}
                  {overallPassPct >= 85
                    ? 'Capaian ketuntasan klasikal sangat baik (≥ 85%). Pertahankan strategi pembelajaran dan berikan pengayaan bagi siswa predikat A.'
                    : overallPassPct >= 70
                    ? `Terdapat ${remedialGradesCount} capaian di bawah KKTP yang perlu dijadwalkan pembelajaran remedial terarah.`
                    : `Tingkat ketuntasan (${overallPassPct}%) masih di bawah target 75%. Perlu evaluasi menyeluruh soal/materi bersama guru mapel.`}
                </div>
              </div>

              {/* Rekap per Mapel & Rombel */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Rekapitulasi Otomatis per Mata Pelajaran &amp; Rombel
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Mata Pelajaran</th>
                        <th className="py-2 px-3 font-medium">Rombel</th>
                        <th className="py-2 px-3 font-medium">Sem</th>
                        <th className="py-2 px-3 font-medium text-right">Siswa</th>
                        <th className="py-2 px-3 font-medium text-right">Rata-Rata</th>
                        <th className="py-2 px-3 font-medium text-right">Min / Max</th>
                        <th className="py-2 px-3 font-medium text-right">% Tuntas</th>
                        <th className="py-2 pl-3 font-medium">Status Klasikal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {subjectRecapRows.map((rec) => (
                        <tr key={rec.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">
                            {rec.subject}
                          </td>
                          <td className="py-2 px-3 font-mono">{rec.className}</td>
                          <td className="py-2 px-3">{rec.semester}</td>
                          <td className="py-2 px-3 text-right font-mono">{rec.count}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#0F294A] dark:text-sky-400">
                            {rec.avg}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500">
                            {rec.minScore} / {rec.maxScore}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold">
                            {rec.passPct}%
                          </td>
                          <td className="py-2 pl-3">
                            {rec.passPct >= 75 ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Tuntas Klasikal
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                Perlu Remedial ({rec.remedial} siswa)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Detailed Student Grades Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Daftar &amp; Pemeringkatan Nilai Siswa Semester ({sortedGrades.length} Data)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">#</th>
                    <th className="py-2.5 px-3 font-medium">Siswa &amp; NISN</th>
                    <th className="py-2.5 px-3 font-medium">Rombel / Sem</th>
                    <th className="py-2.5 px-3 font-medium">Mapel &amp; Guru</th>
                    <th className="py-2.5 px-3 font-medium text-right">Formatif</th>
                    <th className="py-2.5 px-3 font-medium text-right">ATS</th>
                    <th className="py-2.5 px-3 font-medium text-right">AAS</th>
                    <th className="py-2.5 px-3 font-medium text-right">Nilai Akhir</th>
                    <th className="py-2.5 px-3 font-medium text-right">KKTP</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    {canInputGrades && (
                      <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedGrades.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canInputGrades ? 11 : 10}
                        className="py-6 text-center text-slate-500"
                      >
                        Belum ada data nilai siswa. Unduh Template Excel untuk mengunggah nilai per semester atau input manual di atas.
                      </td>
                    </tr>
                  ) : (
                    sortedGrades.map((row, idx) => {
                      const passed = row.finalScore >= row.kktp;
                      const diff = Math.round((row.finalScore - row.kktp) * 10) / 10;
                      const predikat =
                        row.finalScore >= 90
                          ? 'A'
                          : row.finalScore >= 80
                          ? 'B'
                          : passed
                          ? 'C'
                          : 'D';
                      return (
                        <tr
                          key={row.id}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                            editingGradeId === row.id ? 'bg-sky-50/60 dark:bg-sky-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-mono font-semibold text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {row.studentName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              NISN {row.nisn}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-mono font-semibold">{row.className}</span>
                            <div className="text-[11px] text-slate-500">Sem {row.semester}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800 dark:text-slate-100">
                              {row.subject}
                            </div>
                            <div className="text-[11px] text-slate-500">{row.teacherName}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{row.formativeScore}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{row.atsScore}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{row.aasScore}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0F294A] dark:text-sky-400">
                            {row.finalScore} ({predikat})
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                            {row.kktp}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {passed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                Tuntas (+{diff})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                                Remedial ({diff})
                              </span>
                            )}
                          </td>
                          {canInputGrades && (
                            <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditGrade(row)}
                                  title="Edit Nilai Siswa"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingGradeId === row.id) resetGradeForm();
                                    onDeleteStudentGrade(row);
                                  }}
                                  title="Hapus Nilai Siswa"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Pemetaan SNBP (Khusus SMA) */}
      {activeTab === 'snbp' && jenjang === 'SMA' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Pemeringkatan Nilai Siswa &amp; Pemetaan Eligible SNBP (Kelas XII SMA)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pemeringkatan otomatis berdasarkan rata-rata nilai rapor Semester 1–5 dan kesesuaian Mata Pelajaran Pilihan Fase F.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              <label className="text-slate-600 dark:text-slate-300 font-medium">
                Kuota Akreditasi Sekolah:
              </label>
              <select
                value={snbpQuotaPct}
                onChange={(e) => setSnbpQuotaPct(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-semibold"
              >
                <option value={40}>40% (Akreditasi A)</option>
                <option value={25}>25% (Akreditasi B)</option>
                <option value={5}>5% (Akreditasi C)</option>
              </select>
            </div>
          </div>

          {canEditExams && (
            <form
              onSubmit={handleSubmitSnbp}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                value={snbpName}
                onChange={(e) => setSnbpName(e.target.value)}
                placeholder="Nama Siswa..."
                required
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={snbpNisn}
                onChange={(e) => setSnbpNisn(e.target.value)}
                placeholder="NISN..."
                required
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={snbpClass}
                onChange={(e) => setSnbpClass(e.target.value)}
                placeholder="Kelas (XII-1)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={snbpAvg}
                onChange={(e) => setSnbpAvg(Number(e.target.value))}
                placeholder="Rata-rata Sem 1-5"
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  {editingSnbpId ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Simpan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Siswa
                    </>
                  )}
                </button>
                {editingSnbpId && (
                  <button
                    type="button"
                    onClick={resetSnbpForm}
                    title="Batal edit"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={snbpPackage}
                onChange={(e) => setSnbpPackage(e.target.value)}
                placeholder="Paket Mapel Pilihan Fase F..."
                className="md:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={snbpStrong}
                onChange={(e) => setSnbpStrong(e.target.value)}
                placeholder="Mapel Pendukung (misal Matematika & Fisika)"
                className="md:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={snbpTarget}
                onChange={(e) => setSnbpTarget(e.target.value)}
                placeholder="Rekomendasi PTN / Prodi"
                className="md:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Rank</th>
                  <th className="py-2.5 px-3 font-medium">Nama Siswa &amp; NISN</th>
                  <th className="py-2.5 px-3 font-medium">Kelas</th>
                  <th className="py-2.5 px-3 font-medium">Paket Mapel Pilihan (Fase F)</th>
                  <th className="py-2.5 px-3 font-medium">Mapel Pendukung</th>
                  <th className="py-2.5 px-3 font-medium text-right">Rata-rata Sem 1–5</th>
                  <th className="py-2.5 px-3 font-medium">Status SNBP</th>
                  <th className="py-2.5 px-3 font-medium">Rekomendasi PTN / Prodi</th>
                  {canEditExams && (
                    <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rankedSnbp.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEditExams ? 9 : 8}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada data pemetaan siswa SNBP.
                    </td>
                  </tr>
                ) : (
                  rankedSnbp.map((st, index) => {
                    const isEligible = index < eligibleCount;
                    return (
                      <tr
                        key={st.id}
                        className={
                          editingSnbpId === st.id
                            ? 'bg-sky-50/70 dark:bg-sky-950/30'
                            : isEligible
                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="py-3 pr-3 font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          #{index + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {st.studentName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            NISN {st.nisn}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono">{st.className}</td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                          {st.electivePackage}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {st.strongSubjects}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {st.sem1to5Avg.toFixed(2)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEligible ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Eligible
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              Cadangan
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-medium text-[#0F294A] dark:text-sky-400">
                          {st.targetMajor}
                        </td>
                        {canEditExams && (
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditSnbp(st)}
                                title="Edit Data Siswa SNBP"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingSnbpId === st.id) resetSnbpForm();
                                  onDeleteSnbpStudent(st);
                                }}
                                title="Hapus Data Siswa SNBP"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
