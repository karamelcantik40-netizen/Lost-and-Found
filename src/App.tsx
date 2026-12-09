import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  ClipboardList,
  Home,
  MessageSquare,
  Shield,
  Sparkles,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import { AdminDashboardPage } from './components/AdminDashboardPage.tsx';
import { AuthPage } from './components/AuthPage.tsx';
import { HomePage } from './components/HomePage.tsx';
import { MessagesPage } from './components/MessagesPage.tsx';
import { MyReportsPage } from './components/MyReportsPage.tsx';
import { NotificationsModal } from './components/NotificationsModal.tsx';
import { ProfilePage } from './components/ProfilePage.tsx';
import { ReportDetailView } from './components/ReportDetailView.tsx';
import { ReportFormModal } from './components/ReportFormModal.tsx';
import { LostFoundHeroTitle, ScrapbookBackdrop } from './components/ScrapbookArt.tsx';
import { triggerBrowserNotification, useOnlineStatus } from './hooks/usePWAInstall.ts';
import { apiRequest, getStoredToken, setStoredToken } from './lib/api.ts';
import type {
  AppNotification,
  ItemReport,
  MatchCandidate,
  PublicUser,
  ReportStatus,
  ReportSummaryCounts,
  ReportType,
} from './shared/types.ts';

type MainTab = 'home' | 'my-reports' | 'messages' | 'profile' | 'admin';

