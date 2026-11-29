import React from "react";
import { Users, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { useAdminListParams } from "../../lib/useAdminListParams";
import { getId, roleLabel, roleBadgeClass } from "../../lib/adminUtils";
import { useI18n } from "../../i18n";
import UserDetailModal from "./UserDetailModal";

const PAGE_SIZE = 25;

const DEFAULT_FILTERS = { walletQuery: "", walletSort: "balance_desc" };

export default function AdminFinanceUsersSection({ token, currentUser }) {
  const { t } = useI18n();
  const { filters, page, setFilter, setPage, reset } = useAdminListParams(DEFAULT_FILTERS, "walletPage");
  const { walletQuery: query, walletSort: sortKey } = filters;
  const [selectedUserId, setSelectedUserId] = React.useState(null);

  const SORT_OPTIONS = [
    { value: "balance_desc", label: t("admin.finance.users.sortBalanceDesc") },
    { value: "balance_asc", label: t("admin.finance.users.sortBalanceAsc") },
    { value: "created_desc", label: t("admin.finance.users.sortCreatedDesc") },
    { value: "name_asc", label: t("admin.finance.users.sortNameAsc") },
  ];

  const request = React.useCallback((signal) => api.adminUsers(token, {
    q: query.trim(), sort: sortKey, page, limit: PAGE_SIZE, signal,
  }), [token, query, sortKey, page]);

  const { data, loading, refreshing, error, refresh: loadUsers } = useAdminData(request, { delay: 250 });
  const users = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, data?.totalPages || 1);

  if (loading) {
    return (
      <div className="admin-panel p-4 space-y-4 animate-pulse">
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
      <div className="admin-panel p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-100 rounded-full px-3 py-1 mb-2">
              <Users className="w-4 h-4" />
              {t("admin.finance.users.badge")}
            </div>
            <p className="text-sm text-ink-500">
              {t("admin.finance.users.subtitle")}
            </p>
          </div>

          <button
            type="button"
            onClick={loadUsers}
            disabled={refreshing}
            className="btn btn-secondary disabled:opacity-60"
          >
            {refreshing ? t("admin.common.refreshing") : t("admin.common.refresh")}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3" role="alert">
            {error.message || t("admin.finance.users.loadError")}
          </div>
        )}

        <div className="rounded-2xl border bg-mist-50 p-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={query}
            onChange={(e) => setFilter("walletQuery", e.target.value, true)}
            aria-label={t("admin.finance.users.searchPlaceholder")}
            placeholder={t("admin.finance.users.searchPlaceholder")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 md:col-span-2"
          />

          <select
            value={sortKey}
            onChange={(e) => setFilter("walletSort", e.target.value)}
            aria-label={t("admin.shell.sort")}
            className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-ink-500">
          <div className="flex flex-wrap items-center gap-2">
            <span role="status">{refreshing ? t("admin.common.refreshing") : t("admin.pagination.shownOf", { shown: users.length, total })}</span>
            {(query || sortKey !== DEFAULT_FILTERS.walletSort) && (
              <button type="button" className="admin-button" onClick={reset}>{t("admin.shell.resetFilters")}</button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || refreshing}
              onClick={() => setPage(page - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              {t("admin.pagination.back")}
            </button>
            <span>
              {t("admin.pagination.pageOf", { page, totalPages })}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || refreshing}
              onClick={() => setPage(page + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40"
            >
              {t("admin.pagination.next")}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {users.length === 0 ? !refreshing && !error && (
          <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
            {t("admin.finance.users.empty")}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr className="border-b text-left text-ink-500">
                  <th className="py-3 px-3">{t("admin.finance.col.user")}</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">{t("admin.finance.users.colRole")}</th>
                  <th className="py-3 px-3">{t("admin.finance.users.colBalance")}</th>
                  <th className="py-3 px-3">{t("admin.finance.col.status")}</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => {
                  const id = getId(user);
                  const role = user.role || "user";

                  return (
                    <tr
                      key={id}
                      className="border-b last:border-b-0 hover:bg-mist-50"
                    >
                      <td className="py-3 px-3">
                        <button type="button" className="font-semibold text-left text-sun-700 hover:underline"
                          onClick={() => setSelectedUserId(id)}>
                          {user.name || t("admin.finance.users.noName")}
                        </button>
                      </td>
                      <td className="py-3 px-3">{user.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 text-xs rounded-full border ${roleBadgeClass(
                            role
                          )}`}
                        >
                          {roleLabel(role)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {Number(user.walletBalance || 0).toLocaleString("ru-RU")} TJS
                      </td>
                      <td className="py-3 px-3">
                        {user.isBlocked ? (
                          <span className="inline-flex px-2 py-0.5 text-xs rounded-full bg-red-50 text-red-700 border border-red-200">
                            {t("admin.finance.users.blocked")}
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 text-xs rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {t("admin.finance.users.active")}
                          </span>
                        )}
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
          userId={selectedUserId}
          currentUser={currentUser}
          readOnly
          onClose={() => setSelectedUserId(null)}
        />
      )}
    </>
  );
}
