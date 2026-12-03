import { Film, Lock, Sparkles, TrendingUp } from 'lucide-react';
import { CHANNEL_HISTORY_ID, CHANNEL_PREVIEW_IMAGES, CHANNEL_TECH_ID } from '../defaults';
import { useWorkspace } from '../context/WorkspaceContext';

export function AuthGate() {
  const { signInWithGoogle, authError } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col justify-center px-6 py-12">
      <div className="max-w-5xl w-full mx-auto grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-medium tracking-wider text-amber-400 uppercase">
            Google AI Plus Production Suite
          </p>
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            AI Video Content Command Center
          </h1>
          <p className="text-base text-slate-400 leading-relaxed max-w-xl">
            Run your daily Gemini Notebook and Google Flow 9:16 vertical workflow from one workspace. Generate grounded research packs, blended Veo and Omni Flash prompts, track your 50 daily and 200 monthly bonus credits, and stay on schedule across both channels.
          </p>

          <div className="space-y-3 pt-2 text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-amber-400 mt-1 shrink-0" />
              <span>Pre-loaded with History Mysteries and Tech & AI News presets</span>
            </div>
            <div className="flex items-start gap-3">
              <TrendingUp className="w-4 h-4 text-cyan-400 mt-1 shrink-0" />
              <span>Live Google Search Grounding for breaking AI and tech breakthroughs</span>
            </div>
            <div className="flex items-start gap-3">
              <Film className="w-4 h-4 text-emerald-400 mt-1 shrink-0" />
              <span>Persistent Firestore storage for packages, credit logs, and 7-day checklists</span>
            </div>
          </div>

          {authError && (
            <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {authError}
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-3 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Lock className="w-4 h-4" />
              Sign in with Google to Open Workspace
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="relative aspect-[9/16] rounded-xl overflow-hidden border border-white/10 bg-[#121826]">
            <img
              src={CHANNEL_PREVIEW_IMAGES[CHANNEL_HISTORY_ID]}
              alt="The Archivist in a candlelit library"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-4">
              <p className="text-xs text-amber-300 font-medium">Mon · Wed · Fri · Sun</p>
              <p className="text-sm font-semibold text-white mt-1">
                History Mysteries & Visual Storytelling
              </p>
            </div>
          </div>

          <div className="relative aspect-[9/16] rounded-xl overflow-hidden border border-white/10 bg-[#121826] mt-6">
            <img
              src={CHANNEL_PREVIEW_IMAGES[CHANNEL_TECH_ID]}
              alt="Translucent glass and chrome humanoid AI core"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-4">
              <p className="text-xs text-cyan-300 font-medium">Tue · Thu · Sat</p>
              <p className="text-sm font-semibold text-white mt-1">
                Tech Advancements & AI News
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
