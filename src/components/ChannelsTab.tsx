import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Film,
  Globe,
  History,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CHANNEL_PREVIEW_IMAGES } from '../defaults';
import {
  createChannel,
  removeChannel,
  updateChannel,
} from '../lib/firestoreService';
import { AccentTheme, Channel } from '../types';
import { ImportPastTitlesModal } from './ImportPastTitlesModal';

const PLATFORM_OPTIONS = [
  'YouTube Shorts',
  'TikTok',
  'Instagram Reels',
  'X Video',
  'LinkedIn Video',
];

const ACCENT_OPTIONS: { value: AccentTheme; label: string }[] = [
  { value: 'amber', label: 'Amber' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'rose', label: 'Rose' },
  { value: 'violet', label: 'Violet' },
];

interface ChannelFormState {
  name: string;
  niche: string;
  platforms: string[];
  visualStylePreset: string;
  recurringHost: string;
  storytellingFormula: string;
  useSearchGrounding: boolean;
  accentTheme: AccentTheme;
}

const EMPTY_FORM: ChannelFormState = {
  name: '',
  niche: '',
  platforms: ['YouTube Shorts', 'TikTok', 'Instagram Reels'],
  visualStylePreset: '',
  recurringHost: '',
  storytellingFormula: '',
  useSearchGrounding: false,
  accentTheme: 'emerald',
};

