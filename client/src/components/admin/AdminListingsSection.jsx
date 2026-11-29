import React from "react";
import { Link } from "react-router-dom";
import { FileText, Trash2, Archive, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { useAdminListParams } from "../../lib/useAdminListParams";
import { useI18n } from "../../i18n";
import { getId } from "../../lib/adminUtils";
import { getListingThumb } from "../../lib/media";
import { formatPrice } from "../../lib/format";
import { HOME_CATEGORIES } from "../../data/categories";
import StatusBadge from "./StatusBadge";

const PAGE_SIZE = 25;

function CatalogImport({ token, onImported }) {
  const { t } = useI18n();
  const [url, setUrl] = React.useState("");
  const [cat, setCat] = React.useState("phones");
  const [preview, setPreview] = React.useState(null);
  const [result, setResult] = React.useState(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState("");

  const check = async () => {
    if (busy || !url.trim()) return;
    try {
      setBusy("preview");
      setError("");
      setResult(null);
      setPreview(await api.adminImportPreview(token, url.trim()));
    } catch (e) {
      setPreview(null);
      setError(e.message || t("admin.listings.loadError"));
    } finally {
      setBusy("");
    }
  };

  const run = async () => {
    if (busy || !url.trim()) return;
    if (!confirm(t("admin.shell.confirmImport", { url: url.trim() }))) return;
    try {
      setBusy("import");
      setError("");
      setResult(null);
      const data = await api.adminImportCatalog(token, url.trim(), cat);
      setResult(data);
      setPreview(data);
      if (onImported) onImported();
    } catch (e) {
      setError(e.message || t("admin.listings.loadError"));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="rounded-2xl border border-sun-100 bg-sun-50/40 p-4 space-y-3">
      <div>
        <p className="text-sm text-ink-500 mt-1">{t("admin.listings.importHint")}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_180px_auto_auto] gap-2">
        <input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setPreview(null);
            setResult(null);
            setError("");
          }}
          type="url"
          aria-label={t("admin.listings.importTitle")}
          disabled={Boolean(busy)}
          placeholder="https://"
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 bg-white"
        />
        <select
          value={cat}
          aria-label={t("admin.listings.allCategories")}
          disabled={Boolean(busy)}
          onChange={(e) => setCat(e.target.value)}
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 bg-white"
        >
          {HOME_CATEGORIES.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={check}
          disabled={!url.trim() || Boolean(busy)}
          className="btn btn-secondary disabled:opacity-60"
        >
          {busy === "preview" ? t("admin.listings.importPreviewing") : t("admin.listings.importPreview")}
        </button>
        <button
          type="button"
          onClick={run}
          disabled={!preview || Boolean(busy)}
          className="btn btn-primary disabled:opacity-60"
        >
          {busy === "import" ? t("admin.listings.importRunning") : t("admin.listings.importRun")}
        </button>
      </div>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3 text-sm" role="alert">
          {error}
        </div>
      )}
      {preview && (
        <div className="space-y-2">
          <div className="text-sm text-ink-600">
            {preview.seller?.name} · {preview.kind === "listing" ? t("admin.listings.importKindListing") : t("admin.listings.importKindCatalog")} · {t("admin.listings.importFound", { count: preview.total })}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {(preview.items || []).map((item) => (
              <div key={item.url} className="rounded-xl border bg-white p-2 text-xs">
                {item.image ? (
                  <img src={getListingThumb({ images: [item.image] })} alt="" className="h-16 w-full object-cover rounded-lg mb-1" />
                ) : null}
                <div className="font-semibold line-clamp-2">{item.title}</div>
                <div className="text-sun-700">{item.price ? formatPrice(item.price) : ""}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {result && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 p-3 text-sm space-y-1">
          <div>{t("admin.listings.importDone", { inserted: result.inserted, updated: result.updated })}</div>
          {result.sellerEmail ? <div>{t("admin.listings.importSeller", { email: result.sellerEmail })}</div> : null}
          {result.sellerPassword ? <div>{t("admin.listings.importPassword", { password: result.sellerPassword })}</div> : null}
        </div>
      )}
    </div>
  );
}

const STATUS_OPTION_KEYS = [
  { value: "all", key: "admin.listings.statusAll" },
  { value: "pending", key: "admin.listings.statusPending" },
  { value: "approved", key: "admin.listings.statusApproved" },
  { value: "rejected", key: "admin.listings.statusRejected" },
  { value: "sold", key: "admin.listings.statusSold" },
  { value: "archived", key: "admin.listings.statusArchived" },
];

const STATUS_LABEL_KEYS = {
  pending: "admin.listings.statusPending",
  approved: "admin.listings.statusApprovedShort",
  rejected: "admin.listings.statusRejectedShort",
  sold: "admin.listings.statusSold",
  archived: "admin.listings.statusArchivedShort",
};

const DEFAULT_FILTERS = { q: "", status: "all", cat: "all" };

export default function AdminListingsSection({ token }) {
  const { t } = useI18n();
  const { filters, page, setFilter, setPage, reset } = useAdminListParams(DEFAULT_FILTERS);
  const { q: query, status: requestedStatus, cat: catFilter } = filters;
  const statusFilter = STATUS_OPTION_KEYS.some(({ value }) => value === requestedStatus) ? requestedStatus : "all";
  const hasFilters = Object.keys(DEFAULT_FILTERS).some((key) => filters[key] !== DEFAULT_FILTERS[key]);
  const [actionLoadingId, setActionLoadingId] = React.useState("");
  const [actionError, setActionError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const request = React.useCallback((signal) => api.adminListings(token, {
    status: statusFilter,
    q: query.trim(),
    cat: catFilter === "all" ? "" : catFilter,
    limit: PAGE_SIZE + 1,
    offset: (page - 1) * PAGE_SIZE,
    signal,
  }), [token, statusFilter, query, catFilter, page]);

  const { data, error, loading, refreshing, refresh: load } = useAdminData(request, { delay: 250 });
  const items = data?.slice(0, PAGE_SIZE) || [];
  const hasNext = data?.length > PAGE_SIZE;

  const changeListing = async (ad, operation) => {
    if (actionLoadingId || refreshing) return;
    const id = getId(ad);
    const deleting = operation === "delete";
    if (deleting && !confirm(t("admin.shell.confirmDeleteListing", {
      title: ad.title || t("admin.listings.untitled"),
      id,
    }))) return;

    setActionLoadingId(id);
    setActionError("");
    setNotice("");
    try {
      if (deleting) await api.adminDeleteListing(token, id);
      else await api.adminSetListingStatus(token, id, "archived");

      setNotice(t("admin.shell.saved"));
      load();
    } catch (e) {
      setActionError(e.message || t(deleting ? "admin.listings.deleteError" : "admin.listings.archiveError"));
    } finally {
      setActionLoadingId("");
    }
  };

  if (loading) {
    return (
      <div className="admin-panel p-5 animate-pulse h-48" />
    );
  }

  return (
    <div className="admin-panel p-4 md:p-5 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-sm text-sun-700 bg-sun-50 border border-sun-100 rounded-full px-3 py-1 mb-2">
            <FileText className="w-4 h-4" />
            {t("admin.listings.badge")}
          </div>
          <h2 className="text-xl font-bold">{t("admin.listings.title")}</h2>
          <p className="text-sm text-ink-500 mt-1">
            {t("admin.listings.hint")}
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="btn btn-secondary disabled:opacity-60"
        >
          {refreshing ? t("admin.users.refreshing") : t("admin.users.refresh")}
        </button>
      </div>

      <details>
        <summary className="cursor-pointer font-semibold">{t("admin.listings.importTitle")}</summary>
        <div className="mt-2"><CatalogImport token={token} onImported={load} /></div>
      </details>

      {(error || actionError) && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3" role="alert">
          {actionError || error?.message || t("admin.listings.loadError")}
        </div>
      )}

      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

      <div className="rounded-2xl border bg-mist-50 p-3 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          value={query}
          onChange={(e) => setFilter("q", e.target.value)}
          aria-label={t("admin.listings.searchPlaceholder")}
          placeholder={t("admin.listings.searchPlaceholder")}
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40 md:col-span-2"
        />

        <select
          value={statusFilter}
          onChange={(e) => setFilter("status", e.target.value)}
          aria-label={t("admin.users.allStatuses")}
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
        >
          {STATUS_OPTION_KEYS.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.key)}
            </option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setFilter("cat", e.target.value)}
          aria-label={t("admin.listings.allCategories")}
          className="h-11 rounded-xl border px-3 outline-none focus:ring-2 focus:ring-sun/40"
        >
          <option value="all">{t("admin.listings.allCategories")}</option>
          {HOME_CATEGORIES.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.title}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-500">
        <div className="flex flex-wrap items-center gap-2">
          <span role="status">{refreshing ? t("admin.users.refreshing") : t("admin.listings.shown", { count: items.length })}</span>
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
          <span>{page}</span>
          <button
            type="button"
            disabled={!hasNext || refreshing}
            onClick={() => setPage(page + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40"
          >
            {t("admin.users.next")}
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {items.length === 0 ? !refreshing && !error && (
        <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
          {t("admin.listings.notFound")}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((ad) => {
            const id = getId(ad);
            const busy = Boolean(actionLoadingId) || refreshing;

            return (
              <article
                key={id}
                className="rounded-2xl border p-3 md:p-4 grid grid-cols-1 md:grid-cols-[120px_1fr_auto] gap-4"
              >
                <img
                  src={getListingThumb(ad)}
                  loading="lazy"
                  alt={ad.title || t("admin.listings.untitledAlt")}
                  className="w-full md:w-28 h-24 rounded-xl object-cover bg-mist-100"
                />

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <StatusBadge status={ad.status}>
                      {(STATUS_LABEL_KEYS[ad.status] && t(STATUS_LABEL_KEYS[ad.status])) || ad.status}
                    </StatusBadge>
                    <span className="text-xs text-ink-500">
                      {ad.cat}
                      {ad.subcategory ? ` · ${ad.subcategory}` : ""}
                    </span>
                  </div>

                  <Link
                    to={`/ad/${id}`}
                    className="font-semibold hover:text-sun line-clamp-2"
                  >
                    {ad.title || t("admin.listings.untitled")}
                  </Link>

                  <div className="text-sm font-bold mt-1">
                    {formatPrice(ad.price, { emptyLabel: "—" })}
                  </div>

                  <div className="text-sm text-ink-500 mt-1">
                    {ad.location || "—"} · {t("admin.listings.sellerPrefix")}: {ad.ownerName || ad.ownerEmail || "—"}
                  </div>
                </div>

                <div className="flex flex-wrap md:flex-col gap-2 md:min-w-36">
                  <Link
                    to={`/ad/${id}`}
                    className="inline-flex justify-center px-3 py-2 rounded-lg border hover:bg-mist-50 text-sm"
                  >
                    {t("admin.listings.open")}
                  </Link>

                  {ad.status === "approved" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeListing(ad, "archive")}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border hover:bg-mist-50 text-sm disabled:opacity-60"
                    >
                      <Archive size={16} />
                      {t("admin.listings.archive")}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeListing(ad, "delete")}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border text-red-700 hover:bg-red-50 text-sm disabled:opacity-60"
                  >
                    <Trash2 size={16} />
                    {t("admin.listings.delete")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
