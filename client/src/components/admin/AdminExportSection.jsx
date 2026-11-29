import React from "react";
import { Download, FileSpreadsheet, CalendarRange, Mail } from "lucide-react";
import { api } from "../../lib/api";
import { canAccessFinance, getExportTypesForRole } from "../../lib/adminUtils";
import { useI18n } from "../../i18n";

function getExportMeta(t) {
  return {
    users: {
      title: t("admin.export.users.title"),
      description: t("admin.export.users.description"),
      dateFilter: true,
    },
    listings: {
      title: t("admin.export.listings.title"),
      description: t("admin.export.listings.description"),
      dateFilter: false,
    },
    transactions: {
      title: t("admin.export.transactions.title"),
      description: t("admin.export.transactions.description"),
      dateFilter: true,
    },
  };
}

export default function AdminExportSection({ token, role = "admin" }) {
  const { t } = useI18n();
  const [loadingType, setLoadingType] = React.useState("");
  const [sendingReport, setSendingReport] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [reportEmail, setReportEmail] = React.useState("");

  const exportTypes = getExportTypesForRole(role);
  const exportMeta = getExportMeta(t);
  const exportItems = exportTypes.map((type) => ({
    type,
    ...exportMeta[type],
  }));

  const invalidPeriod = Boolean(from && to && from > to);

  const download = async (type) => {
    if (loadingType || (exportMeta[type].dateFilter && invalidPeriod)) return;
    try {
      setLoadingType(type);
      setError("");
      setSuccess("");

      const params = {};

      if (exportMeta[type].dateFilter && from) params.from = from;
      if (exportMeta[type].dateFilter && to) params.to = to;

      await api.adminExport(token, type, params);
      setSuccess(t("admin.shell.exportReady"));
    } catch (e) {
      setError(e.message || t("admin.export.downloadError"));
    } finally {
      setLoadingType("");
    }
  };

  const sendReport = async (event) => {
    event.preventDefault();
    if (sendingReport || invalidPeriod) return;
    try {
      setSendingReport(true);
      setError("");
      setSuccess("");

      const result = await api.adminFinanceSendReport(token, {
        from,
        to,
        email: reportEmail.trim(),
      });

      setSuccess(
        t("admin.export.reportSent", {
          sentTo: result.sentTo,
          count: result.transactions,
        })
      );
    } catch (e) {
      setError(e.message || t("admin.export.sendError"));
    } finally {
      setSendingReport(false);
    }
  };

  return (
    <div className="admin-panel p-4 md:p-5 space-y-5">
      <div>
        <div className="inline-flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-3 py-1 mb-2">
          <FileSpreadsheet className="w-4 h-4" />
          {t("admin.export.badge")}
        </div>
        <h2 className="text-xl font-bold">{t("admin.export.title")}</h2>
        <p className="text-sm text-ink-500 mt-1">
          {role === "accountant"
            ? t("admin.export.subtitleAccountant")
            : t("admin.export.subtitleDefault")}
        </p>
      </div>

      <div className="admin-stat space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-ink-700">
          <CalendarRange size={16} />
          {t("admin.export.periodLabel")}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        </div>
        <p className="text-xs text-ink-500">
          {t("admin.export.periodHint")}
        </p>
      </div>

      {invalidPeriod && <p className="text-sm text-red-700" role="alert">{t("admin.shell.invalidDateRange")}</p>}

      {canAccessFinance(role) && (
        <form onSubmit={sendReport} className="rounded-2xl border bg-blue-50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-blue-800">
            <Mail size={16} />
            {t("admin.export.emailSectionTitle")}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
            <input
              type="email"
              value={reportEmail}
              onChange={(e) => setReportEmail(e.target.value)}
              aria-label={t("admin.export.emailPlaceholder")}
              placeholder={t("admin.export.emailPlaceholder")}
              className="h-11 rounded-xl border px-3 bg-white"
            />
            <button
              type="submit"
              disabled={sendingReport || invalidPeriod}
              className="h-11 px-4 rounded-xl bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {sendingReport ? t("admin.export.sending") : t("admin.export.sendButton")}
            </button>
          </div>
          <p className="text-xs text-blue-700">
            {t("admin.export.smtpHint")}
          </p>
        </form>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 p-3" role="status">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {exportItems.map((item) => (
          <div key={item.type} className="rounded-2xl border p-4 space-y-3 bg-mist-50">
            <div>
              <div className="font-semibold">{item.title}</div>
              <div className="text-sm text-ink-500 mt-1">{item.description}</div>
              {item.dateFilter && (from || to) && (
                <div className="text-xs text-emerald-700 mt-2">
                  {t("admin.export.periodWillInclude")}
                  {from ? t("admin.export.fromSuffix", { from }) : ""}
                  {to ? t("admin.export.toSuffix", { to }) : ""}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={Boolean(loadingType) || (item.dateFilter && invalidPeriod)}
              onClick={() => download(item.type)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border hover:bg-mist-100 disabled:opacity-60"
            >
              <Download size={16} />
              {loadingType === item.type ? t("admin.export.preparing") : t("admin.export.downloadButton")}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
