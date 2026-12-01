import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDoc
} from 'firebase/firestore';
import {
  DEFAULT_FONNTE_CONFIG,
  INITIAL_BIODATA_FIELDS,
  INITIAL_COMPETITIONS,
  INITIAL_MEMBERS_DATA,
  TEAM_MEMBERS
} from './constants';
import { FIREBASE_WEB_CONFIG } from './firebaseConfig';

const LS_COMP_KEY = 'markas_lomba_competitions_v3';
const LS_MEMBERS_KEY = 'markas_lomba_members_v3';
const LS_TEAM_CONFIG_KEY = 'markas_lomba_team_config_v1';
const LS_FONNTE_KEY = 'markas_lomba_fonnte_config_v1';

function compareCompetitionDeadlines(a, b) {
  const dateA = Date.parse(a.deadline);
  const dateB = Date.parse(b.deadline);
  if (!Number.isFinite(dateA)) return Number.isFinite(dateB) ? 1 : 0;
  if (!Number.isFinite(dateB)) return -1;
  return dateA - dateB;
}

function resolveFirebaseConfig() {
  try {
    if (typeof globalThis.__firebase_config !== 'undefined' && globalThis.__firebase_config) {
      return typeof globalThis.__firebase_config === 'string'
        ? JSON.parse(globalThis.__firebase_config)
        : globalThis.__firebase_config;
    }
    if (import.meta.env?.VITE_FIREBASE_CONFIG) {
      return JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG);
    }
  } catch (e) {
    console.warn('Invalid Firebase config, using bundled config:', e);
  }
  if (import.meta.env?.VITE_LOCAL_ONLY === 'true') return null;
  return FIREBASE_WEB_CONFIG;
}

const firebaseConfig = resolveFirebaseConfig();
export const appId =
  typeof globalThis.__app_id !== 'undefined'
    ? globalThis.__app_id
    : import.meta.env?.VITE_APP_ID || 'markas-lomba-tim';

export const firebaseProjectId =
  firebaseConfig?.projectId ||
  import.meta.env?.VITE_FIREBASE_PROJECT_ID ||
  'markas-lomba-project';

let firebaseApp = null;
let auth = null;
let db = null;

if (firebaseConfig) {
  firebaseApp = initializeApp(firebaseConfig);
  // Login hanya berlaku selama tab terbuka: tutup tab/browser = wajib masukkan kode lagi
  auth = initializeAuth(firebaseApp, { persistence: browserSessionPersistence });
  // Bersihkan sesi permanen dari versi lama (dulu login disimpan di IndexedDB)
  try {
    globalThis.indexedDB?.deleteDatabase('firebaseLocalStorageDb');
  } catch {
    /* tidak masalah kalau browser menolak */
  }
  db = getFirestore(firebaseApp);
}

export const isCloudMode = Boolean(firebaseConfig && db && auth);

const LOCAL_SYNC_EVENT = 'markas-local-sync';
function emitLocalSync() {
  window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
}

