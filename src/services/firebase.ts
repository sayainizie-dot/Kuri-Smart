import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Primary Firebase App for Firestore, Auth & Google Workspace OAuth
const app = getApps().some((a) => a.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const workspaceProvider = new GoogleAuthProvider();
workspaceProvider.addScope('https://www.googleapis.com/auth/drive.file');
workspaceProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
workspaceProvider.setCustomParameters({ prompt: 'select_account' });

const primaryProvider = new GoogleAuthProvider();
primaryProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory cache ONLY for Google Workspace OAuth access token (never localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
let isSigningInWorkspace = false;

function mapFirebaseAuthError(error: unknown, fallback: string): Error {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  if (code === 'auth/popup-blocked') {
    return new Error('Popup login diblokir oleh peramban. Izinkan popup untuk situs ini lalu coba lagi.');
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Jendela login Google ditutup sebelum proses selesai.');
  }
  if (code === 'auth/unauthorized-domain') {
    return new Error('Domain aplikasi ini belum diotorisasi pada konfigurasi autentikasi Google.');
  }
  if (error instanceof Error && error.message) {
    return error;
  }
  return new Error(fallback);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function initPrimaryAuth(
  onUser: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    onUser(user);
  });
}

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedWorkspaceToken) {
      onAuthSuccess?.(user, cachedWorkspaceToken);
    } else if (!isSigningInWorkspace) {
      cachedWorkspaceToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInPrimaryWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, primaryProvider);
    return result.user;
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Gagal masuk dengan akun Google.');
  }
}

export async function signOutPrimary(): Promise<void> {
  cachedWorkspaceToken = null;
  await signOut(auth);
}

export async function connectWorkspaceWithGoogle(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningInWorkspace = true;
    const result = await signInWithPopup(auth, workspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal mendapatkan token akses Google Workspace.');
    }
    cachedWorkspaceToken = credential.accessToken;
    return { user: result.user, accessToken: cachedWorkspaceToken };
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Gagal menghubungkan Google Drive & Sheets.');
  } finally {
    isSigningInWorkspace = false;
  }
}

export async function disconnectWorkspace(): Promise<void> {
  cachedWorkspaceToken = null;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export async function ensureSchoolWorkspace(user: User): Promise<string> {
  const schoolId = `school_${user.uid.slice(0, 20)}`;
  const schoolPath = `schools/${schoolId}`;
  try {
    const existingSnap = await getDocFromServer(doc(db, 'schools', schoolId));
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'schools', schoolId), {
        id: schoolId,
        name: 'Sekolah Binaan KuriSmart',
        academicYear: '2026/2027',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, schoolPath);
  }
  return schoolId;
}

export async function upsertUserProfile(
  user: User,
  role: 'wakasek' | 'staff_kurikulum' | 'kepsek' | 'guru',
  jenjang: 'SD' | 'SMP' | 'SMA'
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Pengguna KuriSmart',
        role: user.email === 'sayainizie@gmail.com' ? role : 'guru',
        jenjang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      const canUpdateRole = user.email === 'sayainizie@gmail.com';
      await updateDoc(ref, {
        displayName: user.displayName || data.displayName || 'Pengguna KuriSmart',
        jenjang,
        ...(canUpdateRole ? { role } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncRecordToFirestore(
  schoolId: string,
  record: {
    id: string;
    moduleType: string;
    jenjang: 'SD' | 'SMP' | 'SMA';
    title: string;
    status: string;
    payload: Record<string, unknown>;
  }
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `schools/${schoolId}/records/${safeId}`;
  try {
    const ref = doc(db, 'schools', schoolId, 'records', safeId);
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        schoolId,
        moduleType: record.moduleType,
        jenjang: record.jenjang,
        title: record.title.slice(0, 200),
        status: record.status.slice(0, 64),
        payload: record.payload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: record.title.slice(0, 200),
        status: record.status.slice(0, 64),
        payload: record.payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRecordFromFirestore(
  schoolId: string,
  recordId: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = recordId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `schools/${schoolId}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSchoolRecords(schoolId: string): Promise<
  Array<{
    id: string;
    moduleType: string;
    jenjang: 'SD' | 'SMP' | 'SMA';
    title: string;
    status: string;
    payload: Record<string, unknown>;
    updatedAt?: Timestamp;
  }>
> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = `schools/${schoolId}/records`;
  try {
    const q = query(
      collection(db, 'schools', schoolId, 'records'),
      where('ownerId', '==', user.uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        moduleType: data.moduleType,
        jenjang: data.jenjang,
        title: data.title,
        status: data.status,
        payload: data.payload || {},
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
