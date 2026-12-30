import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { makeId } from '../types/futsal';

export const APP_CREATOR_EMAIL = 'il_tuo_amichevole_francy_di_quartiere@proton.me';

export function isAppCreator(user: FirebaseUser | null | undefined): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === APP_CREATOR_EMAIL;
}

export type BugCategory = 'ui' | 'formazione' | 'mercato' | 'partite' | 'statistiche' | 'altro';
export type BugSeverity = 'bassa' | 'media' | 'alta' | 'critica';
export type BugStatus = 'aperto' | 'in_corso' | 'risolto' | 'chiuso';

export const BUG_CATEGORY_LABELS: Record<BugCategory, string> = {
  ui: 'Grafica / UI',
  formazione: 'Formazione e Campo',
  mercato: 'Mercato e Aste',
  partite: 'Partite e Live',
  statistiche: 'Statistiche',
  altro: 'Altro',
};

export const BUG_SEVERITY_LABELS: Record<BugSeverity, string> = {
  bassa: 'Bassa',
  media: 'Media',
  alta: 'Alta',
  critica: 'Critica',
};

export const BUG_STATUS_LABELS: Record<BugStatus, string> = {
  aperto: 'Aperto',
  in_corso: 'In corso',
  risolto: 'Risolto',
  chiuso: 'Chiuso',
};

export const BUG_REPORT_LIMITS = {
  titleMin: 3,
  titleMax: 120,
  descriptionMin: 5,
  descriptionMax: 2000,
  pageContextMax: 120,
  deviceInfoMax: 200,
  creatorNoteMax: 500,
} as const;

export interface BugReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  title: string;
  description: string;
  category: BugCategory;
  severity: BugSeverity;
  status: BugStatus;
  pageContext: string;
  deviceInfo: string;
  creatorNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function detectDeviceSummary(): string {
  if (typeof window === 'undefined') return 'Browser';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const kind = w < 640 ? 'Mobile' : w < 1024 ? 'Tablet' : 'Desktop';
  return `${kind} · ${w}×${h}`.slice(0, BUG_REPORT_LIMITS.deviceInfoMax);
}

export function subscribeBugReports(
  user: FirebaseUser,
  onData: (reports: BugReport[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const creator = isAppCreator(user);
  const colRef = collection(db, 'bugReports');
  const q = creator
    ? query(colRef, limit(100))
    : query(colRef, where('reporterUid', '==', user.uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const list: BugReport[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
          reporterName: typeof data.reporterName === 'string' ? data.reporterName : 'Utente',
          title: typeof data.title === 'string' ? data.title : '',
          description: typeof data.description === 'string' ? data.description : '',
          category: (data.category as BugCategory) || 'altro',
          severity: (data.severity as BugSeverity) || 'media',
          status: (data.status as BugStatus) || 'aperto',
          pageContext: typeof data.pageContext === 'string' ? data.pageContext : '',
          deviceInfo: typeof data.deviceInfo === 'string' ? data.deviceInfo : '',
          creatorNote: typeof data.creatorNote === 'string' ? data.creatorNote : '',
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'bugReports');
      } catch {
        // Error logged by handleFirestoreError
      }
    },
  );
}

export async function createBugReport(params: {
  user: FirebaseUser;
  title: string;
  description: string;
  category: BugCategory;
  severity: BugSeverity;
  pageContext: string;
  deviceInfo: string;
}): Promise<string> {
  const title = params.title.trim().slice(0, BUG_REPORT_LIMITS.titleMax);
  const description = params.description.trim().slice(0, BUG_REPORT_LIMITS.descriptionMax);
  if (title.length < BUG_REPORT_LIMITS.titleMin) {
    throw new Error(`Inserisci un titolo di almeno ${BUG_REPORT_LIMITS.titleMin} caratteri.`);
  }
  if (description.length < BUG_REPORT_LIMITS.descriptionMin) {
    throw new Error(`Descrivi il problema con almeno ${BUG_REPORT_LIMITS.descriptionMin} caratteri.`);
  }

  const id = makeId('bug');
  const path = `bugReports/${id}`;
  const reporterName = (
    params.user.displayName ||
    params.user.email?.split('@')[0] ||
    'Allenatore'
  ).slice(0, 80);

  try {
    await setDoc(doc(db, 'bugReports', id), {
      id,
      reporterUid: params.user.uid,
      reporterName,
      title,
      description,
      category: params.category,
      severity: params.severity,
      status: 'aperto',
      pageContext: params.pageContext.trim().slice(0, BUG_REPORT_LIMITS.pageContextMax),
      deviceInfo: params.deviceInfo.trim().slice(0, BUG_REPORT_LIMITS.deviceInfoMax),
      creatorNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBugReportStatus(params: {
  reportId: string;
  status: BugStatus;
  creatorNote: string;
}): Promise<void> {
  const path = `bugReports/${params.reportId}`;
  try {
    await updateDoc(doc(db, 'bugReports', params.reportId), {
      status: params.status,
      creatorNote: params.creatorNote.trim().slice(0, BUG_REPORT_LIMITS.creatorNoteMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBugReport(reportId: string): Promise<void> {
  const path = `bugReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'bugReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
