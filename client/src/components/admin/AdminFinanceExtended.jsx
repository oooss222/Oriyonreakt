import React from "react";
import {
  FileBarChart,
  ScrollText,
  CreditCard,
  Crown,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import AdminPagination from "./AdminPagination";
import { useAdminData } from "../../lib/useAdminData";
import { api } from "../../lib/api";
import { getAuditActionLabels, getWalletTypeLabels } from "../../lib/adminUtils";
import { useI18n } from "../../i18n";

function formatAuditDetails(item) {
  const details = item.details || {};
  const parts = [];

  if (details.email) parts.push(details.email);
  if (details.amount !== undefined) {
    parts.push(`${Number(details.amount).toLocaleString("ru-RU")} TJS`);
  }
  if (details.description) parts.push(details.description);

  return parts.join(" · ") || "—";
}

function useFinancePeriod(prefix) {
  const [params, setParams] = useSearchParams();
  const fromKey = `${prefix}From`;
  const toKey = `${prefix}To`;
  const pageKey = `${prefix}Page`;
  const from = params.get(fromKey) || "";
  const to = params.get(toKey) || "";
  const pageValue = Number(params.get(pageKey));
  const page = Number.isSafeInteger(pageValue) && pageValue > 1 ? pageValue : 1;

  const apply = (nextFrom, nextTo) => {
    const next = new URLSearchParams(params);
    if (nextFrom) next.set(fromKey, nextFrom);
    else next.delete(fromKey);
    if (nextTo) next.set(toKey, nextTo);
    else next.delete(toKey);
    next.delete(pageKey);
    setParams(next, { preventScrollReset: true });
  };

  const setPage = (value) => {
    const next = new URLSearchParams(params);
    if (value > 1) next.set(pageKey, value);
    else next.delete(pageKey);
    setParams(next, { preventScrollReset: true });
  };

  return { from, to, page, apply, setPage };
}

function PeriodFilters({ appliedFrom, appliedTo, onApply, loading }) {
  const { t } = useI18n();
  const [from, setFrom] = React.useState(appliedFrom);
  const [to, setTo] = React.useState(appliedTo);
  const invalidPeriod = Boolean(from && to && from > to);

  React.useEffect(() => {
    setFrom(appliedFrom);
    setTo(appliedTo);
  }, [appliedFrom, appliedTo]);

  return (
    <form className="rounded-2xl border bg-mist-50 p-3 grid grid-cols-1 md:grid-cols-4 gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalidPeriod && !loading) onApply(from, to);
      }}>
      <label className="text-sm">
        <span className="text-ink-500 block mb-1">{t("admin.finance.period.from")}</span>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-11 w-full rounded-xl border px-3 bg-white"
        />
      </label>
      <label className="text-sm">
        <span className="text-ink-500 block mb-1">{t("admin.finance.period.to")}</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-11 w-full rounded-xl border px-3 bg-white"
        />
      </label>
      <div className="md:col-span-2 flex items-end">
        <button
          type="submit"
          disabled={loading || invalidPeriod}
          className="h-11 px-4 rounded-xl bg-ink-900 text-white hover:bg-ink-800 disabled:opacity-60"
        >
          {loading ? t("admin.finance.period.calculating") : t("admin.finance.period.buildReport")}
        </button>
      </div>
      {invalidPeriod && <p className="text-sm text-red-700 md:col-span-4" role="alert">{t("admin.shell.invalidDateRange")}</p>}
    </form>
  );
}

