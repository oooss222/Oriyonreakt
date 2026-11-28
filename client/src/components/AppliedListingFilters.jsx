import React from "react";
import { getCityLabel } from "../data/locations";
import { X } from "lucide-react";
import { getCategoryLabel, useI18n } from "../i18n";

export function getAppliedListingFilters(draft, t, sortLabels, { categoryInPath }) {
  const filters = [];

  function add(fields, label, value) {
    if (!value) return;
    filters.push({
      id: fields.join("-"),
      fields,
      label: value === true ? label : `${label} · ${value}`,
      remove: (current) => ({
        ...current,
        ...Object.fromEntries(fields.map((key) => [key, key === "sort" ? "new" : ""])),
      }),
    });
  }

  function range(from, to, label) {
    const a = draft[from];
    const b = draft[to];
    const value = a && b ? `${a} – ${b}` : a ? `${t("filter.from")} ${a}` : b && `${t("filter.to")} ${b}`;
    add([from, to], t(label), value);
  }

  add(["search"], t("common.find"), draft.search);
  if (!categoryInPath && draft.cat) {
    add(["cat"], t("form.category"), getCategoryLabel(draft.cat, t));
  }
  add(["subcategory"], t("form.subcategory"), draft.subcategory);
  add(["location", "region"], t("form.location"), getCityLabel(draft.location, t) || draft.region);
  range("priceFrom", "priceTo", "form.price");
  range("areaFrom", "areaTo", "realestate.filters.totalAreaLabel");
  range("floorFrom", "floorTo", "realestate.highlights.floorLabel");
  range("pricePerSqmFrom", "pricePerSqmTo", "realestate.highlights.pricePerSqmLabel");
  range("yearFrom", "yearTo", "compare.field.year");
  range("mileageFrom", "mileageTo", "compare.field.mileage");
  const dates = [draft.checkIn, draft.checkOut].filter(Boolean).join(" – ");
  add(["checkIn", "checkOut"], t("realestate.filters.checkInOutLabel"), dates);
  add(["guests"], t("realestate.filters.guestsLabel"), draft.guests);
  add(["floorNotFirst"], t("realestate.filters.notFirstFloor"), draft.floorNotFirst);
  add(["floorNotLast"], t("realestate.filters.notLastFloor"), draft.floorNotLast);
  add(["onlyWithPhotos"], t("realestate.filters.onlyWithPhotosLabel"), draft.onlyWithPhotos);
  add(["verifiedOnly"], t("realestate.filters.verifiedOnlyLabel"), draft.verifiedOnly);
  add(["sellerType"], t("filter.sellerType"), draft.sellerType && (
    draft.sellerType === "company" ? t("filter.sellerCompany") : t("filter.sellerPrivate")
  ));
  add(["sort"], t("filter.sort"), draft.sort !== "new" && sortLabels[draft.sort]);

  for (const [name, value] of Object.entries(draft.specs || {})) {
    if (!value) continue;
    filters.push({
      id: `spec-${name}`,
      fields: ["specs"],
      label: `${name} · ${value}`,
      remove: (current) => {
        const specs = { ...current.specs };
        delete specs[name];
        return { ...current, specs };
      },
    });
  }

  return filters;
}

export default function AppliedListingFilters({ filters, onRemove, onReset }) {
  const { t } = useI18n();
  if (!filters.length) return null;

  return (
    <section className="market-applied" aria-label={t("marketplace.appliedFilters")}>
      <ul>
        {filters.map((filter) => (
          <li key={filter.id}>
            <button
              type="button"
              className="market-filter-chip"
              onClick={() => onRemove(filter)}
              aria-label={t("marketplace.removeFilter", { filter: filter.label })}
            >
              <span>{filter.label}</span>
              <X size={15} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost market-applied__reset" onClick={onReset}>
        {t("filter.reset")}
      </button>
    </section>
  );
}
