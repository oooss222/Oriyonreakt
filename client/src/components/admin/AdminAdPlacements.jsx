import React from "react";
import { downloadBlob } from "../../lib/download";
import { api, API } from "../../lib/api";
import { useI18n } from "../../i18n";

export default function AdminAdPlacements({ token }) {
  const { t } = useI18n();
  const [pending, setPending] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [rows, setRows] = React.useState([]);
  const [inquiries, setInquiries] = React.useState([]);
  const [daily, setDaily] = React.useState([]);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [slots, leads, stats] = await Promise.allSettled([
        api.adminAdPlacements(token),
        api.adminAdInquiries(token),
        api.adminAdDaily(token),
      ]);
      if (slots.status === "fulfilled") setRows(slots.value || []);
      if (leads.status === "fulfilled") setInquiries(leads.value || []);
      if (stats.status === "fulfilled") setDaily(stats.value || []);
      const failed = [slots, leads, stats].find((result) => result.status === "rejected");
      if (failed) setError(failed.reason?.message || t("admin.ads.loadError"));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  React.useEffect(() => {
    load();
  }, [load]);

  const toggle = async (row) => {
    if (pending || loading) return;
    setPending(row.code);
    setError("");
    try {
      await api.adminUpdateAdPlacement(token, row.code, {
        enabled: !row.enabled,
        config: row.config || {},
      });
      await load();
    } catch (e) {
      setError(e.message || t("admin.ads.saveError"));
    } finally {
      setPending("");
    }
  };

  const downloadCsv = async () => {
    if (pending) return;
    setPending("csv");
    setError("");
    try {
      const response = await fetch(`${API}/admin/ads/stats.csv`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(t("admin.export.downloadError"));
      downloadBlob(await response.blob(), "diyor-ads.csv");
    } catch (e) {
      setError(e.message || t("admin.export.downloadError"));
    } finally {
      setPending("");
    }
  };

  return (
    <div className="space-y-4">
      {loading && <p role="status" className="text-sm text-ink-500">{t("common.loading")}</p>}
      {error && (
        <div role="alert" className="text-sm text-red-600">
          {error} <button type="button" className="admin-button" disabled={loading || Boolean(pending)} onClick={load}>{t("admin.shell.retry")}</button>
        </div>
      )}
      <div className="admin-panel p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="font-bold text-ink">Слоты сайта и приложения</h3>
          <button type="button" className="btn btn-secondary rounded-xl" onClick={downloadCsv} disabled={Boolean(pending)}>
            CSV
          </button>
        </div>
        <div className="grid gap-2 md:grid-cols-2">
          {rows.map((row) => (
            <label key={row.code} className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 px-3 py-2 text-sm">
              <span>
                <span className="font-semibold">{row.title}</span>
                <span className="mt-0.5 block text-xs text-ink-400">
                  {row.code} · {row.platform} · {row.width || "—"}×{row.height || "—"}
                  {row.config?.interval ? ` · каждые ${row.config.interval}` : ""}
                </span>
              </span>
              <input type="checkbox" checked={Boolean(row.enabled)} disabled={loading || Boolean(pending)} onChange={() => toggle(row)} />
            </label>
          ))}
        </div>
      </div>

      {daily.length > 0 ? (
        <div className="admin-panel overflow-x-auto p-4">
          <h3 className="mb-3 font-bold text-ink">Показы и клики</h3>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-ink-400">
                <th className="py-2">День</th>
                <th>Платформа</th>
                <th>Слот</th>
                <th>Показы</th>
                <th>Клики</th>
                <th>CTR</th>
              </tr>
            </thead>
            <tbody>
              {daily.slice(0, 20).map((row) => (
                <tr key={`${row.day}-${row.platform}-${row.placement}-${row.campaignId}`}>
                  <td className="py-1">{String(row.day).slice(0, 10)}</td>
                  <td>{row.platform}</td>
                  <td>{row.placement}</td>
                  <td>{row.impressions}</td>
                  <td>{row.clicks}</td>
                  <td>{row.ctr}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {inquiries.length > 0 ? (
        <div className="admin-panel p-4">
          <h3 className="mb-3 font-bold text-ink">Заявки с /advertise</h3>
          <ul className="space-y-2 text-sm">
            {inquiries.slice(0, 10).map((item) => (
              <li key={item.id} className="rounded-xl border border-ink/10 px-3 py-2">
                <div className="font-semibold">{item.name} · {item.contact}</div>
                <div className="text-ink-500">{item.message}</div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
