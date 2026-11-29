import React from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, X } from "lucide-react";
import { api } from "../../lib/api";
import { useI18n } from "../../i18n";
import { canAccessAdmin, getId } from "../../lib/adminUtils";
import { getListingThumb } from "../../lib/media";
import { formatPrice } from "../../lib/format";
import { useAdminData } from "../../lib/useAdminData";
import { useAdminListParams } from "../../lib/useAdminListParams";
import AdminSheetDialog from "./AdminSheetDialog";
import AdminPagination from "./AdminPagination";
import ListingGridSkeleton from "../ListingGridSkeleton";
import ModerationReports from "../ModerationReports";
import ModerationStatsPanel from "./ModerationStatsPanel";
import { subscribeModerationQueue } from "../../lib/moderationSocket";

const PAGE_SIZE = 24;
const DEFAULT_FILTERS = { q: "", status: "pending" };
const STATUSES = ["pending", "approved", "rejected"];

export default function ModerationListingsPanel({ token, role, embedded = false, onQueueChanged }) {
  const { t } = useI18n();
  const [panelMode, setPanelMode] = React.useState("listings");
  const { filters, page, setFilter, setPage } = useAdminListParams(DEFAULT_FILTERS);
  const { q: query, status: requestedStatus } = filters;
  const status = STATUSES.includes(requestedStatus) ? requestedStatus : "pending";
  const [rejectTarget, setRejectTarget] = React.useState(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [rejectError, setRejectError] = React.useState("");
  const [actionLoadingId, setActionLoadingId] = React.useState("");
  const [actionError, setActionError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const request = React.useCallback((signal) => api.moderationListings(token, status, {
    q: query.trim(),
    limit: PAGE_SIZE + 1,
    offset: (page - 1) * PAGE_SIZE,
    signal,
  }), [token, status, query, page]);
  const enabled = panelMode === "listings";
  const { data, loading, refreshing, error, refresh } = useAdminData(request, { delay: 250, enabled });
  const items = data?.slice(0, PAGE_SIZE) || [];

  React.useEffect(() => {
    if (enabled) return subscribeModerationQueue(refresh);
  }, [enabled, refresh]);

  const closeReject = () => {
    if (actionLoadingId) return;
    setRejectTarget(null);
    setRejectReason("");
    setRejectError("");
  };

  const changeListing = async (ad, operation) => {
    if (actionLoadingId || (refreshing && !rejectTarget)) return;
    const id = getId(ad);
    const rejecting = operation === "reject" || operation === "rejectAppeal";
    const reason = rejectReason.trim();
    if (rejecting && reason.length < 5) {
      setRejectError(t("admin.moderation.reasonTooShort"));
      return;
    }
    if (operation === "delete" && !confirm(t("admin.shell.confirmDeleteListing", {
      title: ad.title || t("admin.listings.untitled"),
      id,
    }))) return;
    if (operation === "approve" && !confirm(t("admin.moderation.approveConfirm"))) return;
    if (operation === "approveAppeal" && !confirm(t("admin.moderation.approveAppealConfirm"))) return;

    setActionLoadingId(id);
    setActionError("");
    setRejectError("");
    setNotice("");
    try {
      if (operation === "delete") await api.adminDeleteListing(token, id);
      else if (operation === "approve") await api.moderationApproveListing(token, id);
      else if (operation === "approveAppeal") await api.moderationApproveAppeal(token, id);
      else if (operation === "reject") await api.moderationRejectListing(token, id, reason);
      else await api.moderationRejectAppeal(token, id, reason);

      setRejectTarget(null);
      setRejectReason("");
      setNotice(t("admin.shell.saved"));
      refresh();
      onQueueChanged?.();
    } catch (e) {
      const message = e.status === 409 ? t("admin.shell.conflict") : e.message;
      const setMessage = rejecting ? setRejectError : setActionError;
      setMessage(message || t(`admin.moderation.${operation}Error`));
      if (e.status === 409 || e.status === 404) refresh();
    } finally {
      setActionLoadingId("");
    }
  };

  const statusLabel = {
    pending: t("admin.moderation.statusPending"),
    approved: t("admin.moderation.statusApproved"),
    rejected: t("admin.moderation.statusRejected"),
  };

  const statusBadgeClass = {
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
  };

  const modeSwitch = (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => setPanelMode("listings")}
        className={`chip ${panelMode === "listings" ? "chip-active" : ""}`}
      >
        {t("admin.sections.listings")}
      </button>
      <button
        type="button"
        onClick={() => setPanelMode("reports")}
        className={`chip ${panelMode === "reports" ? "chip-active" : ""}`}
      >
        {t("admin.sections.reports")}
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        {!embedded && modeSwitch}

        {panelMode === "reports" ? (
          <ModerationReports token={token} />
        ) : (
          <div className="admin-panel p-4 md:p-5">
            <ListingGridSkeleton count={6} wide />
          </div>
        )}
      </div>
    );
  }

  if (panelMode === "reports") {
    return (
      <div className="space-y-4">
        {!embedded && modeSwitch}
        <ModerationReports token={token} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!embedded && modeSwitch}

      <ModerationStatsPanel token={token} />

      <div className="admin-panel p-4 md:p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-sm text-sun-700 bg-sun-50 border border-sun-100 rounded-full px-3 py-1 mb-2">
              <ClipboardCheck className="w-4 h-4" />
              {t("admin.moderation.badge")}
            </div>

            <h2 className="text-xl font-bold">{t("admin.moderation.title")}</h2>

            <p className="text-sm text-ink-500 mt-1">
              {t("admin.moderation.hint")}
            </p>
          </div>

          <button
            onClick={refresh}
            disabled={refreshing}
            className="btn btn-secondary disabled:opacity-60"
          >
            {refreshing ? t("admin.users.refreshing") : t("admin.users.refresh")}
          </button>
        </div>

        {(error || actionError) && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
            {actionError || error.message || t("admin.moderation.loadError")}
          </div>
        )}
        {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

        <div className="flex flex-wrap gap-2" aria-label={t("admin.moderation.statusLabel")} role="group">
          {STATUSES.map((value) => (
            <button key={value} type="button" aria-pressed={status === value}
              onClick={() => setFilter("status", value)}
              className={`px-4 py-2 rounded-xl border text-sm font-semibold ${status === value
                ? "bg-ink-900 text-white border-ink-900"
                : "bg-white text-ink-700 hover:bg-mist-50"}`}>
              {statusLabel[value]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={query}
            onChange={(event) => setFilter("q", event.target.value)}
            placeholder={t("admin.moderation.searchPlaceholder")}
            aria-label={t("admin.moderation.searchPlaceholder")}
            className="h-11 min-w-0 flex-1 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
          />
          {query && <button type="button" className="admin-button" onClick={() => setFilter("q", "")}>{t("admin.shell.resetFilters")}</button>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-ink-500">
            {refreshing ? t("admin.users.refreshing") : t("admin.listings.shown", { count: items.length })}
          </p>
          <AdminPagination page={page} setPage={setPage} hasNext={data?.length > PAGE_SIZE} busy={refreshing} />
        </div>

        {items.length === 0 ? !error && !refreshing && (
          <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
            {t("admin.listings.notFound")}
          </div>
        ) : (
          <div className="grid gap-4">
            {items.map((ad) => {
              const id = getId(ad);
              const img = getListingThumb(ad);
              const isBusy = Boolean(actionLoadingId) || refreshing;

              return (
                <article
                  key={id}
                  className="admin-panel p-3 md:p-4 grid grid-cols-1 md:grid-cols-[160px_1fr_auto] gap-4 hover:shadow-md transition"
                >
                  <Link
                    to={`/ad/${id}`}
                    onClick={() =>
                      sessionStorage.setItem("ad_preview", JSON.stringify(ad))
                    }
                    className="block"
                  >
                    <img
                      src={img}
                      alt={ad.title || t("admin.listings.untitledAlt")}
                      className="w-full md:w-40 h-36 md:h-28 rounded-xl object-cover bg-mist-100"
                      loading="lazy"
                    />
                  </Link>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`inline-flex px-2 py-0.5 text-xs rounded-full border ${
                          statusBadgeClass[ad.status || status]
                        }`}
                      >
                        {statusLabel[ad.status || status] || ad.status}
                      </span>

                      <span className="text-xs text-ink-500">
                        ID: {String(id).slice(0, 8)}...
                      </span>

                      {ad.ownerTrustLevel === "trusted" && (
                        <span className="inline-flex px-2 py-0.5 text-xs rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
                          {t("admin.moderation.trusted")}
                        </span>
                      )}

                      {Number(ad.reportCount || 0) > 0 && (
                        <span className="inline-flex px-2 py-0.5 text-xs rounded-full border bg-red-50 text-red-700 border-red-200">
                          {t("admin.moderation.reportsCount", { count: ad.reportCount })}
                        </span>
                      )}

                      {ad.appealStatus === "pending" && (
                        <span className="inline-flex px-2 py-0.5 text-xs rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200">
                          {t("admin.moderation.appeal")}
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/ad/${id}`}
                      onClick={() =>
                        sessionStorage.setItem("ad_preview", JSON.stringify(ad))
                      }
                      className="font-semibold text-ink-900 hover:text-sun line-clamp-2"
                    >
                      {ad.title || t("admin.listings.untitled")}
                    </Link>

                    <div className="text-sm text-ink-500 mt-1">
                      {ad.location || t("admin.moderation.noLocation")} · {ad.cat || "—"}
                      {ad.subcategory ? ` · ${ad.subcategory}` : ""}
                    </div>

                    <div className="text-sm font-bold mt-1">
                      {formatPrice(ad.price, { emptyLabel: "—" })}
                    </div>

                    {ad.description && (
                      <p className="text-sm text-ink-600 mt-2 line-clamp-2">
                        {ad.description}
                      </p>
                    )}

                    {Array.isArray(ad.moderationFlags) && ad.moderationFlags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {ad.moderationFlags.map((flag) => (
                          <span
                            key={`${id}-${flag.code}`}
                            className="inline-flex px-2 py-0.5 text-[11px] rounded-full border bg-amber-50 text-amber-800 border-amber-200"
                          >
                            {flag.message}
                          </span>
                        ))}
                      </div>
                    )}

                    {Array.isArray(ad.contentDiff) && ad.contentDiff.length > 0 && (
                      <div className="mt-3 rounded-xl border bg-mist-50 p-3 text-xs space-y-1">
                        <div className="font-semibold text-ink-700">{t("admin.moderation.changes")}</div>
                        {ad.contentDiff.map((change) => (
                          <div key={`${id}-${change.field}`} className="text-ink-600">
                            <b>{change.label}:</b> {change.before} → {change.after}
                          </div>
                        ))}
                      </div>
                    )}

                    {ad.appealText && (
                      <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900">
                        <b>{t("admin.moderation.appeal")}:</b> {ad.appealText}
                      </div>
                    )}

                    {ad.autoModerationReason && (
                      <div className="mt-2 text-xs text-ink-500">
                        {t("admin.moderation.autoCheck")}: {ad.autoModerationReason}
                      </div>
                    )}

                    {ad.rejectionReason && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-red-50 text-red-700 p-3 text-sm">
                        <b>{t("admin.moderation.rejectionReasonLabel")}:</b> {ad.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap md:flex-col gap-2 md:min-w-36">
                    <Link
                      to={`/ad/${id}`}
                      onClick={() =>
                        sessionStorage.setItem("ad_preview", JSON.stringify(ad))
                      }
                      className="inline-flex justify-center px-3 py-2 rounded-lg border hover:bg-mist-50"
                    >
                      {t("admin.listings.open")}
                    </Link>

                    {status === "pending" && (
                      <>
                        {ad.appealStatus === "pending" ? (
                          <>
                            <button
                              onClick={() => changeListing(ad, "approveAppeal")}
                              disabled={isBusy}
                              className="inline-flex justify-center px-3 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60"
                            >
                              {t("admin.moderation.approveAppeal")}
                            </button>

                            <button
                              onClick={() => setRejectTarget({ item: ad, kind: "appeal" })}
                              disabled={isBusy}
                              className="inline-flex justify-center px-3 py-2 rounded-lg border text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                            >
                              {t("admin.moderation.rejectAppeal")}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => changeListing(ad, "approve")}
                              disabled={isBusy}
                              className="inline-flex justify-center px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              {isBusy ? "..." : t("admin.moderation.approve")}
                            </button>

                            <button
                              onClick={() => setRejectTarget({ item: ad, kind: "listing" })}
                              disabled={isBusy}
                              className="inline-flex justify-center px-3 py-2 rounded-lg border text-red-600 hover:bg-red-50 disabled:opacity-60"
                            >
                              {t("admin.moderation.reject")}
                            </button>
                          </>
                        )}
                      </>
                    )}

                    {canAccessAdmin(role) && <button
                      onClick={() => changeListing(ad, "delete")}
                      disabled={isBusy}
                      className="inline-flex justify-center px-3 py-2 rounded-lg border text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {t("admin.listings.delete")}
                    </button>}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {rejectTarget && (
          <AdminSheetDialog labelId="moderation-reject-modal-title" onClose={closeReject}>
              <div className="sheet__handle sm:hidden" aria-hidden="true" />

              <div className="sheet__header">
                <div className="min-w-0">
                  <h3 id="moderation-reject-modal-title" className="text-lg font-bold text-ink">
                    {rejectTarget.kind === "appeal"
                      ? t("admin.moderation.rejectAppealModalTitle")
                      : t("admin.moderation.rejectModalTitle")}
                  </h3>
                  <p className="mt-1 text-sm text-ink-500">
                    {rejectTarget.kind === "appeal"
                      ? t("admin.moderation.rejectAppealModalHint")
                      : t("admin.moderation.rejectModalHint")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeReject}
                  className="btn-ghost p-2"
                  aria-label={t("common.close")}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="sheet__body space-y-3 pb-3">
                <div className="panel p-3">
                  <div className="text-sm font-semibold">
                    {rejectTarget.item.title || t("admin.listings.untitled")}
                  </div>
                  <div className="mt-1 text-xs text-ink-500">
                    ID: {String(getId(rejectTarget.item)).slice(0, 8)}...
                  </div>
                </div>

                <label className="field">
                  <span className="field__label">{t("admin.moderation.rejectReasonLabel")}</span>
                  <textarea
                    autoFocus
                    aria-invalid={Boolean(rejectError)}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    rows={5}
                    placeholder={t("admin.moderation.rejectReasonPlaceholder")}
                    className="input w-full resize-y"
                  />
                </label>

                <div className="text-xs text-ink-500">
                  {t("admin.moderation.reasonMinLength", { count: rejectReason.trim().length })}
                </div>
              </div>

              {rejectError && <p role="alert" className="px-4 pb-2 text-sm text-red-700">{rejectError}</p>}
              <div className="sheet__footer sm:justify-end">
                <button
                  type="button"
                  onClick={closeReject}
                  className="btn btn-secondary"
                >
                  {t("common.cancel")}
                </button>

                <button
                  type="button"
                  onClick={() => changeListing(rejectTarget.item, rejectTarget.kind === "appeal" ? "rejectAppeal" : "reject")}
                  disabled={
                    rejectReason.trim().length < 5 ||
                    actionLoadingId === getId(rejectTarget.item)
                  }
                  className="btn btn-danger disabled:opacity-60"
                >
                  {actionLoadingId === getId(rejectTarget.item)
                    ? t("admin.moderation.rejecting")
                    : t("admin.moderation.reject")}
                </button>
              </div>
          </AdminSheetDialog>
        )}
      </div>
    </div>
  );
}
