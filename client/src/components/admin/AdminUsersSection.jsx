import React from "react";
import { useSearchParams } from "react-router-dom";
import { Shield, Ban, Unlock, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { useAdminListParams } from "../../lib/useAdminListParams";
import { useI18n } from "../../i18n";
import {
  ROLES,
  getId,
  roleLabel,
  roleBadgeClass,
  canManageUser,
  formatRegistrationDevice,
} from "../../lib/adminUtils";
import UserDetailModal from "./UserDetailModal";

const PAGE_SIZE = 25;
const DEFAULT_FILTERS = {
  q: "",
  role: "all",
  status: "all",
  business: "all",
  sort: "created_desc",
};

const SORT_OPTION_KEYS = [
  { value: "created_desc", key: "admin.users.sortCreatedDesc" },
  { value: "created_asc", key: "admin.users.sortCreatedAsc" },
  { value: "balance_desc", key: "admin.users.sortBalanceDesc" },
  { value: "balance_asc", key: "admin.users.sortBalanceAsc" },
  { value: "role_asc", key: "admin.users.sortRoleAsc" },
  { value: "name_asc", key: "admin.users.sortNameAsc" },
];

export default function AdminUsersSection({ token, currentUser }) {
  const { t } = useI18n();
  const { filters, page, setFilter, setPage, reset } = useAdminListParams(DEFAULT_FILTERS);
  const { q: query, role: roleFilter, status: statusFilter, business: businessFilter, sort: sortKey } = filters;
  const [params, setParams] = useSearchParams();
  const selectedUserId = params.get("user");
  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const selectUser = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("user", id);
    else next.delete("user");
    setParams(next, { replace: !id, preventScrollReset: true });
  };

  const isSuperAdmin = currentUser?.role === "super_admin";
  const request = React.useCallback((signal) => api.adminUsers(token, {
    q: query.trim(),
    role: roleFilter,
    status: statusFilter,
    business: businessFilter,
    sort: sortKey,
    page,
    limit: PAGE_SIZE,
    signal,
  }), [token, query, roleFilter, statusFilter, businessFilter, sortKey, page]);

  const { data, error, loading, refreshing, refresh: loadUsers } = useAdminData(request, { delay: 250 });
  const users = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, data?.totalPages || 1);
  const hasFilters = Object.keys(DEFAULT_FILTERS).some((key) => filters[key] !== DEFAULT_FILTERS[key]);

  React.useEffect(() => {
    if (data && page > totalPages) setPage(totalPages, true);
  }, [data, page, totalPages, setPage]);

  const changeRole = async (user, nextRole) => {
    if (actionBusy || refreshing || !isSuperAdmin || !canManageUser(currentUser, user)) return;

    const ok = confirm(
      t("admin.userDetail.roleChangeConfirm", {
        email: user.email,
        role: roleLabel(nextRole),
      })
    );
    if (!ok) return;

    setActionBusy(true);
    setActionError("");
    setNotice("");
    try {
      await api.adminSetUserRole(token, getId(user), nextRole);
      setNotice(t("admin.shell.saved"));
      loadUsers();
    } catch (e) {
      setActionError(e.message || t("admin.users.roleChangeError"));
    } finally {
      setActionBusy(false);
    }
  };

  const toggleBlock = async (user) => {
    if (actionBusy || refreshing || !canManageUser(currentUser, user)) return;

    const userId = getId(user);
    const ok = confirm(
      user.isBlocked
        ? t("admin.users.unblockConfirm", { email: user.email })
        : t("admin.users.blockConfirm", { email: user.email })
    );
    if (!ok) return;

    setActionBusy(true);
    setActionError("");
    setNotice("");
    try {
      if (user.isBlocked) {
        await api.adminUnblockUser(token, userId);
      } else {
        await api.adminBlockUser(token, userId);
      }

      setNotice(t("admin.shell.saved"));
      loadUsers();
    } catch (e) {
      setActionError(e.message || t("admin.users.blockError"));
    } finally {
      setActionBusy(false);
    }
  };

  const handleUserUpdated = () => {
    loadUsers();
  };

  if (loading && !selectedUserId) {
    return (
      <div className="admin-panel p-4 md:p-5 space-y-4 animate-pulse">
        <div className="h-7 bg-mist-200 rounded w-48" />
        <div className="h-12 bg-mist-200 rounded-xl" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 bg-mist-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="admin-panel p-4 md:p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-sm text-sun-700 bg-sun-50 border border-sun-100 rounded-full px-3 py-1 mb-2">
              <Shield className="w-4 h-4" />
              {isSuperAdmin
                ? t("admin.users.badgeSuperAdmin")
                : t("admin.users.badgeAdmin")}
            </div>

            <h2 className="text-xl font-bold">{t("admin.sections.users")}</h2>
            <p className="text-sm text-ink-500 mt-1">
              {t("admin.users.hint")}
            </p>
          </div>

          <button
            type="button"
            onClick={loadUsers}
            disabled={refreshing}
            className="btn btn-secondary disabled:opacity-60"
          >
            {refreshing ? t("admin.users.refreshing") : t("admin.users.refresh")}
          </button>
        </div>

        {(error || actionError) && (
          <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3" role="alert">
            {actionError || error?.message || t("admin.users.loadError")}
          </div>
        )}

        {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

        <div className="rounded-2xl border bg-mist-50 p-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
          <input
            value={query}
            onChange={(e) => setFilter("q", e.target.value)}
            aria-label={t("admin.users.searchPlaceholder")}
            placeholder={t("admin.users.searchPlaceholder")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 xl:col-span-2"
          />

          <select
            value={roleFilter}
            onChange={(e) => setFilter("role", e.target.value)}
            aria-label={t("admin.users.allRoles")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          >
            <option value="all">{t("admin.users.allRoles")}</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </select>

          <select
            value={businessFilter}
            onChange={(e) => setFilter("business", e.target.value)}
            aria-label={t("admin.users.allAccounts")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          >
            <option value="all">{t("admin.users.allAccounts")}</option>
            <option value="company">{t("admin.users.accountBusiness")}</option>
            <option value="unverified">{t("admin.users.accountUnverified")}</option>
            <option value="verified">{t("admin.users.accountVerifiedBusiness")}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setFilter("status", e.target.value)}
            aria-label={t("admin.users.allStatuses")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          >
            <option value="all">{t("admin.users.allStatuses")}</option>
            <option value="active">{t("admin.users.statusActive")}</option>
            <option value="blocked">{t("admin.users.statusBlocked")}</option>
          </select>

          <select
            value={sortKey}
            onChange={(e) => setFilter("sort", e.target.value)}
            aria-label={t("admin.shell.sort")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          >
            {SORT_OPTION_KEYS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.key)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-ink-500">
          <div className="flex flex-wrap items-center gap-2">
            <span role="status">
              {refreshing ? t("admin.users.refreshing") : t("admin.users.shownOfTotal", { shown: users.length, total })}
            </span>
            {hasFilters && <button className="admin-button" type="button" onClick={reset}>{t("admin.shell.resetFilters")}</button>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || refreshing}
              onClick={() => setPage(page - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              {t("admin.users.back")}
            </button>
            <span>
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || refreshing}
              onClick={() => setPage(page + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40"
            >
              {t("admin.users.next")}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {users.length === 0 ? !refreshing && !error && (
          <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
            {t("admin.users.notFound")}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr className="border-b text-left text-ink-500">
                  <th className="py-3 px-3">{t("admin.users.colUser")}</th>
                  <th className="py-3 px-3">{t("admin.users.colContacts")}</th>
                  <th className="py-3 px-3">{t("admin.users.colType")}</th>
                  <th className="py-3 px-3">{t("admin.users.colRole")}</th>
                  <th className="py-3 px-3">{t("admin.users.colBalance")}</th>
                  <th className="py-3 px-3">{t("admin.users.colStatus")}</th>
                  {isSuperAdmin ? (
                    <th className="py-3 px-3">{t("admin.users.colDevice")}</th>
                  ) : null}
                  <th className="py-3 px-3">{t("admin.users.colDate")}</th>
                  <th className="py-3 px-3">{t("admin.users.colActions")}</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => {
                  const id = getId(user);
                  const role = user.role || "user";
                  const manageable = canManageUser(currentUser, user);

                  return (
                    <tr
                      key={id}
                      className="border-b last:border-b-0 hover:bg-mist-50"
                    >
                      <td className="py-3 px-3">
                        <button type="button" className="font-semibold text-left text-sun-700 hover:underline"
                          onClick={() => selectUser(id)}>
                          {user.sellerType === "company" && user.companyName
                            ? user.companyName
                            : user.name || t("admin.users.noName")}
                        </button>
                        <div className="text-xs text-ink-500">
                          {user.sellerType === "company" && user.companyName
                            ? user.name
                            : `ID: ${String(id).slice(0, 8)}...`}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div>{user.email}</div>
                        <div className="text-xs text-ink-500">
                          {user.phone || t("admin.users.noPhone")}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                        {user.sellerType === "company" ? (
                          <>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs border ${
                              user.businessVerified
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {user.businessVerified
                              ? t("admin.users.verified")
                              : t("admin.users.accountBusiness")}
                          </span>
                          {user.listingAutoBumpEnabled ? (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs border bg-sun-50 text-sun-700 border-sun/20">
                              {t("admin.users.autoBump")}
                            </span>
                          ) : null}
                          </>
                        ) : (
                          <span className="text-xs text-ink-400">{t("admin.users.private")}</span>
                        )}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-2">
                          <span
                            className={`inline-flex w-max px-2 py-0.5 text-xs rounded-full border ${roleBadgeClass(
                              role
                            )}`}
                          >
                            {roleLabel(role)}
                          </span>

                          {isSuperAdmin ? (
                            <select
                              value={role}
                              disabled={actionBusy || refreshing}
                              aria-label={t("admin.users.colRole")}
                              onChange={(e) => changeRole(user, e.target.value)}
                              className="h-9 rounded-lg border px-2 bg-white"
                            >
                              {ROLES.map((item) => (
                                <option key={item} value={item}>
                                  {roleLabel(item)}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-medium">
                        {Number(user.walletBalance || 0).toLocaleString("ru-RU")} TJS
                      </td>

                      <td className="py-3 px-3">
                        {user.isBlocked ? (
                          <span className="inline-flex px-2 py-0.5 text-xs rounded-full bg-red-50 text-red-700 border border-red-200">
                            {t("admin.users.statusBlocked")}
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 text-xs rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {t("admin.users.statusActiveShort")}
                          </span>
                        )}
                      </td>

                      {isSuperAdmin ? (
                        <td className="py-3 px-3 text-xs text-ink-600">
                          {formatRegistrationDevice(user)}
                        </td>
                      ) : null}

                      <td className="py-3 px-3 text-ink-500">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString("ru-RU")
                          : "—"}
                      </td>

                      <td className="py-3 px-3">
                        <button
                          type="button"
                          disabled={!manageable || actionBusy || refreshing}
                          onClick={() => toggleBlock(user)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border transition disabled:opacity-40 disabled:cursor-not-allowed ${
                            user.isBlocked
                              ? "hover:bg-emerald-50 text-emerald-700"
                              : "hover:bg-red-50 text-red-700"
                          }`}
                        >
                          {user.isBlocked ? (
                            <>
                              <Unlock size={16} />
                              {t("admin.users.unblock")}
                            </>
                          ) : (
                            <>
                              <Ban size={16} />
                              {t("admin.users.block")}
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedUserId && (
        <UserDetailModal
          token={token}
          key={selectedUserId}
          userId={selectedUserId}
          currentUser={currentUser}
          onClose={() => selectUser(null)}
          onUserUpdated={handleUserUpdated}
        />
      )}
    </>
  );
}
