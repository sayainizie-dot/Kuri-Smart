import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Layers,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ClassRoomMaster,
  Jenjang,
  SubjectMaster,
  TeacherAllocation,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';
import {
  downloadClassroomsTemplateExcel,
  downloadSubjectsTemplateExcel,
  exportClassroomsToExcel,
  downloadTeachersTemplateExcel,
  exportSubjectsToExcel,
  exportTeachersToExcel,
  ParsedClassroomImportRow,
  ParsedSubjectImportRow,
  ParsedTeacherImportRow,
  parseClassroomsExcelFile,
  parseSubjectsExcelFile,
  parseTeachersExcelFile,
} from '../../utils/excelMasterData';

interface MasterGuruMapelModuleProps {
  jenjang: Jenjang;
  canEdit: boolean;
  teachers: TeacherAllocation[];
  subjects: SubjectMaster[];
  classrooms: ClassRoomMaster[];
  onAddTeacher: (t: Omit<TeacherAllocation, 'id'>) => void;
  onImportTeachers: (rows: ParsedTeacherImportRow[]) => void;
  onUpdateTeacher: (id: string, next: Partial<TeacherAllocation>, prevName: string) => void;
  onDeleteTeacher: (t: TeacherAllocation) => void;
  onAddSubject: (s: Omit<SubjectMaster, 'id'>) => void;
  onImportSubjects: (rows: ParsedSubjectImportRow[]) => void;
  onUpdateSubject: (id: string, next: Partial<SubjectMaster>, prevName: string) => void;
  onDeleteSubject: (s: SubjectMaster) => void;
  onAddClassroom: (c: Omit<ClassRoomMaster, 'id'>) => void;
  onUpdateClassroom: (id: string, next: Partial<ClassRoomMaster>, prevName: string) => void;
  onDeleteClassroom: (c: ClassRoomMaster) => void;
  onBulkDeleteClassrooms: (ids: string[]) => void;
  onApplyClassroomExcelBatch: (
    toAdd: ParsedClassroomImportRow[],
    toDeleteNames: string[]
  ) => void;
}

