import { useState } from 'react';
import {
  CalendarDays,
  Clapperboard,
  Coins,
  Layers,
  Loader2,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ChannelsTab } from './components/ChannelsTab';
import { CommandCenterTab } from './components/CommandCenterTab';
import { CreditTrackerTab } from './components/CreditTrackerTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WeeklyPlannerTab } from './components/WeeklyPlannerTab';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';
import { getLocalDateKey } from './lib/firestoreService';
import { TabKey } from './types';

const NAV_TABS: { key: TabKey; label: string; icon: typeof Clapperboard }[] = [
  { key: 'command-center', label: 'Command Center', icon: Clapperboard },
  { key: 'channels', label: 'My Channels', icon: Layers },
  { key: 'planner', label: 'Weekly Planner', icon: CalendarDays },
  { key: 'credits', label: 'AI Plus Credit Tracker', icon: Coins },
];

function DashboardShell() {
  const { user, authReady, dataReady, authError, creditState, signOutUser } = useWorkspace();
  const [activeTab, setActiveTab] = useState<TabKey>('command-center');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preloadChannelId, setPreloadChannelId] = useState<string | null>(null);
  const [preloadTopic, setPreloadTopic] = useState<string>('');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-rose-500/30 bg-[#121826] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Workspace Sync Error</h2>
          <p className="text-sm text-rose-300 break-words">{authError}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="px-4 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!dataReady) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
        <p className="text-sm">Syncing channels, planner, and AI Plus credit pools...</p>
      </div>
    );
  }

  const nowMs = Date.now();
  const dailyExpired =
    creditState &&
    creditState.dailyResetTimestampMs > 0 &&
    nowMs >= creditState.dailyResetTimestampMs;
  const dailyUsed = creditState ? (dailyExpired ? 0 : creditState.dailyCreditsUsed) : 0;
  const dailyRemaining = creditState ? Math.max(0, creditState.dailyPoolLimit - dailyUsed) : 50;
  const monthlyRemaining = creditState
    ? Math.max(0, creditState.monthlyBonusLimit - creditState.monthlyBonusUsed)
    : 200;
  const todayKey = getLocalDateKey(new Date(nowMs));
  const notebookToday =
    creditState && creditState.notebookDateKey === todayKey
      ? creditState.notebookOverviewsToday
      : 0;

  const handleOpenInGenerator = (channelId: string, topicNote: string) => {
    setPreloadChannelId(channelId);
    setPreloadTopic(topicNote);
    setActiveTab('command-center');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-5 bg-[#0E131F] border-r border-white/10">
      <div className="space-y-8">
        <div className="flex items-center justify-between px-2">
          <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap">
            Video Command
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Pool Summary + Account */}
      <div className="space-y-4 pt-6 border-t border-white/10">
        <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Daily Flow</span>
            <span className="font-mono font-semibold text-amber-300">
              {dailyRemaining} / 50
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Monthly Bonus</span>
            <span className="font-mono font-semibold text-cyan-300">
              {monthlyRemaining} / 200
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Notebook Today</span>
            <span className="font-mono font-semibold text-emerald-300">
              {notebookToday} / {creditState?.notebookDailyLimit ?? 15}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'Creator'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0E131F] sticky top-0 z-30">
        <span className="font-display text-base font-semibold text-white">
          Video Command
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-50">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-5 sm:px-8 lg:px-10 py-8 max-w-[1280px] mx-auto w-full">
        {activeTab === 'command-center' && (
          <CommandCenterTab
            initialChannelId={preloadChannelId}
            initialTopic={preloadTopic}
            onClearPreload={() => {
              setPreloadChannelId(null);
              setPreloadTopic('');
            }}
          />
        )}
        {activeTab === 'channels' && <ChannelsTab />}
        {activeTab === 'planner' && (
          <WeeklyPlannerTab onOpenInGenerator={handleOpenInGenerator} />
        )}
        {activeTab === 'credits' && <CreditTrackerTab />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <DashboardShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