export function ChannelsTab() {
  const { user, channels, pastUploads } = useWorkspace();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [historyModalChannelId, setHistoryModalChannelId] = useState<string | null>(null);
  const [form, setForm] = useState<ChannelFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startEdit = (channel: Channel) => {
    setIsAdding(false);
    setEditingId(channel.id);
    setErrorMsg(null);
    setForm({
      name: channel.name,
      niche: channel.niche,
      platforms: [...channel.platforms],
      visualStylePreset: channel.visualStylePreset,
      recurringHost: channel.recurringHost,
      storytellingFormula: channel.storytellingFormula,
      useSearchGrounding: channel.useSearchGrounding,
      accentTheme: channel.accentTheme,
    });
  };

  const startAdd = () => {
    setEditingId(null);
    setIsAdding(true);
    setErrorMsg(null);
    setForm(EMPTY_FORM);
  };

  const closeForm = () => {
    setEditingId(null);
    setIsAdding(false);
    setErrorMsg(null);
  };

  const togglePlatform = (platform: string) => {
    setForm((prev) => {
      const exists = prev.platforms.includes(platform);
      if (exists && prev.platforms.length === 1) return prev;
      return {
        ...prev,
        platforms: exists
          ? prev.platforms.filter((p) => p !== platform)
          : [...prev.platforms, platform].slice(0, 6),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;

    if (form.name.trim().length < 2) {
      setErrorMsg('Channel name must be at least 2 characters.');
      return;
    }
    if (form.niche.trim().length < 2) {
      setErrorMsg('Niche must be at least 2 characters.');
      return;
    }
    if (form.visualStylePreset.trim().length < 10) {
      setErrorMsg('Visual Style Preset must be at least 10 characters.');
      return;
    }
    if (form.recurringHost.trim().length < 5) {
      setErrorMsg('Recurring Host / Mascot must be at least 5 characters.');
      return;
    }
    if (form.storytellingFormula.trim().length < 5) {
      setErrorMsg('Storytelling Formula must be at least 5 characters.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      if (isAdding) {
        await createChannel(user.uid, form);
      } else if (editingId) {
        await updateChannel(user.uid, editingId, form);
      }
      closeForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save channel.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (channelId: string) => {
    if (!user) return;
    setErrorMsg(null);
    try {
      await removeChannel(user.uid, channelId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete channel.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            My Channels
          </h1>
          <p className="text-sm text-slate-400">
            Manage visual style presets, recurring host descriptions, and storytelling formulas injected into every Flow prompt.
          </p>
        </div>

        <button
          type="button"
          onClick={startAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Channel</span>
        </button>
      </div>

      {/* Add / Edit Channel Form */}
      {(isAdding || editingId) && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-amber-400/30 bg-[#121826] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h2 className="text-base font-semibold text-white">
              {isAdding ? 'Create New Channel Preset' : 'Edit Channel Preset'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Channel Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                maxLength={120}
                placeholder="e.g., Ancient Civilizations Uncovered"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Niche Focus
              </label>
              <input
                type="text"
                value={form.niche}
                onChange={(e) => setForm({ ...form, niche: e.target.value })}
                maxLength={120}
                placeholder="e.g., Lost Archaeology & Historical Mysteries"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Target Platforms
            </label>
            <div className="flex flex-wrap gap-2">
              {PLATFORM_OPTIONS.map((platform) => {
                const active = form.platforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => togglePlatform(platform)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                        : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Visual Style Preset (Injected into Flow 9:16 Prompts)
            </label>
            <textarea
              rows={3}
              value={form.visualStylePreset}
              onChange={(e) => setForm({ ...form, visualStylePreset: e.target.value })}
              maxLength={1500}
              placeholder="Camera movement, lighting, grain, color palette, and 9:16 framing..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Recurring Host / Mascot Description
            </label>
            <textarea
              rows={2}
              value={form.recurringHost}
              onChange={(e) => setForm({ ...form, recurringHost: e.target.value })}
              maxLength={1500}
              placeholder="Consistent character or host visual identity for Veo 3.1 Lite hooks..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Storytelling Formula
            </label>
            <textarea
              rows={2}
              value={form.storytellingFormula}
              onChange={(e) => setForm({ ...form, storytellingFormula: e.target.value })}
              maxLength={1000}
              placeholder="e.g., Cold-open hook (0–3s) → Twist & evidence (3–45s) → Lingering question (45–60s)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              required
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4 items-center pt-1">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.useSearchGrounding}
                onChange={(e) =>
                  setForm({ ...form, useSearchGrounding: e.target.checked })
                }
                className="w-4 h-4 accent-cyan-400 rounded"
              />
              <span className="text-sm text-slate-200">
                Enable Google Search Grounding (recommended for breaking news)
              </span>
            </label>

            <div className="flex items-center gap-2 justify-start md:justify-end">
              <span className="text-xs text-slate-400 mr-1">Accent:</span>
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm({ ...form, accentTheme: opt.value })}
                  className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                    form.accentTheme === opt.value
                      ? 'border-white text-white bg-white/10'
                      : 'border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-400">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 rounded-lg border border-white/10 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Channel'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Channel Cards */}
      <div className="grid lg:grid-cols-2 gap-6">
        {channels.map((ch) => {
          const previewImage = CHANNEL_PREVIEW_IMAGES[ch.id];
          return (
            <article
              key={ch.id}
              className="rounded-xl border border-white/10 bg-[#121826] overflow-hidden flex flex-col"
            >
              <div className="grid sm:grid-cols-12 flex-1">
                {/* Visual Frame */}
                <div className="sm:col-span-4 relative min-h-[220px] bg-[#0B0F17] border-b sm:border-b-0 sm:border-r border-white/10">
                  {previewImage ? (
                    <img
                      src={previewImage}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-b from-slate-800/40 to-[#0B0F17]">
                      <Film className="w-7 h-7 text-slate-400 mb-2" />
                      <p className="text-xs font-medium text-slate-300">9:16 Vertical</p>
                      <p className="text-xs text-slate-500 mt-0.5">{ch.niche}</p>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="sm:col-span-8 p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-400">
                          {ch.niche}
                          {ch.useSearchGrounding && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="text-cyan-300 inline-flex items-center gap-1">
                                <Globe className="w-3 h-3 inline" /> Search Grounding
                              </span>
                            </>
                          )}
                        </p>
                        <h2 className="text-lg font-semibold text-white mt-0.5">
                          {ch.name}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(ch)}
                          title="Edit channel"
                          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {!ch.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleDelete(ch.id)}
                            title="Delete channel"
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-400">
                      Platforms: <span className="text-slate-200">{ch.platforms.join(' · ')}</span>
                    </p>

                    <div className="space-y-2.5 text-xs leading-relaxed border-t border-white/10 pt-3">
                      <div>
                        <span className="text-slate-400 font-medium block">Visual Style Preset</span>
                        <p className="text-slate-200 mt-0.5">{ch.visualStylePreset}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">Recurring Host / Mascot</span>
                        <p className="text-slate-200 mt-0.5">{ch.recurringHost}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">Storytelling Formula</span>
                        <p className="text-slate-200 mt-0.5">{ch.storytellingFormula}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
                      <span className="text-slate-400 font-mono">
                        {pastUploads.filter((u) => u.channelId === ch.id && u.status === 'uploaded').length}{' '}
                        uploaded ·{' '}
                        {pastUploads.filter((u) => u.channelId === ch.id).length} tracked
                      </span>
                      <button
                        type="button"
                        onClick={() => setHistoryModalChannelId(ch.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Import / Manage Titles</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <ImportPastTitlesModal
        isOpen={historyModalChannelId !== null}
        initialChannelId={historyModalChannelId ?? undefined}
        onClose={() => setHistoryModalChannelId(null)}
      />
    </div>
  );
}
