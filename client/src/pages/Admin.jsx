import React from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FileText,
  ClipboardCheck,
  Flag,
  Wallet,
  ScrollText,
  BarChart3,
  Settings,
  Download,
  Megaphone,
  Menu,
  Search,
  LogOut,
  Bell,
  Shield,
  X,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api } from "../lib/api";
import { useAdminData } from "../lib/useAdminData";
import { subscribeModerationQueue } from "../lib/moderationSocket";
import { goToAuth, TOKEN_KEY, USER_KEY } from "../lib/auth";
import {
  canAccessAdmin,
  canAccessAdminPanel,
  canAccessAdminSection,
  canAccessAccountant,
  defaultAdminSection,
  roleBadgeClass,
  roleLabel,
} from "../lib/adminUtils";
import AdminDashboard from "../components/admin/AdminDashboard";
import AdminUsersSection from "../components/admin/AdminUsersSection";
import AdminListingsSection from "../components/admin/AdminListingsSection";
import ModerationListingsPanel from "../components/admin/ModerationListingsPanel";
import ModerationReports from "../components/ModerationReports";
import AdminCommandPalette from "../components/admin/AdminCommandPalette";
import AdminRolesSection from "../components/admin/AdminRolesSection";
import AdminSystemSection from "../components/admin/AdminSystemSection";

const AdminFinancePanel = React.lazy(() => import("../components/admin/AdminFinancePanel"));
const AdminAdsSection = React.lazy(() => import("../components/admin/AdminAdsSection"));
const AdminAnalyticsSection = React.lazy(() => import("../components/admin/AdminAnalyticsSection"));
const AdminExportSection = React.lazy(() => import("../components/admin/AdminExportSection"));
const AdminSettingsSection = React.lazy(() => import("../components/admin/AdminSettingsSection"));
const AdminAuditSection = React.lazy(() => import("../components/admin/AdminAuditSection"));

const SECTIONS = [
  { id: "dashboard", icon: LayoutDashboard, group: "overview" },
  { id: "analytics", icon: BarChart3, group: "overview" },
  { id: "listings", icon: FileText, group: "market" },
  { id: "moderation", icon: ClipboardCheck, group: "market" },
  { id: "reports", icon: Flag, group: "market" },
  { id: "users", icon: Users, group: "people" },
  { id: "roles", icon: Shield, group: "people" },
  { id: "ads", icon: Megaphone, group: "money" },
  { id: "finance", icon: Wallet, group: "money" },
  { id: "export", icon: Download, group: "money" },
  { id: "audit", icon: ScrollText, group: "system" },
  { id: "settings", icon: Settings, group: "system" },
  { id: "system", icon: Shield, group: "system" },
];

const GROUPS = ["overview", "market", "people", "money", "system"];

const SECTION_LABEL_KEYS = {
  dashboard: "admin.sections.dashboard",
  analytics: "admin.sections.analytics",
  users: "admin.sections.users",
  listings: "admin.sections.listings",
  ads: "admin.sections.ads",
  moderation: "nav.moderation",
  reports: "admin.sections.reports",
  finance: "admin.sections.finance",
  settings: "admin.sections.settings",
  export: "admin.sections.export",
  audit: "admin.sections.audit",
  roles: "admin.sections.roles",
  system: "admin.sections.system",
};

