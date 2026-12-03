import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Clock,
  Cpu,
  Film,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CHANNEL_HISTORY_ID,
  CHANNEL_TECH_ID,
  EVERGREEN_BROLL_IDEAS,
} from '../defaults';
import {
  deleteCreditLog,
  getLocalDateKey,
  recordFlowAction,
  recordNotebookOverview,
  updateCreditSettings,
} from '../lib/firestoreService';

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return '00:00:00';
  const totalSec = Math.floor(msRemaining / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function CreditTrackerTab() {
  const { user, creditState, creditLogs } = useWorkspace();

  const [omniSeconds, setOmniSeconds] = useState<number>(6);
  const [extendSeconds, setExtendSeconds] = useState<number>(4);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!creditState || !user) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#121826] p-8 text-sm text-slate-400">
        Loading credit tracker...
      </div>
    );
  }

  const dailyExpired =
    creditState.dailyResetTimestampMs > 0 && nowMs >= creditState.dailyResetTimestampMs;
  const dailyUsed = dailyExpired ? 0 : creditState.dailyCreditsUsed;
  const dailyRemaining = Math.max(0, creditState.dailyPoolLimit - dailyUsed);

  const monthlyRemaining = Math.max(
    0,
    creditState.monthlyBonusLimit - creditState.monthlyBonusUsed
  );

  const todayKey = getLocalDateKey(new Date(nowMs));
  const notebookToday =
    creditState.notebookDateKey === todayKey ? creditState.notebookOverviewsToday : 0;

  const resetCountdown =
    !dailyExpired && creditState.dailyResetTimestampMs > 0
      ? formatCountdown(creditState.dailyResetTimestampMs - nowMs)
      : null;

  const evergreenClipsCount = Math.floor(dailyRemaining / 10);

  const runFlowAction = async (
    actionType: 'veo_lite' | 'omni_720p' | 'omni_extend' | 'upscale_1080p',
    label: string,
    cost: number,
    seconds: number,
    notes: string
  ) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await recordFlowAction(user.uid, creditState, {
        actionType,
        label,
        cost,
        seconds,
        notes,
      });
      setFeedback(
        cost > 0 ? `Deducted ${cost} credits for ${label}.` : `Logged ${label} (0 credits).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleBankEvergreen = async (channelId: string, channelLabel: string) => {
    const pool = EVERGREEN_BROLL_IDEAS[channelId] ?? [];
    const prompt = pool[Math.floor(Math.random() * pool.length)] || '';
    if (prompt) {
      try {
        await navigator.clipboard.writeText(prompt);
      } catch {
        // Optional clipboard
      }
    }
    await runFlowAction(
      'veo_lite',
      `Evergreen Loop · ${channelLabel}`,
      10,
      6,
      'Banked unused daily credits before 24h reset (prompt copied)'
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            AI Plus Credit Tracker
          </h1>
          <p className="text-sm text-slate-400">
            Monitor your 50/day Flow pool (24h reset from first generation), 200/month bonus pool, and Notebook Studio overview cap.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>Billing Cycle Day:</span>
          <select
            value={creditState.billingCycleDay}
            onChange={(e) =>
              updateCreditSettings(
                user.uid,
                { billingCycleDay: Number(e.target.value) },
                creditState
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-[#121826] border border-white/10 text-white font-mono text-xs"
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Evergreen B-Roll Saver Alert */}
      {dailyRemaining >= 10 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.07] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookmarkCheck className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-200">
                Evergreen B-Roll Saver: {dailyRemaining} Daily Flow Credits Available
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Unused daily credits do not roll over.{' '}
                {resetCountdown
                  ? `Your current window resets in ${resetCountdown}. `
                  : 'Your 24h timer has not started yet. '}
                You can bank{' '}
                <span className="font-mono font-semibold text-amber-300">
                  {evergreenClipsCount}
                </span>{' '}
                extra 10-credit Veo 3.1 Lite loop clip{evergreenClipsCount === 1 ? '' : 's'} right now.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleBankEvergreen(CHANNEL_HISTORY_ID, 'History Mysteries')
              }
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap cursor-pointer"
            >
              Bank History Loop (-10 cr)
            </button>
            <button
              type="button"
              onClick={() => handleBankEvergreen(CHANNEL_TECH_ID, 'Tech & AI')}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs whitespace-nowrap cursor-pointer"
            >
              Bank Tech Loop (-10 cr)
            </button>
          </div>
        </div>
      )}

      {/* Pool Cards */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Daily Flow Pool */}
        <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Daily Flow Pool (No Rollover)
            </span>
            <button
              type="button"
              onClick={() =>
                updateCreditSettings(user.uid, { resetDailyNow: true }, creditState)
              }
              title="Reset Daily Pool"
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-semibold font-mono text-white">
              {dailyRemaining}
              <span className="text-base text-slate-500 font-normal"> / 50</span>
            </p>
            <span className="text-xs font-mono text-amber-300">
              {dailyUsed} used
            </span>
          </div>

          <div className="h-2 rounded-full bg-[#0B0F17] overflow-hidden border border-white/5">
            <div
              className="h-full bg-amber-400 transition-all duration-200"
              style={{ width: `${(dailyRemaining / 50) * 100}%` }}
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {resetCountdown ? (
              <span className="font-mono">Resets in {resetCountdown}</span>
            ) : (
              <span>24h timer starts on first generation</span>
            )}
          </div>
        </section>

        {/* Monthly Flow Bonus Pool */}
        <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Monthly Flow Bonus Pool
            </span>
            <button
              type="button"
              onClick={() =>
                updateCreditSettings(user.uid, { resetMonthlyNow: true }, creditState)
              }
              title="Reset Monthly Pool"
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-semibold font-mono text-white">
              {monthlyRemaining}
              <span className="text-base text-slate-500 font-normal"> / 200</span>
            </p>
            <span className="text-xs font-mono text-cyan-300">
              {creditState.monthlyBonusUsed} used
            </span>
          </div>

          <div className="h-2 rounded-full bg-[#0B0F17] overflow-hidden border border-white/5">
            <div
              className="h-full bg-cyan-400 transition-all duration-200"
              style={{ width: `${(monthlyRemaining / 200) * 100}%` }}
            />
          </div>

          <p className="text-xs text-slate-400 pt-1">
            Automatically tapped after daily 50 credits run out · Resets Day{' '}
            <span className="font-mono text-slate-200">{creditState.billingCycleDay}</span>
          </p>
        </section>

        {/* Gemini Notebook Studio Counter */}
        <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Gemini Notebook Studio Overviews
            </span>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500 mr-1">Cap:</span>
              {[10, 15].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() =>
                    updateCreditSettings(
                      user.uid,
                      { notebookDailyLimit: cap },
                      creditState
                    )
                  }
                  className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                    creditState.notebookDailyLimit === cap
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-semibold font-mono text-white">
              {notebookToday}
              <span className="text-base text-slate-500 font-normal">
                {' '}
                / {creditState.notebookDailyLimit}
              </span>
            </p>
            <span className="text-xs text-emerald-300">
              {Math.max(0, creditState.notebookDailyLimit - notebookToday)} left today
            </span>
          </div>

          <div className="h-2 rounded-full bg-[#0B0F17] overflow-hidden border border-white/5">
            <div
              className="h-full bg-emerald-400 transition-all duration-200"
              style={{
                width: `${Math.min(
                  100,
                  (notebookToday / creditState.notebookDailyLimit) * 100
                )}%`,
              }}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => recordNotebookOverview(user.uid, creditState, 1)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-xs font-medium text-emerald-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Video Overview</span>
            </button>
            <button
              type="button"
              onClick={() => recordNotebookOverview(user.uid, creditState, -1)}
              disabled={notebookToday === 0}
              className="px-3 py-2 rounded-lg border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
              title="Decrement overview count"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Quick-Deduct Buttons */}
      <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="text-base font-semibold text-white">
            Google Flow Quick-Deduct Actions
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Total Available: {dailyRemaining + monthlyRemaining} cr
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Veo 3.1 Lite */}
          <div className="rounded-lg border border-white/10 bg-[#0B0F17] p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Film className="w-4 h-4 text-amber-400" />
                <span className="font-mono text-xs text-amber-300">-10 cr</span>
              </div>
              <p className="text-sm font-semibold text-white pt-1">
                Veo 3.1 Lite (4–8s)
              </p>
              <p className="text-xs text-slate-400">
                Fast 9:16 vertical hook or B-roll clip
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                runFlowAction('veo_lite', 'Veo 3.1 Lite 4–8s', 10, 6, 'Standard clip')
              }
              className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Deduct -10 Credits
            </button>
          </div>

          {/* Omni Flash 1.2 720p */}
          <div className="rounded-lg border border-white/10 bg-[#0B0F17] p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span className="font-mono text-xs text-cyan-300">
                  -{omniSeconds * 3} cr
                </span>
              </div>
              <p className="text-sm font-semibold text-white">
                Omni Flash 1.2 720p
              </p>
              <div className="flex items-center gap-1.5">
                {[4, 5, 6, 8].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOmniSeconds(s)}
                    className={`px-2 py-1 rounded text-xs font-mono border cursor-pointer ${
                      omniSeconds === s
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
                <span className="text-xs text-slate-500 ml-1">(-3/s)</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                runFlowAction(
                  'omni_720p',
                  `Omni Flash 1.2 720p (${omniSeconds}s)`,
                  omniSeconds * 3,
                  omniSeconds,
                  `${omniSeconds}s @ 3 cr/sec`
                )
              }
              className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Deduct -{omniSeconds * 3} Credits
            </button>
          </div>

          {/* Omni Flash 1.2 Video Extension */}
          <div className="rounded-lg border border-white/10 bg-[#0B0F17] p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Sparkles className="w-4 h-4 text-violet-400" />
                <span className="font-mono text-xs text-violet-300">
                  -{extendSeconds * 3} cr
                </span>
              </div>
              <p className="text-sm font-semibold text-white">
                Omni Flash 1.2 Extension
              </p>
              <div className="flex items-center gap-1.5">
                {[4, 6, 7].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setExtendSeconds(s)}
                    className={`px-2 py-1 rounded text-xs font-mono border cursor-pointer ${
                      extendSeconds === s
                        ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
                <span className="text-xs text-slate-500 ml-1">(-3/s)</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                runFlowAction(
                  'omni_extend',
                  `Omni Flash 1.2 Extension (${extendSeconds}s)`,
                  extendSeconds * 3,
                  extendSeconds,
                  `${extendSeconds}s extension @ 3 cr/sec`
                )
              }
              className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              Deduct -{extendSeconds * 3} Credits
            </button>
          </div>

          {/* 1080p Upscale */}
          <div className="rounded-lg border border-white/10 bg-[#0B0F17] p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="font-mono text-xs text-emerald-300">0 cr</span>
              </div>
              <p className="text-sm font-semibold text-white pt-1">
                1080p Upscale (1–10s)
              </p>
              <p className="text-xs text-slate-400">
                Free crisp HD upscale on Google AI Plus
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                runFlowAction(
                  'upscale_1080p',
                  '1080p Upscale (1–10s)',
                  0,
                  8,
                  'Free AI Plus upscale'
                )
              }
              className="w-full py-2 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Log Free Upscale (0 cr)
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {feedback}
          </div>
        )}
      </section>

      {/* Credit & Activity Log Table */}
      <section className="rounded-xl border border-white/10 bg-[#121826] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Credit &amp; Activity Log</h2>
          <span className="text-xs font-mono text-slate-400">
            {creditLogs.length} entries
          </span>
        </div>

        {creditLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No credit transactions logged yet. Use the Quick-Deduct controls above to start tracking.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="py-3 px-6 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Pool</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                  <th className="py-3 px-4 font-medium text-right">Credits</th>
                  <th className="py-3 px-6 font-medium text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {creditLogs.slice(0, 30).map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-6 text-white font-medium">
                      {log.label}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400 capitalize">
                      {log.poolUsed}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400 max-w-xs truncate">
                      {log.notes || '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-medium ${
                        log.creditsDelta < 0 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {log.creditsDelta < 0 ? log.creditsDelta : '0'}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => deleteCreditLog(user.uid, log.id)}
                        title="Delete log entry"
                        className="p-1.5 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
