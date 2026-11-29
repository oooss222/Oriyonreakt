import React from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { useAdminListParams } from "../../lib/useAdminListParams";
import AdminPagination from "./AdminPagination";
import { getAuditActionLabels } from "../../lib/adminUtils";
import { useI18n } from "../../i18n";

const PAGE_SIZE = 50;
const DEFAULT_FILTERS = { action: "" };

function formatDetails(item, t, numberLocale) {
  const details = item.details || {};
  const parts = [];

  if (details.email) parts.push(details.email);
  if (details.title) parts.push(t("admin.audit.detailTitle", { title: details.title }));
  if (details.status) parts.push(t("admin.audit.detailStatus", { status: details.status }));
  if (details.role) parts.push(t("admin.audit.detailRole", { role: details.role }));
  if (details.amount !== undefined) {
    parts.push(`${Number(details.amount).toLocaleString(numberLocale)} TJS`);
  }
  if (details.reason) parts.push(details.reason);
  if (details.ownerEmail) parts.push(t("admin.audit.detailSeller", { email: details.ownerEmail }));

  return parts.join(" · ") || "—";
}

export default function AdminAuditSection({ token }) {
  const { t, lang } = useI18n();
  const numberLocale = lang === "en" ? "en-US" : lang === "tg" ? "tg-TJ" : "ru-RU";
  const { filters, page, setFilter, setPage } = useAdminListParams(DEFAULT_FILTERS);
  const { action: actionFilter } = filters;

  const actionLabels = getAuditActionLabels();
  const ACTION_FILTER_OPTIONS = [
    { value: "", label: t("admin.audit.allActions") },
    ...Object.entries(actionLabels).map(([value, label]) => ({
      value,
      label,
    })),
  ];

  const request = React.useCallback((signal) => api.adminAuditLog(token, {
    action: actionFilter, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE, signal,
  }), [token, actionFilter, page]);
  const { data, loading, refreshing, error, refresh: load } = useAdminData(request);
  const items = data?.slice(0, PAGE_SIZE) || [];

  if (loading) {
    return (
      <div className="admin-panel p-5 animate-pulse h-48" />
    );
  }

  return (
    <div className="admin-panel p-4 md:p-5 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{t("admin.audit.title")}</h2>
          <p className="text-sm text-ink-500 mt-1">
            {t("admin.audit.subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="btn btn-secondary disabled:opacity-60"
        >
          {refreshing ? t("admin.common.refreshing") : t("admin.common.refresh")}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3" role="alert">
          {error.message || t("admin.audit.loadError")}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <select
          value={actionFilter}
          aria-label={t("admin.audit.allActions")}
          onChange={(e) => setFilter("action", e.target.value)}
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 max-w-md"
        >
          {ACTION_FILTER_OPTIONS.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <AdminPagination page={page} setPage={setPage} hasNext={data?.length > PAGE_SIZE} busy={refreshing} />
      </div>

      {items.length === 0 ? !error && (
        <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
          {t(refreshing ? "admin.common.refreshing" : "admin.audit.empty")}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr className="border-b text-left text-ink-500">
                <th className="py-3 px-3">{t("admin.finance.col.when")}</th>
                <th className="py-3 px-3">{t("admin.finance.col.who")}</th>
                <th className="py-3 px-3">{t("admin.finance.col.action")}</th>
                <th className="py-3 px-3">{t("admin.finance.col.details")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="py-3 px-3 text-ink-500 whitespace-nowrap">
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString(numberLocale)
                      : "—"}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium">{item.actorName || "—"}</div>
                    <div className="text-xs text-ink-500">{item.actorEmail}</div>
                  </td>
                  <td className="py-3 px-3">
                    {actionLabels[item.action] || item.action}
                  </td>
                  <td className="py-3 px-3 text-ink-600">
                    {formatDetails(item, t, numberLocale)}
                    {item.targetId && item.targetType === "user" && (
                      <Link className="mt-1 block text-sun-700 underline"
                        to={`/admin?section=users&user=${encodeURIComponent(item.targetId)}`}>
                        {t("admin.sections.users")} · {item.targetId.slice(0, 8)}
                      </Link>
                    )}
                    {item.targetId && item.targetType === "listing" && item.action !== "listing.delete" && (
                      <Link className="mt-1 block text-sun-700 underline"
                        to={`/admin?section=listings&q=${encodeURIComponent(item.targetId)}`}>
                        {t("admin.sections.listings")} · {item.targetId.slice(0, 8)}
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
