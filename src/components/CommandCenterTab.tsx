import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  Clapperboard,
  ExternalLink,
  FileText,
  Globe,
  History,
  Lightbulb,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { EVERGREEN_BROLL_IDEAS } from '../defaults';
import {
  deleteVideoPackage,
  recordFlowAction,
  recordTopicHistory,
  saveVideoPackage,
} from '../lib/firestoreService';
import {
  extractKeywords,
  isNearDuplicateTopic,
  normalizeTopicSlug,
  type ExistingTopicComparable,
} from '../lib/topicSimilarity';
import { Channel, TopicSuggestion, VideoPackage } from '../types';
import { CopyButton } from './CopyButton';
import { ImportPastTitlesModal } from './ImportPastTitlesModal';

interface CommandCenterTabProps {
  initialChannelId?: string | null;
  initialTopic?: string;
  onClearPreload?: () => void;
}

function parseGroundingSource(raw: string): { title: string; url: string } {
  const parts = raw.split(' | ');
  if (parts.length >= 2) {
    const url = parts[parts.length - 1].trim();
    const title = parts.slice(0, -1).join(' | ').trim();
    return { title: title || url, url };
  }
  return { title: raw, url: raw.startsWith('http') ? raw : '' };
}

export function CommandCenterTab({
  initialChannelId,
  initialTopic,
  onClearPreload,
}: CommandCenterTabProps) {
  const { user, channels, packages, pastUploads, creditState } = useWorkspace();

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [customTopic, setCustomTopic] = useState<string>('');
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>([]);
  const [suggestionSources, setSuggestionSources] = useState<string[]>([]);
  const [suggestionFallbackNotice, setSuggestionFallbackNotice] = useState<string>('');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (initialChannelId && channels.some((c) => c.id === initialChannelId)) {
      setSelectedChannelId(initialChannelId);
    } else if (!selectedChannelId && channels.length > 0) {
      setSelectedChannelId(channels[0].id);
    }
  }, [channels, initialChannelId, selectedChannelId]);

  useEffect(() => {
    if (initialTopic) {
      setCustomTopic(initialTopic);
      onClearPreload?.();
    }
  }, [initialTopic, onClearPreload]);

  useEffect(() => {
    if (!activePackageId && packages.length > 0) {
      setActivePackageId(packages[0].id);
    }
  }, [packages, activePackageId]);

  const selectedChannel: Channel | undefined =
    channels.find((c) => c.id === selectedChannelId) ?? channels[0];

  const activePackage: VideoPackage | undefined =
    packages.find((p) => p.id === activePackageId) ?? packages[0];

  const nowMs = Date.now();
  const dailyExpired =
    creditState &&
    creditState.dailyResetTimestampMs > 0 &&
    nowMs >= creditState.dailyResetTimestampMs;
  const dailyUsed = creditState ? (dailyExpired ? 0 : creditState.dailyCreditsUsed) : 0;
  const dailyRemaining = creditState ? Math.max(0, creditState.dailyPoolLimit - dailyUsed) : 50;
  const evergreenClipsAvailable = Math.floor(dailyRemaining / 10);

  const buildExclusionListForChannel = (channelId: string): ExistingTopicComparable[] => {
    const map = new Map<string, ExistingTopicComparable>();
    for (const u of pastUploads) {
      if (u.channelId !== channelId) continue;
      map.set(u.normalizedTopicSlug, {
        topicTitle: u.topicTitle,
        normalizedTopicSlug: u.normalizedTopicSlug,
        keywords: u.keywords,
      });
    }
    for (const p of packages) {
      if (p.channelId !== channelId) continue;
      const slug = normalizeTopicSlug(p.topic);
      if (!map.has(slug)) {
        map.set(slug, {
          topicTitle: p.topic,
          normalizedTopicSlug: slug,
          keywords: extractKeywords(p.topic),
        });
      }
    }
    return Array.from(map.values());
  };

  const getPackageUploadRecord = (pkg: VideoPackage) => {
    const pkgSlug = normalizeTopicSlug(pkg.topic);
    return pastUploads.find(
      (u) =>
        u.channelId === pkg.channelId &&
        (u.packageId === pkg.id || u.normalizedTopicSlug === pkgSlug)
    );
  };

  const channelPastCount = selectedChannel
    ? buildExclusionListForChannel(selectedChannel.id).length
    : 0;

  const handleGenerate = async (overrideTopic?: string) => {
    if (!user || !selectedChannel || generating) return;
    const topicToUse = (overrideTopic ?? customTopic).trim();
    setGenerating(true);
    setErrorMsg(null);
    setActionFeedback(null);

    try {
      const response = await fetch('/api/generate-package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: selectedChannel,
          customTopic: topicToUse,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate video package.');
      }

      const newId = await saveVideoPackage(user.uid, {
        channelId: selectedChannel.id,
        channelName: selectedChannel.name,
        topic: data.topic,
        isAutoTopic: topicToUse.length === 0,
        notebookQueries: data.notebookQueries,
        producerNotes: data.producerNotes,
        flowClip1: data.flowClip1,
        flowClip2: data.flowClip2,
        flowClip3: data.flowClip3,
        uploadTitle: data.uploadTitle,
        uploadCaption: data.uploadCaption,
        hashtags: data.hashtags,
        aiDisclosureReminder: data.aiDisclosureReminder,
        groundingSources: data.groundingSources ?? [],
        fallbackNotice: data.fallbackNotice ?? '',
      });

      setActivePackageId(newId);
      setCustomTopic('');
      setActionFeedback('Daily production package generated and saved to Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSuggestTopics = async () => {
    if (!user || !selectedChannel || suggesting) return;
    setSuggesting(true);
    setErrorMsg(null);
    setActionFeedback(null);

    try {
      const existingList = buildExclusionListForChannel(selectedChannel.id);
      const response = await fetch('/api/suggest-topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: selectedChannel,
          pastTopics: existingList,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to suggest fresh topics.');
      }

      const rawSuggestions = (Array.isArray(data.suggestions) ? data.suggestions : []) as TopicSuggestion[];
      // Client-side similarity check against latest live Firestore past topics
      const running = [...existingList];
      const verified: TopicSuggestion[] = [];
      for (const s of rawSuggestions) {
        if (!isNearDuplicateTopic(s.topicTitle, s.keywords, running)) {
          verified.push(s);
          running.push({
            topicTitle: s.topicTitle,
            normalizedTopicSlug: s.normalizedTopicSlug || normalizeTopicSlug(s.topicTitle),
            keywords: s.keywords,
          });
        }
      }

      setSuggestions(verified);
      setSuggestionSources(Array.isArray(data.groundingSources) ? data.groundingSources : []);
      setSuggestionFallbackNotice(
        typeof data.fallbackNotice === 'string' ? data.fallbackNotice : ''
      );
      if (verified.length === 0) {
        setErrorMsg('All returned candidates overlapped with past topics. Try suggesting again.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not fetch topic suggestions.');
    } finally {
      setSuggesting(false);
    }
  };

  const handleUseSuggestion = async (suggestion: TopicSuggestion, autoGenerate: boolean) => {
    if (!user || !selectedChannel) return;
    setErrorMsg(null);
    setCustomTopic(suggestion.topicTitle);
    setSuggestions((prev) =>
      prev.filter((item) => item.topicTitle !== suggestion.topicTitle)
    );

    try {
      await recordTopicHistory(user.uid, {
        channelId: selectedChannel.id,
        topicTitle: suggestion.topicTitle,
        status: 'generated',
        existingUploads: pastUploads,
      });
      if (autoGenerate) {
        await handleGenerate(suggestion.topicTitle);
      } else {
        setActionFeedback(
          `Selected "${suggestion.topicTitle}" and saved to Firestore exclusion history.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save selected topic.');
    }
  };

  const handleTogglePackageUploaded = async (pkg: VideoPackage) => {
    if (!user) return;
    const existingRecord = getPackageUploadRecord(pkg);
    const nextStatus = existingRecord?.status === 'uploaded' ? 'generated' : 'uploaded';
    try {
      await recordTopicHistory(user.uid, {
        channelId: pkg.channelId,
        topicTitle: pkg.topic,
        status: nextStatus,
        packageId: pkg.id,
        existingUploads: pastUploads,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update upload status.');
    }
  };

  const handleQuickDeduct = async (
    actionType: 'veo_lite' | 'omni_720p' | 'upscale_1080p',
    label: string,
    cost: number,
    seconds: number,
    notes: string
  ) => {
    if (!user || !creditState) return;
    setErrorMsg(null);
    try {
      await recordFlowAction(user.uid, creditState, {
        actionType,
        label,
        cost,
        seconds,
        notes,
      });
      setActionFeedback(
        cost > 0 ? `Logged ${label} (-${cost} credits).` : `Logged ${label} (0 credits).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log credit action.');
    }
  };

  const handleBankEvergreen = async () => {
    if (!user || !creditState || !selectedChannel) return;
    const ideas =
      EVERGREEN_BROLL_IDEAS[selectedChannel.id] ??
      [
        `${selectedChannel.visualStylePreset} Atmospheric 9:16 vertical seamless loop featuring ${selectedChannel.recurringHost}`,
      ];
    const prompt = ideas[Math.floor(Math.random() * ideas.length)];
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      // Clipboard optional if browser denies
    }
    await handleQuickDeduct(
      'veo_lite',
      'Evergreen B-Roll Loop (Veo 3.1 Lite)',
      10,
      6,
      `${selectedChannel.name} · Copied evergreen prompt`
    );
  };

  const handleDeletePackage = async (pkgId: string) => {
    if (!user) return;
    try {
      await deleteVideoPackage(user.uid, pkgId);
      if (activePackageId === pkgId) {
        const next = packages.find((p) => p.id !== pkgId);
        setActivePackageId(next?.id ?? null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete package.');
    }
  };

  const activeUploadRecord = activePackage ? getPackageUploadRecord(activePackage) : undefined;
  const activeIsUploaded = activeUploadRecord?.status === 'uploaded';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Command Center
          </h1>
          <p className="text-sm text-slate-400">
            Generate NotebookLM research packs, blended 9:16 Google Flow prompts, and upload metadata in one pass.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 font-mono">
          <span>Daily Pool: {dailyRemaining}/50 cr</span>
          <span aria-hidden="true">·</span>
          <span>
            Notebook Studio:{' '}
            {creditState ? `${creditState.notebookOverviewsToday}/${creditState.notebookDailyLimit}` : '0/15'}
          </span>
        </div>
      </div>

      {/* Evergreen B-Roll Saver Alert */}
      {creditState && dailyRemaining >= 10 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookmarkCheck className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-amber-200">
                Evergreen B-Roll Saver: {dailyRemaining} daily credits unused
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Daily Flow credits do not roll over after your 24-hour reset window. You can bank{' '}
                <span className="font-mono font-semibold text-amber-300">
                  {evergreenClipsAvailable}
                </span>{' '}
                extra 10-credit Veo 3.1 Lite loop clip{evergreenClipsAvailable === 1 ? '' : 's'} for{' '}
                {selectedChannel?.name || 'your channel'} right now.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleBankEvergreen}
            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Copy Loop &amp; Bank (-10 cr)
          </button>
        </div>
      )}

      {/* Generator & Smart Topic Suggestions */}
      <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="block text-xs font-medium text-slate-400">
              Select Channel Preset
            </label>
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>Import Past Titles ({channelPastCount} tracked)</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {channels.map((ch) => {
              const isSelected = ch.id === selectedChannel?.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setSelectedChannelId(ch.id);
                    setSuggestions([]);
                    setSuggestionSources([]);
                    setSuggestionFallbackNotice('');
                  }}
                  className={`px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? ch.accentTheme === 'cyan'
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                        : 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span>{ch.name}</span>
                  {ch.useSearchGrounding && (
                    <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
          {selectedChannel && (
            <p className="text-xs text-slate-400 pt-1">
              {selectedChannel.niche}
              <span className="mx-2" aria-hidden="true">·</span>
              {selectedChannel.platforms.join(' / ')}
              <span className="mx-2" aria-hidden="true">·</span>
              {selectedChannel.useSearchGrounding
                ? 'Google Search Grounding Enabled'
                : 'Curated Historical & Story Mode'}
            </p>
          )}
        </div>

        {/* Deduplicated Suggest Fresh Topics Bar right above Topic Input */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Deduplicated against{' '}
              <span className="font-mono text-slate-200">{channelPastCount}</span>{' '}
              generated/uploaded topic{channelPastCount === 1 ? '' : 's'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSuggestTopics}
            disabled={suggesting || !selectedChannel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 text-cyan-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {suggesting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Finding 5 Fresh Topics...</span>
              </>
            ) : (
              <>
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Suggest Fresh Topics</span>
              </>
            )}
          </button>
        </div>

        {/* Interactive Topic Suggestion Cards */}
        {suggestions.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-300">
                {suggestions.length} Verified Unique Topic Suggestion{suggestions.length === 1 ? '' : 's'}
              </p>
              {suggestionFallbackNotice && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-xs font-medium text-amber-300">
                  {suggestionFallbackNotice}
                </span>
              )}
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {suggestions.map((s) => (
                <div
                  key={s.normalizedTopicSlug}
                  className="group rounded-lg border border-white/10 bg-[#0B0F17] p-4 flex flex-col justify-between space-y-3 transition-all duration-200 ease-out hover:scale-[1.015] hover:-translate-y-0.5 hover:border-cyan-400/50 hover:bg-[#0E1420] hover:shadow-[0_0_24px_-6px_rgba(34,211,238,0.3)] motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                      <span>Fresh / Verified Unique</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white leading-snug transition-colors duration-200 group-hover:text-cyan-50">
                      {s.topicTitle}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {s.hookAngle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => handleUseSuggestion(s, false)}
                      className="flex-1 py-1.5 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Use This Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseSuggestion(s, true)}
                      disabled={generating}
                      className="py-1.5 px-2.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Generate
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {suggestionSources.length > 0 && (
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                <span className="text-cyan-300 font-medium">Grounded via:</span>
                {suggestionSources.map((src, idx) => {
                  const { title, url } = parseGroundingSource(src);
                  return url ? (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-300 hover:text-cyan-300 underline truncate max-w-[220px]"
                    >
                      {title}
                    </a>
                  ) : null;
                })}
              </div>
            )}
          </div>
        )}

        {/* Topic Input + Generate Daily Package */}
        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder={
              selectedChannel?.useSearchGrounding
                ? 'Enter a custom tech/AI topic — or leave blank to pull today’s breaking news via Search Grounding'
                : 'Enter a custom episode topic — or leave blank to auto-pick a high-retention mystery'
            }
            maxLength={250}
            className="flex-1 px-4 py-3 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
          />
          <button
            type="button"
            onClick={() => handleGenerate()}
            disabled={generating || !selectedChannel}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Package...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Daily Package</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {actionFeedback && (
          <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            <span>{actionFeedback}</span>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-emerald-200 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Main Content Split: Generated Package Output + Saved History */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {generating ? (
            <div className="rounded-xl border border-white/10 bg-[#121826] p-8 space-y-4">
              <div className="flex items-center gap-3 text-amber-400">
                <Loader2 className="w-5 h-5 animate-spin" />
                <p className="text-sm font-medium">
                  {selectedChannel?.useSearchGrounding
                    ? 'Searching real-time breakthroughs and assembling 9:16 production prompts...'
                    : 'Assembling NotebookLM source queries, 9:16 Flow prompts, and upload metadata...'}
                </p>
              </div>
              <div className="space-y-2.5 animate-pulse">
                <div className="h-4 bg-white/5 rounded w-3/4" />
                <div className="h-4 bg-white/5 rounded w-1/2" />
                <div className="h-24 bg-white/5 rounded w-full mt-4" />
              </div>
            </div>
          ) : activePackage ? (
            <div className="space-y-6">
              {/* Episode Banner */}
              <div className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-amber-300">{activePackage.channelName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePackage.isAutoTopic ? 'Auto-Picked Topic' : 'Custom Topic'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePackageUploaded(activePackage)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        activeIsUploaded
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.04] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{activeIsUploaded ? 'Uploaded' : 'Mark as Uploaded'}</span>
                    </button>
                    <CopyButton text={activePackage.topic} label="Copy Topic" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-semibold text-white">
                    {activePackage.topic}
                  </h2>
                  {activePackage.fallbackNotice && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-xs font-medium text-amber-300">
                      {activePackage.fallbackNotice}
                    </span>
                  )}
                </div>
              </div>

              {/* Step 1 — Gemini Notebook Source Pack & Producer Notes */}
              <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                    <h3 className="text-base font-semibold text-white">
                      Step 1: Gemini Notebook Source Pack &amp; Producer Notes
                    </h3>
                  </div>
                  <CopyButton
                    text={activePackage.notebookQueries.join('\n')}
                    label="Copy All Queries"
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-slate-400">
                    Exact NotebookLM Source Queries &amp; Angles
                  </p>
                  <div className="divide-y divide-white/5 border border-white/10 rounded-lg bg-[#0B0F17]">
                    {activePackage.notebookQueries.map((q, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-4 px-4 py-3 text-sm text-slate-200"
                      >
                        <span className="leading-snug">
                          <span className="font-mono text-xs text-slate-500 mr-2.5">
                            0{idx + 1}
                          </span>
                          {q}
                        </span>
                        <CopyButton text={q} />
                      </div>
                    ))}
                  </div>
                </div>

                {activePackage.groundingSources.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-cyan-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      Verified Google Search Grounding Sources
                    </p>
                    <div className="space-y-1.5 bg-[#0B0F17] border border-white/10 rounded-lg p-3.5">
                      {activePackage.groundingSources.map((src, idx) => {
                        const { title, url } = parseGroundingSource(src);
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            {url ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-cyan-300 hover:text-cyan-200 hover:underline inline-flex items-center gap-1.5 truncate"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{title}</span>
                              </a>
                            ) : (
                              <span className="text-slate-300 truncate">{title}</span>
                            )}
                            {url && <CopyButton text={url} label="Copy URL" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-medium text-slate-400">
                      Producer Notes for ~60s Vertical Short Video Overview
                    </p>
                    <CopyButton
                      text={activePackage.producerNotes}
                      label="Copy Producer Notes"
                    />
                  </div>
                  <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {activePackage.producerNotes}
                  </div>
                </div>
              </section>

              {/* Step 2 — Google Flow 9:16 Hook & B-Roll Prompts */}
              <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Clapperboard className="w-4 h-4 text-cyan-400 shrink-0" />
                    <h3 className="text-base font-semibold text-white">
                      Step 2: Google Flow 9:16 Hook &amp; B-Roll Prompts
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickDeduct(
                        'upscale_1080p',
                        '1080p Upscale Batch',
                        0,
                        6,
                        activePackage.topic
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    Log Free 1080p Upscale (0 cr)
                  </button>
                </div>

                <div className="space-y-4">
                  {[activePackage.flowClip1, activePackage.flowClip2, activePackage.flowClip3].map(
                    (clip, index) => {
                      const isOmni = clip.modelTag.toLowerCase().includes('omni');
                      return (
                        <div
                          key={index}
                          className="rounded-lg border border-white/10 bg-[#0B0F17] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold text-white">
                                Clip {index + 1}: {clip.sceneTitle}
                              </p>
                              <p className="text-xs text-slate-400 font-mono">
                                {clip.modelTag} · {clip.durationLabel}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickDeduct(
                                    isOmni ? 'omni_720p' : 'veo_lite',
                                    isOmni ? 'Omni Flash 1.2 720p (6s)' : 'Veo 3.1 Lite 4–8s',
                                    isOmni ? 18 : 10,
                                    6,
                                    `${activePackage.topic} · Clip ${index + 1}`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-mono text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {isOmni ? 'Log -18 cr' : 'Log -10 cr'}
                              </button>
                              <CopyButton text={clip.prompt} label="Copy Prompt" />
                            </div>
                          </div>
                          <p className="text-sm text-slate-300 leading-relaxed">
                            {clip.prompt}
                          </p>
                        </div>
                      );
                    }
                  )}
                </div>
              </section>

              {/* Step 3 — Upload Metadata */}
              <section className="rounded-xl border border-white/10 bg-[#121826] p-6 space-y-5">
                <div className="flex items-center gap-2.5 border-b border-white/10 pb-4">
                  <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-base font-semibold text-white">
                    Step 3: Upload Metadata &amp; Disclosure
                  </h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">High-CTR Title</span>
                      <CopyButton text={activePackage.uploadTitle} />
                    </div>
                    <p className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm font-medium text-white">
                      {activePackage.uploadTitle}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">SEO Caption</span>
                      <CopyButton text={activePackage.uploadCaption} label="Copy Caption" />
                    </div>
                    <p className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {activePackage.uploadCaption}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">Niche Hashtags</span>
                      <CopyButton
                        text={activePackage.hashtags.join(' ')}
                        label="Copy Hashtags"
                      />
                    </div>
                    <p className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-cyan-300 font-mono">
                      {activePackage.hashtags.join(' ')}
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/10 text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white mr-1.5">AI Disclosure Reminder:</span>
                    {activePackage.aiDisclosureReminder}
                  </div>
                </div>
              </section>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#121826] p-10 text-center space-y-3">
              <p className="text-base font-medium text-white">
                No Video Packages Generated Yet
              </p>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Pick a channel preset above and click Generate Daily Package or Suggest Fresh Topics to start building your episode library.
              </p>
            </div>
          )}
        </div>

        {/* Saved Packages Sidebar */}
        <aside className="xl:col-span-4 rounded-xl border border-white/10 bg-[#121826] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-white">Saved Packages</h3>
            <span className="text-xs font-mono text-slate-400">{packages.length}</span>
          </div>

          {packages.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              Generated episodes automatically persist here across sessions.
            </p>
          ) : (
            <div className="space-y-2 max-h-[720px] overflow-y-auto pr-1">
              {packages.map((pkg) => {
                const isActive = pkg.id === activePackage?.id;
                const rec = getPackageUploadRecord(pkg);
                const isUploaded = rec?.status === 'uploaded';
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-lg border p-3 transition-colors space-y-2 ${
                      isActive
                        ? 'bg-amber-500/10 border-amber-400/40'
                        : 'bg-[#0B0F17] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActivePackageId(pkg.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-xs text-slate-400 truncate">
                          {pkg.channelName}
                        </p>
                        <p className="text-sm font-medium text-white line-clamp-2 mt-0.5">
                          {pkg.topic}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(pkg.id)}
                        title="Delete package"
                        className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-white/5">
                      <span className="text-xs text-slate-500">
                        {isUploaded ? 'Live on socials' : 'Draft package'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTogglePackageUploaded(pkg)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium cursor-pointer transition-colors ${
                          isUploaded
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-white/[0.04] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isUploaded ? 'Uploaded' : 'Mark as Uploaded'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      <ImportPastTitlesModal
        isOpen={importModalOpen}
        initialChannelId={selectedChannel?.id}
        onClose={() => setImportModalOpen(false)}
      />
    </div>
  );
}