const EMPTY_SUMMARY: ReportSummaryCounts = {
  totalLost: 0,
  totalFound: 0,
  activeLost: 0,
  activeFound: 0,
  returnedTotal: 0,
};

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  const [reports, setReports] = useState<ItemReport[]>([]);
  const [myReports, setMyReports] = useState<ItemReport[]>([]);
  const [summary, setSummary] = useState<ReportSummaryCounts>(EMPTY_SUMMARY);
  const [loadingReports, setLoadingReports] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ReportType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');

  const [reportModalType, setReportModalType] = useState<ReportType | null>(null);
  const [matchBanner, setMatchBanner] = useState<{
    reportName: string;
    matches: MatchCandidate[];
  } | null>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [chatRefreshTick, setChatRefreshTick] = useState(0);

  const isOnline = useOnlineStatus();

  const loadReports = useCallback(async () => {
    if (!user) return;
    setLoadingReports(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());

      const [allRes, mineRes] = await Promise.all([
        apiRequest<{ reports: ItemReport[]; summary: ReportSummaryCounts }>(
          `/api/reports?${params.toString()}`
        ),
        apiRequest<{ reports: ItemReport[] }>('/api/reports?mine=1'),
      ]);
      setReports(allRes.reports);
      setSummary(allRes.summary);
      setMyReports(mineRes.reports);
    } catch {
      // handled gracefully
    } finally {
      setLoadingReports(false);
    }
  }, [user, typeFilter, statusFilter, searchQuery]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{
        notifications: AppNotification[];
        unreadCount: number;
      }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadNotifCount(res.unreadCount);
    } catch {
      // ignore
    }
  }, [user]);

  // Verify existing token on boot
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    apiRequest<{ user: PublicUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(''))
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    if (user) {
      loadReports();
    }
  }, [user, loadReports]);

  useEffect(() => {
    if (user) {
      loadNotifications();
    }
  }, [user, loadNotifications]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (!user) return;
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);

    es.addEventListener('report_created', () => {
      loadReports();
    });
    es.addEventListener('report_updated', () => {
      loadReports();
    });
    es.addEventListener('report_deleted', () => {
      loadReports();
    });
    es.addEventListener('message', () => {
      setChatRefreshTick((t) => t + 1);
    });
    es.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as AppNotification;
        setNotifications((prev) => [notif, ...prev]);
        setUnreadNotifCount((c) => c + 1);
        triggerBrowserNotification(notif.title, notif.body);
      } catch {
        loadNotifications();
      }
    });

    return () => {
      es.close();
    };
  }, [user, loadReports, loadNotifications]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken('');
    setUser(null);
    setSelectedReportId(null);
    setSelectedConversationId(null);
    setActiveTab('home');
  };

  const handleReportCreated = (report: ItemReport, matches: MatchCandidate[]) => {
    setReportModalType(null);
    loadReports();
    if (matches.length > 0) {
      setMatchBanner({ reportName: report.itemName, matches });
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotifCount(0);
  };

  const handleSelectNotification = async (notif: AppNotification) => {
    if (!notif.isRead) {
      await apiRequest(`/api/notifications/${notif.id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      setUnreadNotifCount((c) => Math.max(0, c - 1));
    }
    setShowNotifications(false);
    if (notif.conversationId) {
      setSelectedReportId(null);
      setActiveTab('messages');
      setSelectedConversationId(notif.conversationId);
    } else if (notif.reportId) {
      setSelectedReportId(notif.reportId);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <ScrapbookBackdrop />
        <div className="scrapbook-card rounded-2xl px-6 py-5 text-sm font-semibold text-[#221D29]">
          Memuat Lost &amp; Found SMAN 1 Tasikmalaya...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={(loggedInUser) => setUser(loggedInUser)} />;
  }

  const navItems: Array<{ id: MainTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Beranda', icon: Home },
    { id: 'my-reports', label: 'Laporan Saya', icon: ClipboardList },
    { id: 'messages', label: 'Pesan', icon: MessageSquare },
    { id: 'profile', label: 'Profil', icon: UserIcon },
  ];
  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: 'OSIS Admin', icon: Shield });
  }

  const navigateTab = (tab: MainTab) => {
    setSelectedReportId(null);
    setActiveTab(tab);
  };

  return (
    <div className="relative min-h-screen pb-24 md:pb-10">
      <ScrapbookBackdrop />

      {/* Consistent 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b-[1.5px] border-[#221D29] bg-[#F6F2EA]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <LostFoundHeroTitle compact />
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#5A5266]">
            {navItems.map((item) => {
              const active = !selectedReportId && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-[#221D29] text-[#221D29]'
                      : 'border-transparent hover:text-[#221D29]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              aria-label="Buka notifikasi"
              className="relative min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] hover:bg-[#FFF4CC]"
            >
              <Bell className="h-4 w-4 text-[#221D29]" />
              {unreadNotifCount > 0 && (
                <span className="font-mono-num absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-[#221D29] bg-[#FF98C3] px-1 text-[10px] font-bold text-[#221D29]">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="mx-auto max-w-6xl px-4 pt-3">
          <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFF0B3] px-4 py-2 text-xs font-semibold text-[#664200] flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            Koneksi internet terputus. Menampilkan data tersimpan sementara.
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-7">
        {matchBanner && (
          <div className="mb-5 scrapbook-card rounded-2xl p-4 bg-[#FFF9E2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="h-5 w-5 text-[#7A1432] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#221D29]">
                  Terdapat {matchBanner.matches.length} laporan yang mungkin berkaitan dengan &ldquo;{matchBanner.reportName}&rdquo;
                </p>
                <p className="text-xs text-[#5A5266]">
                  Periksa ciri-cirinya dan lakukan verifikasi kepemilikan sebelum mengklaim.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedReportId(matchBanner.matches[0].report.id);
                  setMatchBanner(null);
                }}
                className="min-h-[38px] px-3 rounded-xl retro-btn-primary text-xs font-bold"
              >
                Lihat Kemungkinan Cocok
              </button>
              <button
                type="button"
                onClick={() => setMatchBanner(null)}
                className="min-h-[38px] px-3 rounded-xl retro-btn-cream text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {selectedReportId ? (
          <ReportDetailView
            reportId={selectedReportId}
            currentUser={user}
            onBack={() => setSelectedReportId(null)}
            onOpenReport={(id) => setSelectedReportId(id)}
            onOpenChat={(convId) => {
              setSelectedReportId(null);
              setActiveTab('messages');
              setSelectedConversationId(convId);
            }}
            onStatusChanged={loadReports}
          />
        ) : activeTab === 'home' ? (
          <HomePage
            user={user}
            reports={reports}
            summary={summary}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onOpenReportForm={(type) => setReportModalType(type)}
            onSelectReport={(id) => setSelectedReportId(id)}
            loading={loadingReports}
          />
        ) : activeTab === 'my-reports' ? (
          <MyReportsPage
            reports={myReports}
            onSelectReport={(id) => setSelectedReportId(id)}
            onOpenReportForm={(type) => setReportModalType(type)}
          />
        ) : activeTab === 'messages' ? (
          <MessagesPage
            currentUser={user}
            selectedConversationId={selectedConversationId}
            onSelectConversation={(id) => setSelectedConversationId(id)}
            onOpenReport={(id) => setSelectedReportId(id)}
            refreshTrigger={chatRefreshTick}
          />
        ) : activeTab === 'profile' ? (
          <ProfilePage
            user={user}
            onUpdated={(updated) => setUser(updated)}
            onLogout={handleLogout}
          />
        ) : user.role === 'admin' ? (
          <AdminDashboardPage
            currentUser={user}
            onSelectReport={(id) => setSelectedReportId(id)}
            onDataChanged={loadReports}
          />
        ) : null}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t-[1.5px] border-[#221D29] bg-[#F6F2EA]/95 backdrop-blur-md pb-safe"
      >
        <div
          className={`grid ${
            navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          } h-16 items-center`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !selectedReportId && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[#221D29]' : 'text-[#5A5266]'
                }`}
              >
                <span
                  className={`px-2.5 py-0.5 rounded-lg ${
                    active ? 'bg-[#FFF2A6] border border-[#221D29]' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate max-w-[72px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {reportModalType && (
        <ReportFormModal
          type={reportModalType}
          user={user}
          onClose={() => setReportModalType(null)}
          onCreated={handleReportCreated}
        />
      )}

      {showNotifications && (
        <NotificationsModal
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
          onMarkAllRead={handleMarkAllRead}
          onSelectNotification={handleSelectNotification}
        />
      )}
    </div>
  );
}