export const MasterGuruMapelModule: React.FC<MasterGuruMapelModuleProps> = ({
  jenjang,
  canEdit,
  teachers,
  subjects,
  classrooms,
  onAddTeacher,
  onImportTeachers,
  onUpdateTeacher,
  onDeleteTeacher,
  onAddSubject,
  onImportSubjects,
  onUpdateSubject,
  onDeleteSubject,
  onAddClassroom,
  onUpdateClassroom,
  onDeleteClassroom,
  onBulkDeleteClassrooms,
  onApplyClassroomExcelBatch,
}) => {
  const [activeTab, setActiveTab] = useState<'guru' | 'mapel' | 'kelas'>('guru');
  const meta = JENJANG_META[jenjang];
  const teacherFileRef = useRef<HTMLInputElement>(null);
  const subjectFileRef = useRef<HTMLInputElement>(null);
  const classFileRef = useRef<HTMLInputElement>(null);

  const availableRombelNames =
    classrooms.length > 0 ? classrooms.map((c) => c.name) : meta.classes;
  const availableSubjectNames =
    subjects.length > 0 ? subjects.map((s) => s.name) : [...meta.subjects, ...meta.electiveSubjects];

  // Teacher Form (supports Add and Edit) — tanpa status PNS/PPPK/GTY/Honorer
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [editingTeacherPrevName, setEditingTeacherPrevName] = useState('');
  const [tName, setTName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tRoleType, setTRoleType] = useState<TeacherAllocation['roleType']>(
    jenjang === 'SD' ? 'Guru Kelas' : 'Guru Mapel'
  );
  const [tSubject, setTSubject] = useState(availableSubjectNames[0] || '');
  const [tRombel, setTRombel] = useState(availableRombelNames[0] || '');
  const [tJp, setTJp] = useState(24);
  const [tDuty, setTDuty] = useState('Wali Kelas');
  const [tDutyJp, setTDutyJp] = useState(2);

  // Subject Form (supports Add and Edit)
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectPrevName, setEditingSubjectPrevName] = useState('');
  const [sCode, setSCode] = useState('');
  const [sName, setSName] = useState('');
  const [sCategory, setSCategory] = useState<SubjectMaster['category']>(
    jenjang === 'SD' ? 'Guru Kelas / Tematik' : 'Mapel Wajib'
  );
  const [sJp, setSJp] = useState(4);
  const [sKktp, setSKktp] = useState(78);

  // Classroom / Rombel Form & Selection
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassPrevName, setEditingClassPrevName] = useState('');
  const [cName, setCName] = useState('');
  const [cGrade, setCGrade] = useState(meta.gradeLevels[0] || '');
  const [cHomeroom, setCHomeroom] = useState(teachers[0]?.name || '');
  const [cStudents, setCStudents] = useState(32);
  const [cRoom, setCRoom] = useState('');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [classExcelMode, setClassExcelMode] = useState<'AUTO' | 'TAMBAH' | 'HAPUS'>('AUTO');

  // Excel Import Previews
  const [teacherPreview, setTeacherPreview] = useState<ParsedTeacherImportRow[]>([]);
  const [subjectPreview, setSubjectPreview] = useState<ParsedSubjectImportRow[]>([]);
  const [classPreview, setClassPreview] = useState<ParsedClassroomImportRow[]>([]);
  const [importError, setImportError] = useState('');

  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setEditingTeacherPrevName('');
    setTName('');
    setTNip('');
    setTEmail('');
    setTPhone('');
    setTRoleType(jenjang === 'SD' ? 'Guru Kelas' : 'Guru Mapel');
    setTSubject(availableSubjectNames[0] || '');
    setTRombel(availableRombelNames[0] || '');
    setTJp(24);
    setTDuty('Wali Kelas');
    setTDutyJp(2);
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    const payload = {
      jenjang,
      name: tName.trim(),
      nip: tNip.trim() || '-',
      email: tEmail.trim(),
      phone: tPhone.trim(),
      roleType: tRoleType,
      subjects: [tSubject || availableSubjectNames[0] || 'Umum'],
      rombelList: [tRombel || availableRombelNames[0] || '-'],
      teachingHours: Number(tJp) || 0,
      additionalDuty: tDuty.trim() || 'Tidak Ada',
      additionalHours: Number(tDutyJp) || 0,
      statusHadir: 'Hadir' as const,
    };

    if (editingTeacherId) {
      onUpdateTeacher(editingTeacherId, payload, editingTeacherPrevName);
    } else {
      onAddTeacher(payload);
    }
    resetTeacherForm();
  };

  const startEditTeacher = (t: TeacherAllocation) => {
    setEditingTeacherId(t.id);
    setEditingTeacherPrevName(t.name);
    setTName(t.name);
    setTNip(t.nip);
    setTEmail(t.email || '');
    setTPhone(t.phone || '');
    setTRoleType(t.roleType);
    setTSubject(t.subjects[0] || availableSubjectNames[0] || '');
    setTRombel(t.rombelList[0] || availableRombelNames[0] || '');
    setTJp(t.teachingHours);
    setTDuty(t.additionalDuty);
    setTDutyJp(t.additionalHours);
  };

  const resetSubjectForm = () => {
    setEditingSubjectId(null);
    setEditingSubjectPrevName('');
    setSCode('');
    setSName('');
    setSCategory(jenjang === 'SD' ? 'Guru Kelas / Tematik' : 'Mapel Wajib');
    setSJp(4);
    setSKktp(78);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim() || !sCode.trim()) return;
    const payload = {
      jenjang,
      code: sCode.trim().toUpperCase(),
      name: sName.trim(),
      category: sCategory,
      jpPerWeek: Number(sJp) || 2,
      kktp: Number(sKktp) || 75,
    };
    if (editingSubjectId) {
      onUpdateSubject(editingSubjectId, payload, editingSubjectPrevName);
    } else {
      onAddSubject(payload);
    }
    resetSubjectForm();
  };

  const startEditSubject = (s: SubjectMaster) => {
    setEditingSubjectId(s.id);
    setEditingSubjectPrevName(s.name);
    setSCode(s.code);
    setSName(s.name);
    setSCategory(s.category);
    setSJp(s.jpPerWeek);
    setSKktp(s.kktp);
  };

  const resetClassForm = () => {
    setEditingClassId(null);
    setEditingClassPrevName('');
    setCName('');
    setCGrade(meta.gradeLevels[0] || '');
    setCHomeroom(teachers[0]?.name || '');
    setCStudents(32);
    setCRoom('');
  };

  const handleSaveClassroom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const payload: Omit<ClassRoomMaster, 'id'> = {
      jenjang,
      name: cName.trim(),
      gradeLevel: cGrade || meta.gradeLevels[0] || '-',
      homeroomTeacher: cHomeroom.trim() || '-',
      studentCount: Math.max(0, Number(cStudents) || 0),
      roomCode: cRoom.trim() || `R.${cName.trim()}`,
    };
    if (editingClassId) {
      onUpdateClassroom(editingClassId, payload, editingClassPrevName);
    } else {
      onAddClassroom(payload);
    }
    resetClassForm();
  };

  const startEditClassroom = (cls: ClassRoomMaster) => {
    setEditingClassId(cls.id);
    setEditingClassPrevName(cls.name);
    setCName(cls.name);
    setCGrade(cls.gradeLevel);
    setCHomeroom(cls.homeroomTeacher);
    setCStudents(cls.studentCount);
    setCRoom(cls.roomCode);
  };

  const handleTeacherFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseTeachersExcelFile(file, jenjang);
      if (parsed.length === 0) {
        setImportError('File Excel guru kosong atau hanya berisi header.');
        setTeacherPreview([]);
      } else {
        setTeacherPreview(parsed);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel guru.');
    } finally {
      if (teacherFileRef.current) teacherFileRef.current.value = '';
    }
  };

  const handleSubjectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSubjectsExcelFile(file, jenjang);
      if (parsed.length === 0) {
        setImportError('File Excel mata pelajaran kosong atau hanya berisi header.');
        setSubjectPreview([]);
      } else {
        setSubjectPreview(parsed);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel mapel.');
    } finally {
      if (subjectFileRef.current) subjectFileRef.current.value = '';
    }
  };

  const handleClassFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseClassroomsExcelFile(file, jenjang, classExcelMode);
      if (parsed.length === 0) {
        setImportError('File Excel kelas / rombel kosong atau hanya berisi header.');
        setClassPreview([]);
      } else {
        setClassPreview(parsed);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel kelas / rombel.');
    } finally {
      if (classFileRef.current) classFileRef.current.value = '';
    }
  };

  const validTeachers = teacherPreview.filter((r) => r.valid);
  const validSubjects = subjectPreview.filter((r) => r.valid);
  const validClassRows = classPreview.filter((r) => r.valid);
  const classToAdd = validClassRows.filter((r) => r.action === 'TAMBAH');
  const classToDelete = validClassRows.filter((r) => r.action === 'HAPUS');

  const toggleClassSelection = (id: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allClassesSelected =
    classrooms.length > 0 && classrooms.every((c) => selectedClassIds.includes(c.id));

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Master Guru, Mata Pelajaran &amp; Kelas/Rombel ({jenjang})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data ini terintegrasi langsung dengan Jadwal KBM, Administrasi Perangkat Guru, Supervisi, Asesmen, dan E-Rapor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => {
              setActiveTab('guru');
              setImportError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'guru'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Identitas Guru ({teachers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('mapel');
              setImportError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'mapel'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Mata Pelajaran ({subjects.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('kelas');
              setImportError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'kelas'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Kelas / Rombel ({classrooms.length})
          </button>
        </div>
      </div>

      {/* TAB 1: Master Identitas Guru */}
      {activeTab === 'guru' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          {/* Excel Import / Template / Export Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Kelola Data Guru via Excel / Manual
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadTeachersTemplateExcel(jenjang)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Template Guru (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => teacherFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import Excel Guru
                  </button>
                  <input
                    ref={teacherFileRef}
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={handleTeacherFileUpload}
                    className="hidden"
                  />
                </>
              )}
              <button
                type="button"
                onClick={() => exportTeachersToExcel(teachers, jenjang)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel (.xlsx)
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {importError}
            </div>
          )}

          {teacherPreview.length > 0 && canEdit && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Pratinjau Import Guru ({validTeachers.length} valid dari {teacherPreview.length} baris)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTeacherPreview([])}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={validTeachers.length === 0}
                    onClick={() => {
                      onImportTeachers(validTeachers);
                      setTeacherPreview([]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Import {validTeachers.length} Guru
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-1.5 pr-2">Nama Guru</th>
                      <th className="py-1.5 px-2">NIP</th>
                      <th className="py-1.5 px-2">Mapel</th>
                      <th className="py-1.5 px-2">JTM</th>
                      <th className="py-1.5 pl-2">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
                    {teacherPreview.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2 font-medium">{row.name || '-'}</td>
                        <td className="py-1.5 px-2 font-mono">{row.nip}</td>
                        <td className="py-1.5 px-2">{row.subjects.join(', ')}</td>
                        <td className="py-1.5 px-2 font-mono">
                          {row.teachingHours + row.additionalHours} JP
                        </td>
                        <td className="py-1.5 pl-2">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Valid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertTriangle className="w-3 h-3" /> {row.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleSaveTeacher}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                placeholder="Nama lengkap & gelar..."
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <input
                type="text"
                placeholder="NIP / NUPTK"
                value={tNip}
                onChange={(e) => setTNip(e.target.value)}
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <select
                value={tSubject}
                onChange={(e) => setTSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {availableSubjectNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={tRombel}
                onChange={(e) => setTRombel(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {availableRombelNames.map((c) => (
                  <option key={c} value={c}>
                    Rombel {c}
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  {editingTeacherId ? (
                    <>
                      <Save className="w-3.5 h-3.5" /> Simpan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" /> Tambah Guru
                    </>
                  )}
                </button>
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
                    title="Batal edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input
                  type="email"
                  placeholder="Email dinas guru"
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  placeholder="No. HP / WhatsApp"
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={tRoleType}
                  onChange={(e) =>
                    setTRoleType(e.target.value as TeacherAllocation['roleType'])
                  }
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="Guru Kelas">Guru Kelas</option>
                  <option value="Guru Mapel">Guru Mapel</option>
                  <option value="Guru Mapel Pilihan">Guru Mapel Pilihan</option>
                </select>
                <input
                  type="text"
                  placeholder="Tugas Tambahan (mis. Wali Kelas)"
                  value={tDuty}
                  onChange={(e) => setTDuty(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={tJp}
                    onChange={(e) => setTJp(Number(e.target.value))}
                    className="w-16 px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    title="JP Mengajar"
                  />
                  <span className="text-slate-500">JP +</span>
                  <input
                    type="number"
                    min={0}
                    max={18}
                    value={tDutyJp}
                    onChange={(e) => setTDutyJp(Number(e.target.value))}
                    className="w-14 px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    title="JP Tugas Tambahan"
                  />
                </div>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Nama Guru &amp; NIP</th>
                  <th className="py-2.5 px-3 font-medium">Kontak</th>
                  <th className="py-2.5 px-3 font-medium">Mapel Diampu</th>
                  <th className="py-2.5 px-3 font-medium">Rombel</th>
                  <th className="py-2.5 px-3 font-medium">Tugas Tambahan</th>
                  <th className="py-2.5 px-3 font-medium text-right">Total JTM</th>
                  {canEdit && <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teachers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 7 : 6}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada data guru. Tambahkan manual atau impor menggunakan template Excel.
                    </td>
                  </tr>
                ) : (
                  teachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {t.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          NIP {t.nip} · {t.roleType}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        <div>{t.email || '-'}</div>
                        <div className="text-[11px] font-mono text-slate-400">{t.phone || '-'}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                        {t.subjects.join(', ')}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {t.rombelList.join(', ')}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {t.additionalDuty} ({t.additionalHours} JP)
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {t.teachingHours + t.additionalHours} JP
                      </td>
                      {canEdit && (
                        <td className="py-3 pl-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditTeacher(t)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Ubah identitas guru"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTeacher(t)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Hapus guru"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* TAB 2: Master Mata Pelajaran */}
      {activeTab === 'mapel' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          {/* Excel Import / Template / Export Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Kelola Mata Pelajaran via Excel / Manual
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadSubjectsTemplateExcel(jenjang)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Template Mapel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => subjectFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import Excel Mapel
                  </button>
                  <input
                    ref={subjectFileRef}
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={handleSubjectFileUpload}
                    className="hidden"
                  />
                </>
              )}
              <button
                type="button"
                onClick={() => exportSubjectsToExcel(subjects, jenjang)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel (.xlsx)
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {importError}
            </div>
          )}

          {subjectPreview.length > 0 && canEdit && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Pratinjau Import Mata Pelajaran ({validSubjects.length} valid dari {subjectPreview.length} baris)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubjectPreview([])}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={validSubjects.length === 0}
                    onClick={() => {
                      onImportSubjects(validSubjects);
                      setSubjectPreview([]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Import {validSubjects.length} Mapel
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-1.5 pr-2">Kode</th>
                      <th className="py-1.5 px-2">Nama Mapel</th>
                      <th className="py-1.5 px-2">Kategori</th>
                      <th className="py-1.5 px-2">JP / KKTP</th>
                      <th className="py-1.5 pl-2">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
                    {subjectPreview.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2 font-mono font-semibold">{row.code || '-'}</td>
                        <td className="py-1.5 px-2 font-medium">{row.name || '-'}</td>
                        <td className="py-1.5 px-2">{row.category}</td>
                        <td className="py-1.5 px-2 font-mono">
                          {row.jpPerWeek} JP · KKTP {row.kktp}
                        </td>
                        <td className="py-1.5 pl-2">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Valid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertTriangle className="w-3 h-3" /> {row.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleSaveSubject}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                placeholder="Kode (mis. FIS-P)"
                value={sCode}
                onChange={(e) => setSCode(e.target.value)}
                className="px-3 py-2 text-xs font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <input
                type="text"
                placeholder="Nama Mata Pelajaran..."
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <select
                value={sCategory}
                onChange={(e) => setSCategory(e.target.value as SubjectMaster['category'])}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Guru Kelas / Tematik">Guru Kelas / Tematik</option>
                <option value="Mapel Wajib">Mapel Wajib</option>
                <option value="Mapel Pilihan Fase F">Mapel Pilihan Fase F</option>
                <option value="Muatan Lokal">Muatan Lokal</option>
              </select>
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={sJp}
                  onChange={(e) => setSJp(Number(e.target.value))}
                  className="w-16 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  title="JP per minggu"
                />
                <span className="text-slate-500">JP</span>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={sKktp}
                  onChange={(e) => setSKktp(Number(e.target.value))}
                  className="w-16 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  title="Nilai KKTP"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  {editingSubjectId ? (
                    <>
                      <Save className="w-3.5 h-3.5" /> Simpan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" /> Tambah Mapel
                    </>
                  )}
                </button>
                {editingSubjectId && (
                  <button
                    type="button"
                    onClick={resetSubjectForm}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
                    title="Batal edit"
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
                  <th className="py-2.5 pr-3 font-medium">Kode</th>
                  <th className="py-2.5 px-3 font-medium">Nama Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-medium">Kategori Kurikulum</th>
                  <th className="py-2.5 px-3 font-medium text-right">Alokasi / Minggu</th>
                  <th className="py-2.5 px-3 font-medium text-right">KKTP</th>
                  {canEdit && <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 6 : 5}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada data mata pelajaran. Tambahkan manual atau impor menggunakan template Excel.
                    </td>
                  </tr>
                ) : (
                  subjects.map((subj) => (
                    <tr key={subj.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#0F294A] dark:text-sky-400">
                        {subj.code}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {subj.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {subj.category}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {subj.jpPerWeek} JP
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {subj.kktp}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 pl-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditSubject(subj)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Ubah mata pelajaran"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSubject(subj)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Hapus mata pelajaran"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* TAB 3: Master Kelas / Rombel (Input & Hapus via Template Excel atau Manual) */}
      {activeTab === 'kelas' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Kelola Kelas / Rombel via Template Excel (Input &amp; Hapus) atau Manual
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Gunakan kolom <strong>Aksi (TAMBAH / HAPUS)</strong> pada template Excel untuk menambah atau menghapus rombel secara massal.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadClassroomsTemplateExcel(jenjang)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Template Kelas (.xlsx)
                  </button>
                  <select
                    value={classExcelMode}
                    onChange={(e) =>
                      setClassExcelMode(e.target.value as 'AUTO' | 'TAMBAH' | 'HAPUS')
                    }
                    title="Mode baca file Excel Kelas"
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                  >
                    <option value="AUTO">Sesuai Kolom Aksi</option>
                    <option value="TAMBAH">Tambah Semua Baris</option>
                    <option value="HAPUS">Hapus Semua Baris</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => classFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Excel Kelas
                  </button>
                  <input
                    ref={classFileRef}
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={handleClassFileUpload}
                    className="hidden"
                  />
                </>
              )}
              <button
                type="button"
                onClick={() => exportClassroomsToExcel(classrooms, jenjang)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel (.xlsx)
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {importError}
            </div>
          )}

          {classPreview.length > 0 && canEdit && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Pratinjau Excel Kelas/Rombel: {classToAdd.length} Tambah · {classToDelete.length} Hapus (dari {classPreview.length} baris)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setClassPreview([])}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={validClassRows.length === 0}
                    onClick={() => {
                      onApplyClassroomExcelBatch(
                        classToAdd,
                        classToDelete.map((r) => r.name)
                      );
                      setClassPreview([]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Proses {validClassRows.length} Baris Excel
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-1.5 pr-2">Aksi</th>
                      <th className="py-1.5 px-2">Nama Rombel</th>
                      <th className="py-1.5 px-2">Tingkat</th>
                      <th className="py-1.5 px-2">Wali Kelas</th>
                      <th className="py-1.5 px-2">Siswa / Ruang</th>
                      <th className="py-1.5 pl-2">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
                    {classPreview.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${
                              row.action === 'HAPUS'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {row.action}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 font-semibold">{row.name || '-'}</td>
                        <td className="py-1.5 px-2">{row.gradeLevel}</td>
                        <td className="py-1.5 px-2">{row.homeroomTeacher}</td>
                        <td className="py-1.5 px-2 font-mono">
                          {row.studentCount} siswa · {row.roomCode}
                        </td>
                        <td className="py-1.5 pl-2">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Valid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertTriangle className="w-3 h-3" /> {row.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleSaveClassroom}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                placeholder="Nama Rombel (mis. X-1 / 7A)"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <select
                value={cGrade}
                onChange={(e) => setCGrade(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {meta.gradeLevels.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Nama Wali Kelas"
                value={cHomeroom}
                onChange={(e) => setCHomeroom(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={cStudents}
                  onChange={(e) => setCStudents(Number(e.target.value))}
                  className="w-16 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  title="Jumlah Siswa"
                />
                <input
                  type="text"
                  placeholder="Ruang"
                  value={cRoom}
                  onChange={(e) => setCRoom(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  {editingClassId ? (
                    <>
                      <Save className="w-3.5 h-3.5" /> Simpan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" /> Tambah Kelas
                    </>
                  )}
                </button>
                {editingClassId && (
                  <button
                    type="button"
                    onClick={resetClassForm}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
                    title="Batal edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          )}

          {canEdit && selectedClassIds.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs">
              <span className="font-medium text-rose-700 dark:text-rose-300">
                {selectedClassIds.length} kelas / rombel terpilih
              </span>
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteClassrooms(selectedClassIds);
                  setSelectedClassIds([]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-rose-600 text-white hover:bg-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Terpilih ({selectedClassIds.length})
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  {canEdit && (
                    <th className="py-2.5 pr-2 w-8">
                      <input
                        type="checkbox"
                        checked={allClassesSelected}
                        onChange={(e) =>
                          setSelectedClassIds(
                            e.target.checked ? classrooms.map((c) => c.id) : []
                          )
                        }
                        aria-label="Pilih semua kelas"
                      />
                    </th>
                  )}
                  <th className="py-2.5 pr-3 font-medium">Nama Kelas / Rombel</th>
                  <th className="py-2.5 px-3 font-medium">Tingkat</th>
                  <th className="py-2.5 px-3 font-medium">Wali Kelas</th>
                  <th className="py-2.5 px-3 font-medium text-right">Jumlah Siswa</th>
                  <th className="py-2.5 px-3 font-medium">Kode Ruang</th>
                  {canEdit && <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {classrooms.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 7 : 5}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada data kelas / rombel terdaftar. Unduh template Excel untuk menginput rombel secara cepat.
                    </td>
                  </tr>
                ) : (
                  classrooms.map((cls) => (
                    <tr key={cls.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      {canEdit && (
                        <td className="py-2.5 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedClassIds.includes(cls.id)}
                            onChange={() => toggleClassSelection(cls.id)}
                            aria-label={`Pilih kelas ${cls.name}`}
                          />
                        </td>
                      )}
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                        {cls.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {cls.gradeLevel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {cls.homeroomTeacher || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {cls.studentCount} Siswa
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {cls.roomCode || '-'}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 pl-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditClassroom(cls)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit kelas / rombel"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingClassId === cls.id) resetClassForm();
                              onDeleteClassroom(cls);
                            }}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Hapus kelas / rombel"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
    </div>
  );
};
