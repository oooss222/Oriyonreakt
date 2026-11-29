import React from "react";
import StatusBadge from "./StatusBadge";
import { API } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { useI18n } from "../../i18n";

export default function AdminSystemSection() {
  const { t } = useI18n();
  const checkHealth = React.useCallback(async (signal) => {
    const response = await fetch(`${API}/health`, { signal, cache: "no-store" });
    const health = await response.json();
    return {
      apiReachable: response.ok || (response.status === 503 && health.db === "unavailable"),
      databaseReady: response.ok && health.ok === true && health.db === "postgresql",
      checkedAt: new Date(),
    };
  }, []);
  const { data: health, error, refreshing: loading, refresh } = useAdminData(checkHealth);

  return (
    <section className="admin-panel">
      <header className="admin-panel__head">
        <div>
          <h2 className="admin-panel__title">{t("admin.system.title")}</h2>
          <p className="text-sm text-ink-500 mt-1">{t("admin.system.notice")}</p>
        </div>
        <button type="button" className="admin-button" onClick={refresh} disabled={loading}>
          {t("admin.shell.retry")}
        </button>
      </header>
      <div className="admin-panel__body">
        {loading ? (
          <div className="space-y-2" aria-busy="true">
            <div className="h-14 rounded-xl bg-mist-100 animate-pulse" />
            <div className="h-14 rounded-xl bg-mist-100 animate-pulse" />
          </div>
        ) : (
          <ul className="space-y-2">
            <li className="admin-status-row">
              <span>{t("admin.system.api")}</span>
              <StatusBadge status={health?.apiReachable ? "operational" : "failed"}>
                {health?.apiReachable ? t("admin.system.up") : t("admin.system.down")}
              </StatusBadge>
            </li>
            <li className="admin-status-row">
              <span>{t("admin.system.database")}</span>
              <StatusBadge status={health?.databaseReady ? "operational" : "failed"}>
                {health?.databaseReady ? t("admin.system.up") : t("admin.system.down")}
              </StatusBadge>
            </li>
          </ul>
        )}
        {!loading && (error || !health?.databaseReady) && (
          <p role="alert" className="mt-2 text-sm text-red-700">{t("admin.system.unavailable")}</p>
        )}
        {!loading && health && (
          <p className="mt-2 text-sm text-ink-500" role="status">
            {t("admin.shell.checkedAt", { time: health.checkedAt.toLocaleTimeString() })}
          </p>
        )}
      </div>
    </section>
  );
}
