import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../i18n";

export default function AdminPagination({ page, setPage, hasNext, busy }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="admin-button inline-flex items-center gap-1 disabled:opacity-40"
        disabled={busy || page <= 1} onClick={() => setPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
        {t("admin.users.back")}
      </button>
      <span>{t("admin.shell.pageNumber", { page })}</span>
      <button type="button" className="admin-button inline-flex items-center gap-1 disabled:opacity-40"
        disabled={busy || !hasNext} onClick={() => setPage(page + 1)}>
        {t("admin.users.next")}
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
