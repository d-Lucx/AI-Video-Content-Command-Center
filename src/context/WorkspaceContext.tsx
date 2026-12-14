import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  ensureUserWorkspaceSeeded,
  syncExpiredCreditPools,
} from '../lib/firestoreService';
import {
  Channel,
  CreditLog,
  CreditState,
  PastUpload,
  PlannerDay,
  VideoPackage,
} from '../types';

interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  dataReady: boolean;
  authError: string | null;
  channels: Channel[];
  packages: VideoPackage[];
  pastUploads: PastUpload[];
  creditState: CreditState | null;
  creditLogs: CreditLog[];
  plannerDays: PlannerDay[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function toMillis(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [channels, setChannels] = useState<Channel[]>([]);
  const [packages, setPackages] = useState<VideoPackage[]>([]);
  const [pastUploads, setPastUploads] = useState<PastUpload[]>([]);
  const [creditState, setCreditState] = useState<CreditState | null>(null);
  const [creditLogs, setCreditLogs] = useState<CreditLog[]>([]);
  const [plannerDays, setPlannerDays] = useState<PlannerDay[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setChannels([]);
        setPackages([]);
        setPastUploads([]);
        setCreditState(null);
        setCreditLogs([]);
        setPlannerDays([]);
        setDataReady(true);
        setAuthReady(true);
        return;
      }

      setDataReady(false);
      try {
        await ensureUserWorkspaceSeeded(
          nextUser.uid,
          nextUser.displayName || nextUser.email || 'Creator'
        );
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize workspace.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    let loadedChannels = false;
    let loadedPackages = false;
    let loadedUploads = false;
    let loadedCredits = false;
    let loadedLogs = false;
    let loadedPlanner = false;

    const markReady = () => {
      if (
        loadedChannels &&
        loadedPackages &&
        loadedUploads &&
        loadedCredits &&
        loadedLogs &&
        loadedPlanner
      ) {
        setDataReady(true);
      }
    };

    const chPath = `users/${uid}/channels`;
    const unsubChannels = onSnapshot(
      query(collection(db, chPath), where('ownerId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Channel);
        list.sort((a, b) => {
          if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
          return toMillis(a.createdAt) - toMillis(b.createdAt);
        });
        setChannels(list);
        loadedChannels = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, chPath)
    );

    const pkgPath = `users/${uid}/packages`;
    const unsubPackages = onSnapshot(
      query(collection(db, pkgPath), where('ownerId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as VideoPackage);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setPackages(list);
        loadedPackages = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, pkgPath)
    );

    const uploadsPath = `users/${uid}/pastUploads`;
    const unsubUploads = onSnapshot(
      query(collection(db, uploadsPath), where('ownerId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PastUpload);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setPastUploads(list);
        loadedUploads = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, uploadsPath)
    );

    const creditPath = `users/${uid}/creditState/current`;
    const unsubCredits = onSnapshot(
      doc(db, 'users', uid, 'creditState', 'current'),
      (snap) => {
        if (snap.exists()) {
          const state = snap.data() as CreditState;
          setCreditState(state);
          syncExpiredCreditPools(uid, state).catch((e) => console.error(e));
        } else {
          setCreditState(null);
        }
        loadedCredits = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.GET, creditPath)
    );

    const logsPath = `users/${uid}/creditLogs`;
    const unsubLogs = onSnapshot(
      query(collection(db, logsPath), where('ownerId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CreditLog);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setCreditLogs(list);
        loadedLogs = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, logsPath)
    );

    const plannerPath = `users/${uid}/plannerDays`;
    const unsubPlanner = onSnapshot(
      query(collection(db, plannerPath), where('ownerId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PlannerDay);
        list.sort((a, b) => a.dayOrder - b.dayOrder);
        setPlannerDays(list);
        loadedPlanner = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, plannerPath)
    );

    return () => {
      unsubChannels();
      unsubPackages();
      unsubUploads();
      unsubCredits();
      unsubLogs();
      unsubPlanner();
    };
  }, [authReady, user]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign out failed.');
    }
  };

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      user,
      authReady,
      dataReady,
      authError,
      channels,
      packages,
      pastUploads,
      creditState,
      creditLogs,
      plannerDays,
      signInWithGoogle,
      signOutUser,
    }),
    [
      user,
      authReady,
      dataReady,
      authError,
      channels,
      packages,
      pastUploads,
      creditState,
      creditLogs,
      plannerDays,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
