import React, { useEffect, useState } from 'react';
import { CheckCircle2, History, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  deletePastUpload,
  importPastTitlesBatch,
  recordTopicHistory,
} from '../lib/firestoreService';

interface ImportPastTitlesModalProps {
  isOpen: boolean;
  initialChannelId?: string;
  onClose: () => void;
}

export function ImportPastTitlesModal({
  isOpen,
  initialChannelId,
  onClose,
}: ImportPastTitlesModalProps) {
  const { user, channels, pastUploads } = useWorkspace();
  const [channelId, setChannelId] = useState<string>('');
  const [rawTitles, setRawTitles] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialChannelId && channels.some((c) => c.id === initialChannelId)) {
      setChannelId(initialChannelId);
    } else if (channels.length > 0) {
      setChannelId((prev) => (prev && channels.some((c) => c.id === prev) ? prev : channels[0].id));
    }
    setResultMsg(null);
    setErrorMsg(null);
  }, [isOpen, initialChannelId, channels]);

  if (!isOpen || !user) return null;

  const channelUploads = pastUploads.filter((u) => u.channelId === channelId);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelId || !rawTitles.trim() || importing) return;

    setImporting(true);
    setErrorMsg(null);
    setResultMsg(null);

    try {
      const { imported, skippedDuplicates } = await importPastTitlesBatch(
        user.uid,
        channelId,
        rawTitles,
        pastUploads
      );
      setRawTitles('');
      setResultMsg(
        `Imported ${imported} title${imported === 1 ? '' : 's'} as uploaded${
          skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate skipped)` : ''
        }.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import past titles.');
    } finally {
      setImporting(false);
    }
  };

  const handleToggleStatus = async (uploadId: string, topicTitle: string, nextStatus: 'generated' | 'uploaded') => {
    try {
      await recordTopicHistory(user.uid, {
        channelId,
        topicTitle,
        status: nextStatus,
        existingUploads: pastUploads,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update topic status.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="max-w-2xl w-full rounded-xl border border-white/15 bg-[#121826] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">
              Import &amp; Manage Past Titles
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          <form onSubmit={handleImport} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Channel
              </label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Paste Older Uploaded Video Titles (one per line)
              </label>
              <textarea
                rows={5}
                value={rawTitles}
                onChange={(e) => setRawTitles(e.target.value)}
                placeholder={
                  'The Disappearance of the Roanoke Colony\nWho Built the Antikythera Mechanism?\nHow Quantum Error Correction Works'
                }
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-400">{errorMsg}</p>
            )}
            {resultMsg && (
              <p className="text-xs text-emerald-300">{resultMsg}</p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={importing || !rawTitles.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import as Uploaded</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Existing Tracked History List */}
          <div className="space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-slate-400">
                Exclusion History for Selected Channel ({channelUploads.length})
              </h3>
            </div>

            {channelUploads.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                No past topics recorded for this channel yet.
              </p>
            ) : (
              <div className="divide-y divide-white/5 border border-white/10 rounded-lg bg-[#0B0F17] max-h-60 overflow-y-auto">
                {channelUploads.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-200 font-medium truncate">
                        {item.topicTitle}
                      </p>
                      <p className="text-slate-500 truncate mt-0.5">
                        {item.status === 'uploaded' ? 'Uploaded' : 'Generated'}
                        {item.keywords.length > 0 && ` · ${item.keywords.slice(0, 4).join(', ')}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleStatus(
                            item.id,
                            item.topicTitle,
                            item.status === 'uploaded' ? 'generated' : 'uploaded'
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs cursor-pointer ${
                          item.status === 'uploaded'
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-white/[0.04] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{item.status === 'uploaded' ? 'Uploaded' : 'Mark Uploaded'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePastUpload(user.uid, item.id)}
                        title="Remove from exclusion history"
                        className="p-1.5 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
