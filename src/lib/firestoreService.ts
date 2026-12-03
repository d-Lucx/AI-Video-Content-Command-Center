import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createDefaultChannels,
  DEFAULT_PLANNER_SCHEDULE,
} from '../defaults';
import {
  AccentTheme,
  Channel,
  CreditActionType,
  CreditLog,
  CreditPoolUsed,
  CreditState,
  DayKey,
  PlannerDay,
  VideoPackage,
} from '../types';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBillingCycleKey(billingCycleDay: number, now = new Date()): string {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const day = now.getDate();
  if (day >= billingCycleDay) {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
  }
  const prev = new Date(year, month - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export async function ensureUserWorkspaceSeeded(
  userId: string,
  displayName: string
): Promise<void> {
  const userDocRef = doc(db, 'users', userId);
  const userPath = `users/${userId}`;

  try {
    const snap = await getDoc(userDocRef);
    if (snap.exists() && snap.data()?.seeded === true) {
      return;
    }

    const batch = writeBatch(db);
    const safeName = (displayName || 'Creator').trim().slice(0, 120) || 'Creator';
    const billingCycleDay = 1;
    const now = new Date();

    batch.set(userDocRef, {
      ownerId: userId,
      displayName: safeName,
      billingCycleDay,
      seeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const defaultChannels = createDefaultChannels(userId);
    for (const ch of defaultChannels) {
      const chRef = doc(db, 'users', userId, 'channels', ch.id);
      batch.set(chRef, {
        ...ch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const creditRef = doc(db, 'users', userId, 'creditState', 'current');
    batch.set(creditRef, {
      ownerId: userId,
      dailyPoolLimit: 50,
      dailyCreditsUsed: 0,
      firstGenTimestampMs: 0,
      dailyResetTimestampMs: 0,
      monthlyBonusLimit: 200,
      monthlyBonusUsed: 0,
      billingCycleDay,
      monthlyCycleKey: getBillingCycleKey(billingCycleDay, now),
      notebookDailyLimit: 15,
      notebookOverviewsToday: 0,
      notebookDateKey: getLocalDateKey(now),
      updatedAt: serverTimestamp(),
    });

    for (const day of DEFAULT_PLANNER_SCHEDULE) {
      const dayRef = doc(db, 'users', userId, 'plannerDays', day.dayKey);
      batch.set(dayRef, {
        dayKey: day.dayKey,
        ownerId: userId,
        dayLabel: day.dayLabel,
        dayOrder: day.dayOrder,
        channelId: day.channelId,
        channelName: day.channelName,
        topicNote: '',
        stepGeneratePackage: false,
        stepNotebookMp4: false,
        stepFlowClips: false,
        stepCapcutAssemble: false,
        stepUploadAiLabel: false,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function createChannel(
  userId: string,
  input: {
    name: string;
    niche: string;
    platforms: string[];
    visualStylePreset: string;
    recurringHost: string;
    storytellingFormula: string;
    useSearchGrounding: boolean;
    accentTheme: AccentTheme;
  }
): Promise<string> {
  const id = makeSafeId('ch');
  const path = `users/${userId}/channels/${id}`;
  try {
    const cleanPlatforms = input.platforms
      .map((p) => p.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 6);

    await setDoc(doc(db, 'users', userId, 'channels', id), {
      id,
      ownerId: userId,
      name: input.name.trim().slice(0, 120),
      niche: input.niche.trim().slice(0, 120),
      platforms: cleanPlatforms.length > 0 ? cleanPlatforms : ['YouTube Shorts'],
      visualStylePreset: input.visualStylePreset.trim().slice(0, 1500),
      recurringHost: input.recurringHost.trim().slice(0, 1500),
      storytellingFormula: input.storytellingFormula.trim().slice(0, 1000),
      useSearchGrounding: Boolean(input.useSearchGrounding),
      accentTheme: input.accentTheme,
      isDefault: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateChannel(
  userId: string,
  channelId: string,
  input: {
    name: string;
    niche: string;
    platforms: string[];
    visualStylePreset: string;
    recurringHost: string;
    storytellingFormula: string;
    useSearchGrounding: boolean;
    accentTheme: AccentTheme;
  }
): Promise<void> {
  const path = `users/${userId}/channels/${channelId}`;
  try {
    const cleanPlatforms = input.platforms
      .map((p) => p.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 6);

    await updateDoc(doc(db, 'users', userId, 'channels', channelId), {
      name: input.name.trim().slice(0, 120),
      niche: input.niche.trim().slice(0, 120),
      platforms: cleanPlatforms.length > 0 ? cleanPlatforms : ['YouTube Shorts'],
      visualStylePreset: input.visualStylePreset.trim().slice(0, 1500),
      recurringHost: input.recurringHost.trim().slice(0, 1500),
      storytellingFormula: input.storytellingFormula.trim().slice(0, 1000),
      useSearchGrounding: Boolean(input.useSearchGrounding),
      accentTheme: input.accentTheme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeChannel(userId: string, channelId: string): Promise<void> {
  const path = `users/${userId}/channels/${channelId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'channels', channelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveVideoPackage(
  userId: string,
  pkg: Omit<VideoPackage, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const id = makeSafeId('pkg');
  const path = `users/${userId}/packages/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'packages', id), {
      id,
      ownerId: userId,
      channelId: pkg.channelId,
      channelName: pkg.channelName.slice(0, 120),
      topic: pkg.topic.slice(0, 300),
      isAutoTopic: Boolean(pkg.isAutoTopic),
      notebookQueries: pkg.notebookQueries.slice(0, 8).map((q) => q.slice(0, 300)),
      producerNotes: pkg.producerNotes.slice(0, 6000),
      flowClip1: {
        sceneTitle: pkg.flowClip1.sceneTitle.slice(0, 150),
        modelTag: pkg.flowClip1.modelTag.slice(0, 80),
        durationLabel: pkg.flowClip1.durationLabel.slice(0, 40),
        prompt: pkg.flowClip1.prompt.slice(0, 3000),
      },
      flowClip2: {
        sceneTitle: pkg.flowClip2.sceneTitle.slice(0, 150),
        modelTag: pkg.flowClip2.modelTag.slice(0, 80),
        durationLabel: pkg.flowClip2.durationLabel.slice(0, 40),
        prompt: pkg.flowClip2.prompt.slice(0, 3000),
      },
      flowClip3: {
        sceneTitle: pkg.flowClip3.sceneTitle.slice(0, 150),
        modelTag: pkg.flowClip3.modelTag.slice(0, 80),
        durationLabel: pkg.flowClip3.durationLabel.slice(0, 40),
        prompt: pkg.flowClip3.prompt.slice(0, 3000),
      },
      uploadTitle: pkg.uploadTitle.slice(0, 200),
      uploadCaption: pkg.uploadCaption.slice(0, 2500),
      hashtags: pkg.hashtags.slice(0, 20).map((h) => h.slice(0, 60)),
      aiDisclosureReminder: pkg.aiDisclosureReminder.slice(0, 600),
      groundingSources: pkg.groundingSources.slice(0, 10).map((s) => s.slice(0, 600)),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVideoPackage(userId: string, packageId: string): Promise<void> {
  const path = `users/${userId}/packages/${packageId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'packages', packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncExpiredCreditPools(
  userId: string,
  state: CreditState
): Promise<void> {
  const nowMs = Date.now();
  const todayKey = getLocalDateKey(new Date(nowMs));
  const currentCycleKey = getBillingCycleKey(state.billingCycleDay, new Date(nowMs));

  const dailyExpired =
    state.dailyResetTimestampMs > 0 && nowMs >= state.dailyResetTimestampMs;
  const notebookExpired = state.notebookDateKey !== todayKey;
  const monthlyExpired = state.monthlyCycleKey !== currentCycleKey;

  if (!dailyExpired && !notebookExpired && !monthlyExpired) {
    return;
  }

  const path = `users/${userId}/creditState/current`;
  try {
    await updateDoc(doc(db, 'users', userId, 'creditState', 'current'), {
      dailyCreditsUsed: dailyExpired ? 0 : state.dailyCreditsUsed,
      firstGenTimestampMs: dailyExpired ? 0 : state.firstGenTimestampMs,
      dailyResetTimestampMs: dailyExpired ? 0 : state.dailyResetTimestampMs,
      monthlyBonusUsed: monthlyExpired ? 0 : state.monthlyBonusUsed,
      monthlyCycleKey: currentCycleKey,
      notebookOverviewsToday: notebookExpired ? 0 : state.notebookOverviewsToday,
      notebookDateKey: todayKey,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordFlowAction(
  userId: string,
  current: CreditState,
  params: {
    actionType: CreditActionType;
    label: string;
    cost: number;
    seconds: number;
    notes?: string;
  }
): Promise<void> {
  const nowMs = Date.now();
  const dailyExpired =
    current.dailyResetTimestampMs > 0 && nowMs >= current.dailyResetTimestampMs;
  const baseDailyUsed = dailyExpired ? 0 : current.dailyCreditsUsed;
  const baseFirstGenMs = dailyExpired ? 0 : current.firstGenTimestampMs;
  const baseDailyResetMs = dailyExpired ? 0 : current.dailyResetTimestampMs;

  const dailyRemaining = Math.max(0, current.dailyPoolLimit - baseDailyUsed);
  const monthlyRemaining = Math.max(0, current.monthlyBonusLimit - current.monthlyBonusUsed);

  if (params.cost > dailyRemaining + monthlyRemaining) {
    throw new Error(
      `Insufficient credits: need ${params.cost}, have ${dailyRemaining} daily + ${monthlyRemaining} monthly bonus.`
    );
  }

  let nextDailyUsed = baseDailyUsed;
  let nextMonthlyUsed = current.monthlyBonusUsed;
  let poolUsed: CreditPoolUsed = 'free';

  if (params.cost > 0) {
    if (params.cost <= dailyRemaining) {
      nextDailyUsed += params.cost;
      poolUsed = 'daily';
    } else if (dailyRemaining > 0) {
      const spillover = params.cost - dailyRemaining;
      nextDailyUsed += dailyRemaining;
      nextMonthlyUsed += spillover;
      poolUsed = 'split';
    } else {
      nextMonthlyUsed += params.cost;
      poolUsed = 'monthly';
    }
  }

  // Start the 24-hour clock on the first credit-consuming generation of the daily window
  const shouldStartClock = params.cost > 0 && baseFirstGenMs === 0;
  const firstGenTimestampMs = shouldStartClock ? nowMs : baseFirstGenMs;
  const dailyResetTimestampMs = shouldStartClock
    ? nowMs + 24 * 60 * 60 * 1000
    : baseDailyResetMs;

  const batch = writeBatch(db);
  const stateRef = doc(db, 'users', userId, 'creditState', 'current');
  const logId = makeSafeId('log');
  const logRef = doc(db, 'users', userId, 'creditLogs', logId);

  try {
    batch.update(stateRef, {
      dailyCreditsUsed: nextDailyUsed,
      firstGenTimestampMs,
      dailyResetTimestampMs,
      monthlyBonusUsed: nextMonthlyUsed,
      updatedAt: serverTimestamp(),
    });

    batch.set(logRef, {
      id: logId,
      ownerId: userId,
      actionType: params.actionType,
      label: params.label.slice(0, 140),
      creditsDelta: -Math.abs(params.cost),
      poolUsed,
      seconds: Math.max(0, Math.min(120, Math.round(params.seconds))),
      notes: (params.notes || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/creditState/current`);
  }
}

export async function recordNotebookOverview(
  userId: string,
  current: CreditState,
  delta: 1 | -1
): Promise<void> {
  const todayKey = getLocalDateKey();
  const baseCount = current.notebookDateKey === todayKey ? current.notebookOverviewsToday : 0;
  const nextCount = Math.max(0, Math.min(30, baseCount + delta));

  const batch = writeBatch(db);
  const stateRef = doc(db, 'users', userId, 'creditState', 'current');

  try {
    batch.update(stateRef, {
      notebookOverviewsToday: nextCount,
      notebookDateKey: todayKey,
      updatedAt: serverTimestamp(),
    });

    if (delta > 0) {
      const logId = makeSafeId('log');
      const logRef = doc(db, 'users', userId, 'creditLogs', logId);
      batch.set(logRef, {
        id: logId,
        ownerId: userId,
        actionType: 'notebook_overview',
        label: 'Gemini Notebook Video Overview',
        creditsDelta: 0,
        poolUsed: 'notebook',
        seconds: 60,
        notes: `Daily overview #${nextCount} of ${current.notebookDailyLimit}`,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/creditState/current`);
  }
}

export async function updateCreditSettings(
  userId: string,
  updates: Partial<{
    billingCycleDay: number;
    notebookDailyLimit: number;
    resetDailyNow: boolean;
    resetMonthlyNow: boolean;
  }>,
  current: CreditState
): Promise<void> {
  const path = `users/${userId}/creditState/current`;
  const billingCycleDay = updates.billingCycleDay ?? current.billingCycleDay;
  const notebookDailyLimit = updates.notebookDailyLimit ?? current.notebookDailyLimit;

  const batch = writeBatch(db);
  const stateRef = doc(db, 'users', userId, 'creditState', 'current');

  try {
    batch.update(stateRef, {
      billingCycleDay,
      monthlyCycleKey: getBillingCycleKey(billingCycleDay),
      notebookDailyLimit,
      dailyCreditsUsed: updates.resetDailyNow ? 0 : current.dailyCreditsUsed,
      firstGenTimestampMs: updates.resetDailyNow ? 0 : current.firstGenTimestampMs,
      dailyResetTimestampMs: updates.resetDailyNow ? 0 : current.dailyResetTimestampMs,
      monthlyBonusUsed: updates.resetMonthlyNow ? 0 : current.monthlyBonusUsed,
      updatedAt: serverTimestamp(),
    });

    if (updates.resetDailyNow || updates.resetMonthlyNow) {
      const logId = makeSafeId('log');
      batch.set(doc(db, 'users', userId, 'creditLogs', logId), {
        id: logId,
        ownerId: userId,
        actionType: updates.resetMonthlyNow ? 'monthly_reset' : 'daily_reset',
        label: updates.resetMonthlyNow
          ? 'Monthly Bonus Pool Reset (200 cr)'
          : 'Daily Flow Pool Reset (50 cr)',
        creditsDelta: 0,
        poolUsed: updates.resetMonthlyNow ? 'monthly' : 'daily',
        seconds: 0,
        notes: 'Manual pool reset triggered',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCreditLog(userId: string, logId: string): Promise<void> {
  const path = `users/${userId}/creditLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'creditLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updatePlannerDay(
  userId: string,
  dayKey: DayKey,
  changes: Partial<
    Pick<
      PlannerDay,
      | 'channelId'
      | 'channelName'
      | 'topicNote'
      | 'stepGeneratePackage'
      | 'stepNotebookMp4'
      | 'stepFlowClips'
      | 'stepCapcutAssemble'
      | 'stepUploadAiLabel'
    >
  >
): Promise<void> {
  const path = `users/${userId}/plannerDays/${dayKey}`;
  try {
    const cleanChanges: Record<string, unknown> = {
      ...changes,
      updatedAt: serverTimestamp(),
    };
    if (typeof cleanChanges.topicNote === 'string') {
      cleanChanges.topicNote = cleanChanges.topicNote.slice(0, 240);
    }
    if (typeof cleanChanges.channelName === 'string') {
      cleanChanges.channelName = cleanChanges.channelName.slice(0, 120);
    }
    await updateDoc(doc(db, 'users', userId, 'plannerDays', dayKey), cleanChanges);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetWeeklyPlannerChecks(userId: string): Promise<void> {
  const batch = writeBatch(db);
  try {
    for (const day of DEFAULT_PLANNER_SCHEDULE) {
      const ref = doc(db, 'users', userId, 'plannerDays', day.dayKey);
      batch.update(ref, {
        stepGeneratePackage: false,
        stepNotebookMp4: false,
        stepFlowClips: false,
        stepCapcutAssemble: false,
        stepUploadAiLabel: false,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/plannerDays`);
  }
}