export default function Admin() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [token] = React.useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [navOpen, setNavOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [queueOpen, setQueueOpen] = React.useState(false);
  const menuButton = React.useRef(null);
  const menuCloseButton = React.useRef(null);
  const workspace = React.useRef(null);
  const main = React.useRef(null);
  const queueButton = React.useRef(null);
  const previousSections = React.useRef({});

  const requestMe = React.useCallback((signal) => {
    return api.me(token, signal).then((user) => {
      if (!signal.aborted) localStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    });
  }, [token]);
  const { data: me, error: authError, refresh: retryAuth } = useAdminData(requestMe, { enabled: Boolean(token) });

  const role = me?.role || "user";
  const isAdmin = canAccessAdmin(role);
  const isAccountant = canAccessAccountant(role);
  const isSuperAdmin = role === "super_admin";
  const canOpenPanel = canAccessAdminPanel(role);
  const defaultSection = defaultAdminSection(role);
  const section = searchParams.get("section") || defaultSection;
  const visibleSections = SECTIONS.filter((item) => canAccessAdminSection(role, item.id));
  const isSectionAllowed = canAccessAdminSection(role, section);
  const hasQueue = canAccessAdminSection(role, "moderation");

  const requestStats = React.useCallback((signal) => api.adminStats(token, signal), [token]);
  const { data: stats, refreshing: statsLoading, error: statsError, refresh: refreshStats } =
    useAdminData(requestStats, { enabled: isAdmin && (section === "dashboard" || section === "roles") });
  const requestAdStats = React.useCallback((signal) => api.adminAdStats(token, signal), [token]);
  const { data: adStats } = useAdminData(requestAdStats, { enabled: isAdmin && section === "dashboard" });
  const requestQueue = React.useCallback((signal) => api.moderationQueueCount(token, { reports: true, signal }), [token]);
  const { data: queueCounts, error: queueError, refreshing: queueLoading, refresh: refreshQueue } =
    useAdminData(requestQueue, { enabled: hasQueue, delay: 120 });

  React.useEffect(() => {
    if (!token || authError?.status === 401) {
      const returnTo = `/admin${searchParams.size ? `?${searchParams}` : ""}`;
      goToAuth((path) => navigate(path, { replace: true }), returnTo);
    } else if ((me && !canOpenPanel) || authError?.status === 403) {
      navigate("/profile", { replace: true });
    }
  }, [token, me, authError, canOpenPanel, navigate, searchParams]);

  React.useEffect(() => {
    if (!isSectionAllowed) return;
    const next = new URLSearchParams(searchParams);
    next.set("section", section);
    next.delete("user");
    previousSections.current[section] = next.toString();
  }, [section, isSectionAllowed, searchParams]);

  React.useEffect(() => {
    if (hasQueue) return subscribeModerationQueue(refreshQueue);
  }, [hasQueue, refreshQueue]);

  React.useEffect(() => {
    if (!canOpenPanel) return;
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !navOpen) {
        event.preventDefault();
        setQueueOpen(false);
        setPaletteOpen((open) => !open);
      } else if (event.key === "Escape" && !paletteOpen) {
        if (navOpen) {
          setNavOpen(false);
        } else if (queueOpen) {
          setQueueOpen(false);
          queueButton.current?.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canOpenPanel, navOpen, queueOpen, paletteOpen]);

  React.useLayoutEffect(() => {
    if (main.current) main.current.scrollTop = 0;
  }, [section]);

  React.useEffect(() => {
    if (!navOpen) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (wide.matches) setNavOpen(false);
    };
    workspace.current?.setAttribute("inert", "");
    menuCloseButton.current?.focus();
    wide.addEventListener("change", closeOnDesktop);
    return () => {
      workspace.current?.removeAttribute("inert");
      wide.removeEventListener("change", closeOnDesktop);
      menuButton.current?.focus();
    };
  }, [navOpen]);

  if (!token || (me && !canOpenPanel) || [401, 403].includes(authError?.status)) return null;
  if (!me) {
    return (
      <div className="admin-panel m-4 p-4" role={authError ? "alert" : "status"}>
        {authError ? (
          <>
            <p>{authError.message}</p>
            <button type="button" className="admin-button mt-3" onClick={retryAuth}>{t("admin.shell.retry")}</button>
          </>
        ) : t("common.loading")}
      </div>
    );
  }

  const sectionUrl = (id) => `/admin?${previousSections.current[id] || new URLSearchParams({ section: id })}`;

  const closeOverlays = () => {
    setNavOpen(false);
    setPaletteOpen(false);
    setQueueOpen(false);
  };

  const setSection = (id, extra) => {
    if (!canAccessAdminSection(role, id)) return;
    if (extra) setSearchParams({ section: id, ...extra });
    else navigate(sectionUrl(id));
    closeOverlays();
  };

  const goToSection = (id, extra) => {
    setSection(id, extra || (id === "moderation" ? { status: "pending" } : id === "reports" ? { reportStatus: "pending" } : undefined));
  };

  const logout = () => {
    if (!window.confirm(t("listing.confirmLogout"))) return;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    navigate("/auth");
  };

  const displayName = me?.name || me?.phone || me?.email || t("admin.shell.account");
  const initial = displayName.trim().charAt(0).toUpperCase() || "A";
  const counts = {
    moderation: Number(queueCounts?.pendingCount || 0),
    reports: Number(queueCounts?.pendingReports || 0),
  };
  const queue = Object.entries(counts).filter(([, count]) => count > 0);
  const navCounts = { ...counts, users: Number(stats?.business?.pendingVerification || 0) };

  const nav = (
    <nav className="admin-nav" aria-label={t("admin.page.title")}>
      {GROUPS.map((group) => {
        const items = visibleSections.filter((item) => item.group === group);
        if (!items.length) return null;

        return (
          <div key={group} className="admin-nav__group">
            <p>{t(`admin.nav.${group}`)}</p>
            {items.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badge = navCounts[item.id] || 0;

              return (
                <Link
                  key={item.id}
                  to={sectionUrl(item.id)}
                  aria-current={active ? "page" : undefined}
                  onClick={(event) => {
                    closeOverlays();
                    if (active) event.preventDefault();
                  }}
                  className={active ? "is-active" : ""}
                >
                  <span>
                    <Icon size={16} aria-hidden="true" />
                    {t(SECTION_LABEL_KEYS[item.id])}
                  </span>
                  {badge > 0 && <em>{badge > 99 ? "99+" : badge}</em>}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="admin-app">
      {navOpen && (
        <div
          aria-hidden="true"
          className="admin-drawer-backdrop lg:hidden"
          onClick={() => setNavOpen(false)}
        />
      )}
      <aside id="admin-navigation" className={`admin-sidebar ${navOpen ? "is-open" : ""}`}>
        <div className="admin-brand">
          <strong>Diyor</strong>
          <span>{t("admin.page.title")}</span>
          <button ref={menuCloseButton} type="button" className="admin-icon-button admin-mobile-menu ml-auto"
            aria-label={t("admin.shell.closeMenu")} onClick={() => setNavOpen(false)}>
            <X size={18} />
          </button>
        </div>
        {nav}
        <div className="admin-account">
          <span className="admin-avatar" aria-hidden="true">{initial}</span>
          <div className="min-w-0">
            <strong>{displayName}</strong>
            <span className={roleBadgeClass(role)}>{roleLabel(role)}</span>
          </div>
          <Link to="/profile" className="admin-icon-button" aria-label={t("nav.profile")}>
            <Users size={16} />
          </Link>
          <button type="button" className="admin-icon-button" onClick={logout} aria-label={t("profile.logout")}>
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="admin-workspace" ref={workspace}>
        <header className="admin-header">
          <button
            type="button"
            className="admin-icon-button admin-mobile-menu"
            ref={menuButton}
            aria-label={t("admin.shell.openMenu")}
            aria-expanded={navOpen}
            aria-controls="admin-navigation"
            onClick={() => setNavOpen(true)}
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0">
            <p className="admin-crumbs">{t("admin.page.title")}</p>
            <h1>{t(SECTION_LABEL_KEYS[section] || "admin.page.title")}</h1>
          </div>
          <div className="admin-header__tools">
            <button type="button" className="admin-search" aria-label={t("admin.shell.searchLabel")}
              onClick={() => { setQueueOpen(false); setPaletteOpen(true); }}>
              <Search size={15} aria-hidden="true" />
              <span>{t("admin.shell.searchLabel")}</span>
              <kbd>Ctrl K</kbd>
            </button>
            {hasQueue && (
              <div className="relative">
                <button
                  type="button"
                  className="admin-icon-button"
                  ref={queueButton}
                  aria-label={t("admin.shell.queue")}
                  aria-controls={queueOpen ? "admin-queue" : undefined}
                  aria-expanded={queueOpen}
                  onClick={() => {
                    if (!queueOpen) refreshQueue();
                    setQueueOpen(!queueOpen);
                  }}
                >
                  <Bell size={16} />
                  {queue.length > 0 && <i />}
                </button>
                {queueOpen && (
                  <div className="admin-queue" id="admin-queue">
                    {queueLoading && !queueCounts ? (
                      <p role="status">{t("common.loading")}</p>
                    ) : queueError ? (
                      <button type="button" onClick={refreshQueue}>{t("admin.shell.retry")}</button>
                    ) : queue.length === 0 ? (
                      <p>{t("admin.dashboard.queueEmpty")}</p>
                    ) : (
                      queue.map(([id, count]) => (
                        <button key={id} type="button" onClick={() => goToSection(id)}>
                          {t(SECTION_LABEL_KEYS[id])}
                          <strong>{count}</strong>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="admin-main" ref={main}>
          <React.Suspense fallback={<p role="status" className="admin-panel p-4">{t("common.loading")}</p>}>
            {section === "dashboard" && isAdmin && (
              <AdminDashboard
                stats={stats}
                adStats={adStats}
                loading={statsLoading}
                error={statsError && (statsError.message || t("admin.page.statsError"))}
                onRetry={refreshStats}
                role={role}
                onGoToSection={goToSection}
              />
            )}

            {section === "analytics" && isAdmin && (
              <AdminAnalyticsSection token={token} />
            )}

            {section === "users" && isAdmin && (
              <AdminUsersSection token={token} currentUser={me} />
            )}

            {section === "listings" && isAdmin && (
              <AdminListingsSection token={token} />
            )}

            {section === "ads" && isAdmin && (
              <AdminAdsSection token={token} />
            )}

            {section === "moderation" && isSectionAllowed && (
              <ModerationListingsPanel token={token} role={role} embedded onQueueChanged={refreshQueue} />
            )}

            {section === "reports" && isSectionAllowed && <ModerationReports token={token} onQueueChanged={refreshQueue} />}

            {section === "finance" && (isSuperAdmin || isAccountant) && (
              <AdminFinancePanel
                token={token}
                currentUser={me}
                isSuperAdmin={isSuperAdmin}
              />
            )}

            {section === "roles" && isAdmin && <AdminRolesSection stats={stats} />}

            {section === "audit" && isAdmin && (
              <AdminAuditSection token={token} />
            )}

            {section === "settings" && isSuperAdmin && (
              <AdminSettingsSection token={token} />
            )}

            {section === "system" && isAdmin && <AdminSystemSection />}

            {section === "export" && canAccessAdminSection(role, "export") && (
              <AdminExportSection token={token} role={role} />
            )}

            {!isSectionAllowed && (
              <Navigate to={`/admin?section=${defaultSection}`} replace />
            )}
          </React.Suspense>
        </main>
      </div>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        sections={visibleSections.map((item) => ({
          id: item.id,
          labelKey: SECTION_LABEL_KEYS[item.id],
        }))}
        token={token}
        role={role}
        t={t}
        onOpen={setSection}
      />
    </div>
  );
}
