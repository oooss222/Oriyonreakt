import React from "react";
import { Check } from "lucide-react";
import { useI18n } from "../../i18n";

export default function ListingFormStepper({
  steps = [],
  current = 0,
  onSelect,
  disabled = false,
}) {
  const { t } = useI18n();
  const total = steps.length;
  const progress = total ? ((current + 1) / total) * 100 : 0;

  return (
    <div className="listing-form-stepper">
      <div className="listing-form-stepper__mobile">
        <div className="listing-form-stepper__mobile-row">
          <span className="listing-form-stepper__mobile-count">
            {t("listing.stepOf", { current: current + 1, total })}
          </span>
        </div>
        <div className="listing-form-stepper__bar" aria-hidden>
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ol className="listing-form-stepper__list">
        {steps.map((item, index) => {
          const active = index === current;
          const done = index < current;

          return (
            <li key={item.id} aria-current={active ? "step" : undefined}>
              <button
                type="button"
                onClick={() => onSelect?.(index)}
                disabled={!done || disabled}
                className={`listing-form-step ${
                  active
                    ? "listing-form-step--active"
                    : done
                      ? "listing-form-step--done"
                      : ""
                }`}
              >
                <span className="listing-form-step__index">
                  {done ? <Check size={14} strokeWidth={3} /> : index + 1}
                </span>
                <span className="listing-form-step__label">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