export function FinanceReportsTab({ token }) {
  const { t } = useI18n();
  const { from, to, apply } = useFinancePeriod("report");
  const invalidPeriod = Boolean(from && to && from > to);
  const request = React.useCallback((signal) => api.adminFinanceReports(token, {
    from, to, signal,
  }), [token, from, to]);
  const { data: report, refreshing: loading, error, refresh } = useAdminData(request, { enabled: !invalidPeriod });

  const applyPeriod = (nextFrom, nextTo) => {
    if (nextFrom === from && nextTo === to) refresh();
    else apply(nextFrom, nextTo);
  };

  return (
    <div className="admin-panel p-4 space-y-4">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-3 py-1 mb-2">
          <FileBarChart className="w-4 h-4" />
          {t("admin.finance.reports.badge")}
        </div>
        <p className="text-sm text-ink-500">
          {t("admin.finance.reports.subtitle")}
        </p>
      </div>

      <PeriodFilters appliedFrom={from} appliedTo={to} onApply={applyPeriod} loading={loading} />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {error.message || t("admin.finance.reports.loadError")}
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="rounded-xl border p-4 bg-mist-50">
              <div className="text-sm text-ink-500">{t("admin.finance.reports.operations")}</div>
              <div className="text-2xl font-bold mt-1">{report.totalTransactions}</div>
            </div>
            <div className="rounded-xl border p-4 bg-emerald-50">
              <div className="text-sm text-emerald-700">{t("admin.finance.reports.credits")}</div>
              <div className="text-2xl font-bold mt-1 text-emerald-800">
                +{Number(report.credits || 0).toLocaleString("ru-RU")} TJS
              </div>
            </div>
            <div className="rounded-xl border p-4 bg-red-50">
              <div className="text-sm text-red-700">{t("admin.finance.reports.debits")}</div>
              <div className="text-2xl font-bold mt-1 text-red-800">
                {Number(report.debits || 0).toLocaleString("ru-RU")} TJS
              </div>
            </div>
            <div className="rounded-xl border p-4 bg-amber-50">
              <div className="text-sm text-amber-700">{t("admin.finance.reports.adjustments")}</div>
              <div className="text-2xl font-bold mt-1 text-amber-800">
                {report.manualAdjustments}
              </div>
              <div className="text-xs text-amber-700 mt-1">
                {Number(report.manualAdjustmentsSum || 0).toLocaleString("ru-RU")} TJS
              </div>
            </div>
          </div>

          {Array.isArray(report.byType) && report.byType.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr className="border-b text-left text-ink-500">
                    <th className="py-3 px-3">{t("admin.finance.col.type")}</th>
                    <th className="py-3 px-3">{t("admin.finance.col.count")}</th>
                    <th className="py-3 px-3">{t("admin.finance.col.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.byType.map((row) => (
                    <tr key={row.type} className="border-b last:border-b-0">
                      <td className="py-3 px-3">
                        {getWalletTypeLabels()[row.type] || row.type}
                      </td>
                      <td className="py-3 px-3">{row.count}</td>
                      <td className="py-3 px-3 font-medium">
                        {Number(row.sum || 0).toLocaleString("ru-RU")} TJS
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function FinanceAuditTab({ token }) {
  const { t } = useI18n();
  const { from, to, apply, page, setPage } = useFinancePeriod("log");
  const invalidPeriod = Boolean(from && to && from > to);
  const pageSize = 50;
  const request = React.useCallback((signal) => api.adminFinanceAudit(token, {
    from, to, limit: pageSize + 1, offset: (page - 1) * pageSize, signal,
  }), [token, from, to, page]);
  const { data, refreshing: loading, error, refresh } = useAdminData(request, { enabled: !invalidPeriod });
  const items = data?.slice(0, pageSize) || [];

  const applyPeriod = (nextFrom, nextTo) => {
    if (nextFrom === from && nextTo === to) refresh();
    else apply(nextFrom, nextTo);
  };

  return (
    <div className="admin-panel p-4 space-y-4">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-full px-3 py-1 mb-2">
          <ScrollText className="w-4 h-4" />
          {t("admin.finance.auditTab.badge")}
        </div>
        <p className="text-sm text-ink-500">
          {t("admin.finance.auditTab.subtitle", { tab: t("admin.finance.tabs.transactions") })}
        </p>
      </div>

      <PeriodFilters appliedFrom={from} appliedTo={to} onApply={applyPeriod} loading={loading} />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {error.message || t("admin.finance.auditTab.loadError")}
        </div>
      )}

      <AdminPagination page={page} setPage={setPage} hasNext={data?.length > pageSize} busy={loading || invalidPeriod} />

      {loading ? (
        <div className="animate-pulse h-32 rounded-xl bg-mist-100" />
      ) : items.length === 0 ? !error && !invalidPeriod && (
        <div className="rounded-2xl border bg-mist-50 p-8 text-center text-ink-500">
          {t("admin.finance.auditTab.empty")}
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
                      ? new Date(item.createdAt).toLocaleString("ru-RU")
                      : "—"}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium">{item.actorName || "—"}</div>
                    <div className="text-xs text-ink-500">{item.actorEmail}</div>
                  </td>
                  <td className="py-3 px-3">
                    {getAuditActionLabels()[item.action] || item.action}
                  </td>
                  <td className="py-3 px-3 text-ink-600">{formatAuditDetails(item)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function FinanceAlifOrdersTab({ token }) {
  const { t } = useI18n();
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [syncingId, setSyncingId] = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    setError("");

    api
      .adminFinanceAlifOrders(token)
      .then((result) => setData(result))
      .catch((e) => setError(e.message || t("admin.finance.alif.loadError")))
      .finally(() => setLoading(false));
  }, [token]);

  React.useEffect(() => {
    load();
  }, [load]);

  const syncOrder = async (orderId) => {
    if (syncingId) return;
    try {
      setSyncingId(orderId);
      await api.adminSyncAlifOrder(token, orderId);
      load();
    } catch (e) {
      setError(e.message || t("admin.finance.alif.syncError"));
    } finally {
      setSyncingId("");
    }
  };

  if (loading) {
    return <div className="admin-panel p-6 animate-pulse h-40" />;
  }

  return (
    <div className="admin-panel p-4 space-y-4">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-violet-700 bg-violet-50 border border-violet-100 rounded-full px-3 py-1 mb-2">
          <CreditCard className="w-4 h-4" />
          Alif orders
        </div>
        <p className="text-sm text-ink-500">
          {t("admin.finance.alif.subtitle")}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(data.byStatus || []).map((row) => (
              <div key={row.status} className="rounded-xl border p-4 bg-mist-50">
                <div className="text-sm text-ink-500 capitalize">{row.status}</div>
                <div className="text-2xl font-bold mt-1">{row.count}</div>
                <div className="text-xs text-ink-500 mt-1">
                  {Number(row.sum || 0).toLocaleString("ru-RU")} TJS
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="text-left py-3 px-3">Order ID</th>
                  <th className="text-left py-3 px-3">{t("admin.finance.col.user")}</th>
                  <th className="text-left py-3 px-3">{t("admin.finance.col.amount")}</th>
                  <th className="text-left py-3 px-3">{t("admin.finance.col.status")}</th>
                  <th className="text-left py-3 px-3">Provider</th>
                  <th className="text-left py-3 px-3">{t("admin.finance.col.date")}</th>
                  <th className="text-left py-3 px-3"></th>
                </tr>
              </thead>
              <tbody>
                {(data.items || []).map((order) => (
                  <tr key={order.id} className="border-t">
                    <td className="py-3 px-3 font-mono text-xs">{order.orderId}</td>
                    <td className="py-3 px-3">
                      <div className="font-medium">{order.userName || "—"}</div>
                      <div className="text-xs text-ink-500">{order.userEmail}</div>
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {Number(order.amount || 0).toLocaleString("ru-RU")} TJS
                    </td>
                    <td className="py-3 px-3 capitalize">{order.status}</td>
                    <td className="py-3 px-3">{order.providerStatus || "—"}</td>
                    <td className="py-3 px-3">
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString("ru-RU")
                        : "—"}
                    </td>
                    <td className="py-3 px-3">
                      {order.status !== "paid" && (
                        <button
                          type="button"
                          className="text-sun-700 hover:underline"
                          disabled={Boolean(syncingId)}
                          onClick={() => syncOrder(order.orderId)}
                        >
                          {syncingId === order.orderId ? "..." : "Sync"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function FinancePaymentsTab({ token }) {
  const { t } = useI18n();
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let alive = true;

    api
      .adminFinancePayments(token)
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((e) => {
        if (alive) setError(e.message || t("admin.finance.payments.loadError"));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [token]);

  if (loading) {
    return <div className="admin-panel p-6 animate-pulse h-40" />;
  }

  return (
    <div className="admin-panel p-4 space-y-4">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-violet-700 bg-violet-50 border border-violet-100 rounded-full px-3 py-1 mb-2">
          <CreditCard className="w-4 h-4" />
          {t("admin.finance.payments.badge")}
        </div>
        <p className="text-sm text-ink-500">
          {t("admin.finance.payments.subtitle")}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(data.byStatus || []).map((row) => (
              <div key={row.status} className="rounded-xl border p-4 bg-mist-50">
                <div className="text-sm text-ink-500 capitalize">{row.status}</div>
                <div className="text-2xl font-bold mt-1">{row.count}</div>
                <div className="text-xs text-ink-500 mt-1">
                  {Number(row.sum || 0).toLocaleString("ru-RU")} TJS
                </div>
              </div>
            ))}
          </div>

          {!data.gatewayConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-800 p-3 text-sm">
              {t("admin.finance.payments.gatewayNotConfigured")}
            </div>
          )}

          {Array.isArray(data.attention) && data.attention.length > 0 ? (
            <div className="space-y-2">
              <div className="text-sm font-medium">{t("admin.finance.payments.attention")}</div>
              {data.attention.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3 text-sm"
                >
                  <div>
                    <div className="font-medium">{tx.userEmail || "—"}</div>
                    <div className="text-xs text-ink-500">
                      {getWalletTypeLabels()[tx.type] || tx.type} · {tx.status}
                    </div>
                  </div>
                  <div className="font-bold">
                    {Number(tx.amount || 0).toLocaleString("ru-RU")} TJS
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border bg-mist-50 p-4 text-sm text-ink-500">
              {t("admin.finance.payments.noAttention")}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function FinancePromotionsTab({ token }) {
  const { t } = useI18n();
  const { from, to, apply } = useFinancePeriod("vip");
  const invalidPeriod = Boolean(from && to && from > to);
  const request = React.useCallback((signal) => api.adminFinancePromotions(token, {
    from, to, signal,
  }), [token, from, to]);
  const { data, refreshing: loading, error, refresh } = useAdminData(request, { enabled: !invalidPeriod });

  const applyPeriod = (nextFrom, nextTo) => {
    if (nextFrom === from && nextTo === to) refresh();
    else apply(nextFrom, nextTo);
  };

  return (
    <div className="admin-panel p-4 space-y-4">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-sun-700 bg-sun-50 border border-sun-100 rounded-full px-3 py-1 mb-2">
          <Crown className="w-4 h-4" />
          VIP / TOP
        </div>
        <p className="text-sm text-ink-500">
          {t("admin.finance.promotions.subtitle")}
        </p>
      </div>

      <PeriodFilters appliedFrom={from} appliedTo={to} onApply={applyPeriod} loading={loading} />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3">
          {error.message || t("admin.finance.promotions.loadError")}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border p-4 bg-mist-50">
              <div className="text-sm text-ink-500">{t("admin.finance.promotions.purchasesCount")}</div>
              <div className="text-2xl font-bold mt-1">{data.count || 0}</div>
            </div>
            <div className="rounded-xl border p-4 bg-sun-50">
              <div className="text-sm text-sun-700">{t("admin.finance.promotions.revenue")}</div>
              <div className="text-2xl font-bold mt-1 text-sun-800">
                {Number(data.revenue || 0).toLocaleString("ru-RU")} TJS
              </div>
            </div>
            <div className="rounded-xl border p-4 bg-white">
              <div className="text-sm text-ink-500">{t("admin.finance.promotions.tariffs")}</div>
              <div className="text-sm mt-2">
                VIP: {Number(data.vipPrice || 0).toLocaleString("ru-RU")} TJS
              </div>
              <div className="text-sm">
                TOP: {Number(data.topPrice || 0).toLocaleString("ru-RU")} TJS
              </div>
            </div>
          </div>

          {Array.isArray(data.recent) && data.recent.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr className="border-b text-left text-ink-500">
                    <th className="py-3 px-3">{t("admin.finance.col.date")}</th>
                    <th className="py-3 px-3">{t("admin.finance.col.user")}</th>
                    <th className="py-3 px-3">{t("admin.finance.col.amount")}</th>
                    <th className="py-3 px-3">{t("admin.finance.col.description")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((tx) => (
                    <tr key={tx.id} className="border-b last:border-b-0">
                      <td className="py-3 px-3 text-ink-500 whitespace-nowrap">
                        {tx.createdAt
                          ? new Date(tx.createdAt).toLocaleString("ru-RU")
                          : "—"}
                      </td>
                      <td className="py-3 px-3">{tx.userEmail || "—"}</td>
                      <td className="py-3 px-3 font-bold text-red-700">
                        {Number(tx.amount || 0).toLocaleString("ru-RU")} TJS
                      </td>
                      <td className="py-3 px-3 text-ink-500">{tx.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border bg-mist-50 p-4 text-sm text-ink-500">
              {t("admin.finance.promotions.empty")}
            </div>
          )}
        </>
      )}
    </div>
  );
}
