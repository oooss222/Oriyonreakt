import React from "react";
import { Link } from "react-router-dom";
import { Flag, ExternalLink, Trash2, Ban } from "lucide-react";
import { api } from "../lib/api";
import { REPORT_REASON_LABELS } from "../data/reportReasons";
import { subscribeModerationQueue } from "../lib/moderationSocket";
import { useI18n } from "../i18n";
import { useAdminData } from "../lib/useAdminData";
import { useAdminListParams } from "../lib/useAdminListParams";
import AdminPagination from "./admin/AdminPagination";

const PAGE_SIZE = 24;
const DEFAULT_FILTERS = { reportStatus: "pending" };
const STATUSES = ["pending", "reviewed", "dismissed"];

export default function ModerationReports({ token, onQueueChanged }) {
  const { t, lang } = useI18n();
  const numberLocale = lang === "en" ? "en-US" : lang === "tg" ? "tg-TJ" : "ru-RU";
  const { filters, page, setFilter, setPage } = useAdminListParams(DEFAULT_FILTERS);
  const status = STATUSES.includes(filters.reportStatus) ? filters.reportStatus : "pending";
  const [actionLoadingId, setActionLoadingId] = React.useState("");
  const [actionError, setActionError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const request = React.useCallback((signal) => api.moderationReports(token, status, {
    grouped: status === "pending",
    limit: PAGE_SIZE + 1,
    offset: (page - 1) * PAGE_SIZE,
    signal,
  }), [token, status, page]);
  const { data, error, refreshing, refresh: load } = useAdminData(request);
  const rows = data?.slice(0, PAGE_SIZE) || [];
  const busy = Boolean(actionLoadingId) || refreshing;

  React.useEffect(() => subscribeModerationQueue(load), [load]);

  const changeReport = async (item, operation) => {
    if (busy) return;
    if (operation === "deleteListing" && !confirm(t("admin.shell.confirmDeleteReportedListing", {
      title: item.listingTitle || t("admin.listings.untitled"),
      id: item.listingId,
    }))) return;
    if (operation === "blockOwner" && !confirm(t("admin.reports.blockOwnerConfirm", {
      owner: item.listingOwnerName || item.listingOwnerId,
    }))) return;

    setActionLoadingId(item.id);
    setActionError("");
    setNotice("");
    try {
      if (operation === "review") await api.moderationReviewReport(token, item.id);
      else if (operation === "dismiss") await api.moderationDismissReport(token, item.id);
      else if (operation === "deleteListing") await api.moderationReportDeleteListing(token, item.id);
      else await api.moderationReportBlockOwner(token, item.id);

      setNotice(t("admin.shell.saved"));
      load();
      onQueueChanged?.();
    } catch (e) {
      setActionError(e.status === 409 ? t("admin.shell.conflict") : e.message || t(`admin.reports.${operation}Error`));
      if (e.status === 409 || e.status === 404) load();
    } finally {
      setActionLoadingId("");
    }
  };

  const statusLabel = {
    pending: t("admin.reports.statusPending"),
    reviewed: t("admin.reports.statusReviewed"),
    dismissed: t("admin.reports.statusDismissed"),
  };

  return (
    <div className="rounded-2xl border bg-white p-4 md:p-5 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 rounded-full px-3 py-1 mb-2">
            <Flag className="w-4 h-4" />
            {t("admin.reports.badge")}
          </div>

          <h2 className="text-xl font-bold">{t("admin.reports.title")}</h2>

          <p className="text-sm text-ink-500 mt-1">
            {t("admin.reports.subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="px-4 py-2 rounded-xl border hover:bg-mist-50 disabled:opacity-60"
        >
          {refreshing ? t("admin.reports.refreshing") : t("admin.reports.refresh")}
        </button>
      </div>

      {(error || actionError) && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {actionError || error.message || t("admin.reports.loadError")}
        </div>
      )}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

      <div className="flex flex-wrap gap-2">
        {["pending", "reviewed", "dismissed"].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => setFilter("reportStatus", value)}
            className={`px-4 py-2 rounded-xl border text-sm font-medium transition ${
              status === value
                ? "bg-ink-900 text-white border-ink-900"
                : "bg-white text-ink-700 hover:bg-mist-50"
            }`}
          >
            {statusLabel[value]}
          </button>
        ))}
      </div>

      <AdminPagination page={page} setPage={setPage} hasNext={data?.length > PAGE_SIZE} busy={refreshing} />

      {rows.length === 0 ? !error && (
        <div role="status" className="rounded-2xl border border-dashed border-mist-200 p-8 text-center text-ink-500">
          {t(refreshing ? "admin.reports.loading" : "admin.reports.empty")}
        </div>
      ) : status === "pending" ? (
        <div className="space-y-4">
          {rows.map((group) => {
            const primary = group.reports?.[0];
            if (!primary) return null;

            return (
              <div
                key={group.listingId}
                className={`rounded-2xl border p-4 space-y-3 ${
                  group.highPriority
                    ? "border-red-300 bg-red-50/40"
                    : "border-mist-200 bg-white"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-semibold text-ink-900">
                        {group.listingTitle || t("admin.listings.untitled")}
                      </div>
                      <span className="inline-flex px-2 py-0.5 text-xs rounded-full border bg-red-100 text-red-700 border-red-200">
                        {t("admin.reports.reportCount", { count: group.reportCount })}
                      </span>
                      {group.highPriority && (
                        <span className="inline-flex px-2 py-0.5 text-xs rounded-full border bg-red-600 text-white border-red-600">
                          {t("admin.reports.priority")}
                        </span>
                      )}
                    </div>

                    {group.listingOwnerName && (
                      <div className="text-sm text-ink-500">
                        {t("admin.reports.sellerLabel")}: {group.listingOwnerName}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1 mt-2">
                      {(group.reasons || []).map((reason, idx) => (
                        <span
                          key={`${group.listingId}-${reason}-${idx}`}
                          className="inline-flex px-2 py-0.5 text-[11px] rounded-full border bg-white text-ink-700"
                        >
                          {REPORT_REASON_LABELS[reason] || reason}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Link
                      to={`/ad/${group.listingId}`}
                      className="btn py-2 rounded-xl"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {t("admin.reports.open")}
                    </Link>

                    <button
                      type="button"
                      className="btn py-2 rounded-xl disabled:opacity-60 text-red-700 border-red-200 hover:bg-red-50"
                      disabled={busy}
                      onClick={() => changeReport(primary, "deleteListing")}
                    >
                      <Trash2 className="w-4 h-4" />
                      {t("admin.reports.deleteListing")}
                    </button>

                    {group.listingOwnerId && (
                      <button
                        type="button"
                        className="btn py-2 rounded-xl disabled:opacity-60 text-red-700 border-red-200 hover:bg-red-50"
                        disabled={busy}
                        onClick={() => changeReport(primary, "blockOwner")}
                      >
                        <Ban className="w-4 h-4" />
                        {t("admin.reports.block")}
                      </button>
                    )}

                  </div>
                </div>

                <div className="space-y-2 border-t pt-3">
                  {group.reports.map((item) => (
                    <div key={item.id} className="rounded-xl bg-mist-50 p-3 text-sm">
                      <div className="font-medium">
                        {REPORT_REASON_LABELS[item.reason] || item.reason}
                      </div>
                      <div className="text-ink-500">
                        {item.reporterName || t("admin.reports.userFallback")} ·{" "}
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString(numberLocale)
                          : ""}
                      </div>
                      {item.details && (
                        <p className="text-ink-700 mt-1">{item.details}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className="btn btn-primary py-1.5" disabled={busy}
                          onClick={() => changeReport(item, "review")}>
                          {t("admin.reports.reviewed")}
                        </button>
                        <button type="button" className="btn py-1.5" disabled={busy}
                          onClick={() => changeReport(item, "dismiss")}>
                          {t("admin.reports.dismiss")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-mist-200 p-4 space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="font-semibold text-ink-900">
                    {REPORT_REASON_LABELS[item.reason] || item.reason}
                  </div>

                  <div className="text-sm text-ink-600">
                    {t("admin.reports.listingLabel")}:{" "}
                    <Link
                      to={`/ad/${item.listingId}`}
                      className="text-sun hover:text-sun-600 font-medium"
                    >
                      {item.listingTitle || t("admin.listings.untitled")}
                    </Link>
                  </div>

                  <div className="text-sm text-ink-500">
                    {t("admin.reports.fromLabel")}: {item.reporterName || t("admin.reports.userFallback")} ·{" "}
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString(numberLocale)
                      : ""}
                  </div>

                  {item.listingOwnerName && (
                    <div className="text-sm text-ink-500">
                      {t("admin.reports.sellerLabel")}: {item.listingOwnerName}
                    </div>
                  )}

                  {item.details && (
                    <p className="text-sm text-ink-700 bg-mist-50 rounded-xl p-3 mt-2">
                      {item.details}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    to={`/ad/${item.listingId}`}
                    className="btn py-2 rounded-xl"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {t("admin.reports.open")}
                  </Link>


                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