function readLocalCompetitions() {
  try {
    const raw = localStorage.getItem(LS_COMP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn(e);
  }
  localStorage.setItem(LS_COMP_KEY, JSON.stringify(INITIAL_COMPETITIONS));
  return [...INITIAL_COMPETITIONS];
}

function readLocalMembers() {
  try {
    const raw = localStorage.getItem(LS_MEMBERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (e) {
    console.warn(e);
  }
  localStorage.setItem(LS_MEMBERS_KEY, JSON.stringify(INITIAL_MEMBERS_DATA));
  return { ...INITIAL_MEMBERS_DATA };
}

function readLocalTeamConfig() {
  try {
    const raw = localStorage.getItem(LS_TEAM_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.memberOrder) && Array.isArray(parsed.biodataFields)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn(e);
  }
  const initial = {
    memberOrder: [...TEAM_MEMBERS],
    biodataFields: [...INITIAL_BIODATA_FIELDS]
  };
  localStorage.setItem(LS_TEAM_CONFIG_KEY, JSON.stringify(initial));
  return initial;
}

function readLocalFonnteConfig() {
  try {
    const raw = localStorage.getItem(LS_FONNTE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_FONNTE_CONFIG, ...parsed };
      }
    }
  } catch (e) {
    console.warn(e);
  }
  localStorage.setItem(LS_FONNTE_KEY, JSON.stringify(DEFAULT_FONNTE_CONFIG));
  return { ...DEFAULT_FONNTE_CONFIG };
}

// Akun bersama tim di Firebase Authentication (Email/Password).
// Kode tim yang diketik pengguna dipakai sebagai password akun ini.
export const TEAM_LOGIN_EMAIL = 'tim.okchamp@markaslomba.app';

/** "Ok Champ!", "OKCHAMP", "ok champ" -> "okchamp" */
export function normalizeTeamCode(code) {
  return String(code || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export async function signInWithTeamCode(code) {
  if (!isCloudMode) return;
  await signInWithEmailAndPassword(auth, TEAM_LOGIN_EMAIL, normalizeTeamCode(code));
}

export async function signOutTeam() {
  if (!isCloudMode) return;
  await signOut(auth);
}

/**
 * Memanggil callback dengan user tim, atau null kalau belum login.
 * Sesi anonim lama (versi sebelum ada login) otomatis dikeluarkan.
 */
export function subscribeAuth(callback) {
  if (!isCloudMode) {
    callback({ uid: 'local-squad-user', isLocal: true });
    return () => {};
  }
  return onAuthStateChanged(auth, (currentUser) => {
    if (currentUser?.isAnonymous) {
      signOut(auth).catch(() => {});
      callback(null);
      return;
    }
    callback(currentUser || null);
  });
}

export function subscribeMarkasData(
  user,
  { onCompetitions, onMembers, onTeamConfig, onFonnteConfig, onError }
) {
  if (!user) return () => {};

  if (!isCloudMode) {
    const syncNow = () => {
      const list = readLocalCompetitions().sort(compareCompetitionDeadlines);
      onCompetitions(list);
      onMembers(readLocalMembers());
      onTeamConfig?.(readLocalTeamConfig());
      onFonnteConfig?.(readLocalFonnteConfig());
    };
    syncNow();
    window.addEventListener(LOCAL_SYNC_EVENT, syncNow);
    return () => window.removeEventListener(LOCAL_SYNC_EVENT, syncNow);
  }

  const compColRef = collection(db, 'artifacts', appId, 'public', 'data', 'competitions');
  const membersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'members');
  const teamConfigDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'meta', 'team_config');
  const fonnteConfigDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'meta', 'fonnte_config');

  const seedInitialDataIfEmpty = async () => {
    try {
      const metaDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'meta', 'init_flag_v3');
      const metaSnap = await getDoc(metaDocRef);
      if (!metaSnap.exists()) {
        for (const comp of INITIAL_COMPETITIONS) {
          await setDoc(doc(compColRef, comp.id), comp);
        }
        for (const memberKey of TEAM_MEMBERS) {
          await setDoc(doc(membersColRef, memberKey), INITIAL_MEMBERS_DATA[memberKey]);
        }
        await setDoc(teamConfigDocRef, {
          memberOrder: [...TEAM_MEMBERS],
          biodataFields: [...INITIAL_BIODATA_FIELDS]
        });
        await setDoc(fonnteConfigDocRef, DEFAULT_FONNTE_CONFIG);
        await setDoc(metaDocRef, { initialized: true, createdAt: new Date().toISOString() });
      } else {
        // Pastikan meta/team_config & meta/fonnte_config ada untuk database lama
        const [tcSnap, fcSnap] = await Promise.all([
          getDoc(teamConfigDocRef),
          getDoc(fonnteConfigDocRef)
        ]);
        if (!tcSnap.exists()) {
          await setDoc(teamConfigDocRef, {
            memberOrder: [...TEAM_MEMBERS],
            biodataFields: [...INITIAL_BIODATA_FIELDS]
          });
        }
        if (!fcSnap.exists()) {
          await setDoc(fonnteConfigDocRef, DEFAULT_FONNTE_CONFIG);
        }
      }
    } catch (err) {
      console.error('Seed check error:', err);
    }
  };
  seedInitialDataIfEmpty();

  const unsubComp = onSnapshot(
    compColRef,
    (snapshot) => {
      const list = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      list.sort(compareCompetitionDeadlines);
      onCompetitions(list);
    },
    (error) => {
      console.error('Firestore competitions listener error:', error);
      onError?.(error);
    }
  );

  const unsubMembers = onSnapshot(
    membersColRef,
    (snapshot) => {
      const updated = {};
      snapshot.forEach((docSnap) => {
        updated[docSnap.id] = { id: docSnap.id, ...docSnap.data() };
      });
      onMembers(Object.keys(updated).length > 0 ? updated : { ...INITIAL_MEMBERS_DATA });
    },
    (error) => {
      console.error('Firestore members listener error:', error);
    }
  );

  const unsubTeamConfig = onSnapshot(
    teamConfigDocRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        onTeamConfig?.({
          memberOrder: Array.isArray(data.memberOrder) && data.memberOrder.length > 0
            ? data.memberOrder
            : [...TEAM_MEMBERS],
          biodataFields: Array.isArray(data.biodataFields) && data.biodataFields.length > 0
            ? data.biodataFields
            : [...INITIAL_BIODATA_FIELDS]
        });
      }
    },
    (error) => console.error('Firestore team_config listener error:', error)
  );

  const unsubFonnteConfig = onSnapshot(
    fonnteConfigDocRef,
    (docSnap) => {
      if (docSnap.exists()) {
        onFonnteConfig?.({ ...DEFAULT_FONNTE_CONFIG, ...docSnap.data() });
      }
    },
    (error) => console.error('Firestore fonnte_config listener error:', error)
  );

  return () => {
    unsubComp();
    unsubMembers();
    unsubTeamConfig();
    unsubFonnteConfig();
  };
}

