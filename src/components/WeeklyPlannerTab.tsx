import { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  RotateCcw,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PLANNER_STEPS } from '../defaults';
import {
  recordTopicHistory,
  resetWeeklyPlannerChecks,
  updatePlannerDay,
} from '../lib/firestoreService';
import { normalizeTopicSlug } from '../lib/topicSimilarity';
import { DayKey, PlannerDay } from '../types';

interface WeeklyPlannerTabProps {
  onOpenInGenerator: (channelId: string, topicNote: string) => void;
}

export function WeeklyPlannerTab({ onOpenInGenerator }: WeeklyPlannerTabProps) {
  const { user, plannerDays, channels, pastUploads } = useWorkspace();
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const [resetting, setResetting] = useState(false);

  const totalSteps = plannerDays.length * PLANNER_STEPS.length;
  const completedSteps = plannerDays.reduce((sum, day) => {
    return (
      sum +
      (day.stepGeneratePackage ? 1 : 0) +
      (day.stepNotebookMp4 ? 1 : 0) +
      (day.stepFlowClips ? 1 : 0) +
      (day.stepCapcutAssemble ? 1 : 0) +
      (day.stepUploadAiLabel ? 1 : 0)
    );
  }, 0);

  const handleToggleStep = async (
    day: PlannerDay,
    stepKey: (typeof PLANNER_STEPS)[number]['key']
  ) => {
    if (!user) return;
    const nextVal = !day[stepKey];
    await updatePlannerDay(user.uid, day.dayKey, {
      [stepKey]: nextVal,
    });
    const note = (topicDrafts[day.dayKey] ?? day.topicNote).trim();
    if (stepKey === 'stepUploadAiLabel' && note.length >= 2) {
      await recordTopicHistory(user.uid, {
        channelId: day.channelId,
        topicTitle: note,
        status: nextVal ? 'uploaded' : 'generated',
        existingUploads: pastUploads,
      });
    }
  };

  const handleMarkDayUploaded = async (day: PlannerDay, topicValue: string) => {
    if (!user || topicValue.trim().length < 2) return;
    const slug = normalizeTopicSlug(topicValue);
    const existing = pastUploads.find(
      (u) => u.channelId === day.channelId && u.normalizedTopicSlug === slug
    );
    const nextStatus = existing?.status === 'uploaded' ? 'generated' : 'uploaded';
    await recordTopicHistory(user.uid, {
      channelId: day.channelId,
      topicTitle: topicValue,
      status: nextStatus,
      existingUploads: pastUploads,
    });
    if (nextStatus === 'uploaded' && !day.stepUploadAiLabel) {
      await updatePlannerDay(user.uid, day.dayKey, { stepUploadAiLabel: true });
    }
  };

  const handleChannelChange = async (dayKey: DayKey, nextChannelId: string) => {
    if (!user) return;
    const ch = channels.find((c) => c.id === nextChannelId);
    if (!ch) return;
    await updatePlannerDay(user.uid, dayKey, {
      channelId: ch.id,
      channelName: ch.name,
    });
  };

  const handleSaveTopicNote = async (day: PlannerDay) => {
    if (!user) return;
    const draft = topicDrafts[day.dayKey];
    if (draft === undefined || draft === day.topicNote) return;
    await updatePlannerDay(user.uid, day.dayKey, {
      topicNote: draft.trim().slice(0, 240),
    });
  };

  const handleResetWeek = async () => {
    if (!user || resetting) return;
    setResetting(true);
    try {
      await resetWeeklyPlannerChecks(user.uid);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Weekly Production Planner
          </h1>
          <p className="text-sm text-slate-400">
            Alternating 7-day cadence: History Mysteries on Mon/Wed/Fri/Sun and Tech &amp; AI on Tue/Thu/Sat.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-slate-300">
            Progress: {completedSteps}/{totalSteps || 35} steps
          </span>
          <button
            type="button"
            onClick={handleResetWeek}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetting ? 'Resetting...' : 'Reset Week Checkboxes'}</span>
          </button>
        </div>
      </div>

      {/* 7-Day Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {plannerDays.map((day) => {
          const dayCompletedCount =
            (day.stepGeneratePackage ? 1 : 0) +
            (day.stepNotebookMp4 ? 1 : 0) +
            (day.stepFlowClips ? 1 : 0) +
            (day.stepCapcutAssemble ? 1 : 0) +
            (day.stepUploadAiLabel ? 1 : 0);
          const allDone = dayCompletedCount === PLANNER_STEPS.length;
          const isTechDay =
            day.channelName.toLowerCase().includes('tech') ||
            day.channelId.includes('tech');
          const topicValue =
            topicDrafts[day.dayKey] !== undefined
              ? topicDrafts[day.dayKey]
              : day.topicNote;
          const topicSlug = topicValue.trim().length >= 2 ? normalizeTopicSlug(topicValue) : '';
          const uploadRecord = topicSlug
            ? pastUploads.find(
                (u) => u.channelId === day.channelId && u.normalizedTopicSlug === topicSlug
              )
            : undefined;
          const isTopicUploaded = uploadRecord?.status === 'uploaded';

          return (
            <section
              key={day.dayKey}
              className={`rounded-xl border p-5 flex flex-col justify-between space-y-4 transition-colors ${
                allDone
                  ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                  : 'border-white/10 bg-[#121826]'
              }`}
            >
              <div className="space-y-3.5">
                {/* Day Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarDays
                      className={`w-4 h-4 shrink-0 ${
                        isTechDay ? 'text-cyan-400' : 'text-amber-400'
                      }`}
                    />
                    <h2 className="text-base font-semibold text-white">
                      {day.dayLabel}
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {dayCompletedCount}/5
                  </span>
                </div>

                {/* Assigned Channel Selector */}
                <div>
                  <select
                    value={day.channelId}
                    onChange={(e) => handleChannelChange(day.dayKey, e.target.value)}
                    aria-label={`${day.dayLabel} channel`}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-400/60"
                  >
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Episode Topic Note */}
                <div>
                  <input
                    type="text"
                    value={topicValue}
                    onChange={(e) =>
                      setTopicDrafts((prev) => ({
                        ...prev,
                        [day.dayKey]: e.target.value,
                      }))
                    }
                    onBlur={() => handleSaveTopicNote(day)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    maxLength={240}
                    placeholder="Optional episode topic note..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>

                {/* 5 Workflow Checkboxes */}
                <div className="space-y-1.5 pt-1">
                  {PLANNER_STEPS.map((step) => {
                    const checked = day[step.key];
                    return (
                      <button
                        key={step.key}
                        type="button"
                        onClick={() => handleToggleStep(day, step.key)}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/10 text-emerald-200'
                            : 'hover:bg-white/[0.04] text-slate-300'
                        }`}
                      >
                        {checked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                        )}
                        <span className={checked ? 'line-through opacity-80' : ''}>
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                {topicValue.trim().length >= 2 ? (
                  <button
                    type="button"
                    onClick={() => handleMarkDayUploaded(day, topicValue)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium cursor-pointer transition-colors ${
                      isTopicUploaded
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-white/[0.04] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{isTopicUploaded ? 'Uploaded' : 'Mark as Uploaded'}</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">Add topic to track</span>
                )}

                <button
                  type="button"
                  onClick={() => onOpenInGenerator(day.channelId, topicValue)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <span>Open in Generator</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
