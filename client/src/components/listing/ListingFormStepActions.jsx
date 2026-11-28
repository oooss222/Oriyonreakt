import React from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useI18n } from "../../i18n";

export default function ListingFormStepActions({ steps, current, onBack, saving, compressing, isEdit }) {
  const { t } = useI18n();
  const next = steps[current + 1];

  return (
    <div className="market-form-actions">
      {next && <p>{t("marketplace.nextStep", { step: next.label })}</p>}
      <div>
        {current > 0 && (
          <button type="button" className="btn btn-secondary" onClick={onBack} disabled={saving || compressing}>
            <ArrowLeft size={17} aria-hidden="true" />
            {t("common.prev")}
          </button>
        )}
        <button type="submit" className="btn btn-primary" aria-busy={saving || compressing} disabled={saving || compressing}>
          {next ? t("common.next") : saving
            ? t(isEdit ? "listing.savingShort" : "listing.publishingShort")
            : t(isEdit ? "listing.saveChanges" : "listing.publishShort")}
          {next ? <ArrowRight size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