export async function saveCompetition(compId, data) {
  if (!isCloudMode) {
    const list = readLocalCompetitions();
    const idx = list.findIndex((c) => c.id === compId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...data, id: compId };
    } else {
      list.push({ ...data, id: compId });
    }
    localStorage.setItem(LS_COMP_KEY, JSON.stringify(list));
    emitLocalSync();
    return;
  }
  await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'competitions', compId), data);
}

export async function updateCompetition(compId, patch) {
  if (!isCloudMode) {
    const list = readLocalCompetitions();
    const idx = list.findIndex((c) => c.id === compId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...patch };
      localStorage.setItem(LS_COMP_KEY, JSON.stringify(list));
      emitLocalSync();
    }
    return;
  }
  await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'competitions', compId), patch);
}

export async function deleteCompetitionById(compId) {
  if (!isCloudMode) {
    const list = readLocalCompetitions().filter((c) => c.id !== compId);
    localStorage.setItem(LS_COMP_KEY, JSON.stringify(list));
    emitLocalSync();
    return;
  }
  await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'competitions', compId));
}

export async function saveMemberProfile(memberKey, data, merge = true) {
  if (!isCloudMode) {
    const all = readLocalMembers();
    all[memberKey] = merge ? { ...(all[memberKey] || {}), ...data } : data;
    localStorage.setItem(LS_MEMBERS_KEY, JSON.stringify(all));
    emitLocalSync();
    return;
  }
  const memberRef = doc(db, 'artifacts', appId, 'public', 'data', 'members', memberKey);
  await setDoc(memberRef, data, { merge });
}

export async function removeMemberProfile(memberKey) {
  if (!isCloudMode) {
    const all = readLocalMembers();
    delete all[memberKey];
    localStorage.setItem(LS_MEMBERS_KEY, JSON.stringify(all));
    emitLocalSync();
    return;
  }
  await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'members', memberKey));
}

export async function saveTeamConfig(config) {
  if (!isCloudMode) {
    const current = readLocalTeamConfig();
    const next = { ...current, ...config };
    localStorage.setItem(LS_TEAM_CONFIG_KEY, JSON.stringify(next));
    emitLocalSync();
    return;
  }
  const teamConfigDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'meta', 'team_config');
  await setDoc(teamConfigDocRef, config, { merge: true });
}

export async function saveFonnteConfig(config) {
  if (!isCloudMode) {
    const current = readLocalFonnteConfig();
    const next = { ...current, ...config };
    localStorage.setItem(LS_FONNTE_KEY, JSON.stringify(next));
    emitLocalSync();
    return;
  }
  const fonnteConfigDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'meta', 'fonnte_config');
  await setDoc(fonnteConfigDocRef, config, { merge: true });
}
