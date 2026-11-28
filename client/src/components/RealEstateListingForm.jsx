import React from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  MapPin,
  ListChecks,
  Info,
  PencilLine,
} from "lucide-react";
import {
  ALL_RE_SUBCATEGORIES,
  REAL_ESTATE_CITIES,
  getDistrictsForCity,
  getCityCoordinates,
  getDealTypesForSubcategory,
  getDealValuesForSubcategory,
  getDefaultDealForSubcategory,
} from "../data/realEstate";
import { formatPriceInput, getPriceDigits } from "../data/specOptions";
import { TITLE_MAX, DESC_MAX } from "../data/listingCategories";
import { getListingMinPhotos } from "../lib/listingPhotoLimits";
import { getSpecValue } from "../lib/realEstate";
import {
  areRealEstateCoreSpecsComplete,
  buildPublishHintParts,
  getRealEstateDetailFields,
  isRealEstateCoreDetailField,
} from "../lib/listingFormValidation";
import { buildRealEstateSuggestedTitle } from "../lib/listingFormTitles";
import PriceAdequacyBadge from "./PriceAdequacyBadge";
import ListingFormPhotosSection from "./listing/ListingFormPhotosSection";
import ListingFormStepper from "./listing/ListingFormStepper";
import ListingFormStepActions from "./listing/ListingFormStepActions";
import ListingFormPreview from "./listing/ListingFormPreview";
import useListingFormSteps from "./listing/useListingFormSteps";
import ListingFormPublicationSidebar from "./listing/ListingFormPublicationSidebar";
import RealEstateListingSpecFields from "./realestate/RealEstateListingSpecFields";
import RealEstateMapPin from "./realestate/RealEstateMapPin";
import { api } from "../lib/api";
import { useI18n } from "../i18n";

function updateSpecByName(setSpecs, name, value) {
  setSpecs((rows) =>
    rows.map((row) => (row.name === name ? { ...row, value } : row))
  );
}

export default function RealEstateListingForm({
  form,
  setForm,
  specs,
  setSpecs,
  geo,
  setGeo,
  files,
  previews,
  existingImages,
  onFiles,
  onInputFiles,
  removeFile,
  removeExistingImage,
  clearNewFiles,
  onMoveExisting,
  onMoveNew,
  onMakeCoverExisting,
  onMakeCoverNew,
  compressing = false,
  photoLimit,
  onSubmit,
  saving,
  isEdit = false,
  onReset,
  formId = "listing-form",
  requirePhone = false,
  hasPhone = true,
  previewItem = null,
  invalidField = "",
  error = "",
  photoError = "",
}) {
  const { t } = useI18n();
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [developments, setDevelopments] = React.useState([]);

  const districts = getDistrictsForCity(form.location);
  const photosCount = existingImages.length + previews.length;
  const minPhotos = getListingMinPhotos("realestate");
  const dealType = getSpecValue(specs, "Тип сделки");
  const isDaily = dealType === "Посуточно";
  const isRent = dealType === "Снять";
  const availableDeals = getDealTypesForSubcategory(form.subcategory);

  React.useEffect(() => {
    if (!dealType) return;
    const allowed = getDealValuesForSubcategory(form.subcategory);
    if (allowed.includes(dealType)) return;
    updateSpecByName(
      setSpecs,
      "Тип сделки",
      getDefaultDealForSubcategory(form.subcategory)
    );
  }, [dealType, form.subcategory, setSpecs]);

  const detailFields = getRealEstateDetailFields(specs, { isDaily, isRent });
  const coreFields = detailFields.filter(isRealEstateCoreDetailField);
  const optionalFields = detailFields.filter((field) => !isRealEstateCoreDetailField(field));

  React.useEffect(() => {
    if (form.subcategory !== "Новостройки") return;

    api
      .developments(form.location || "Душанбе")
      .then((rows) => setDevelopments(Array.isArray(rows) ? rows : []))
      .catch(() => setDevelopments([]));
  }, [form.location, form.subcategory]);

  const setField = (key, value) => {
    setForm((state) => ({ ...state, [key]: value }));
  };

  const handleSuggestTitle = () => {
    setField("title", buildRealEstateSuggestedTitle(form, specs));
  };

  const pricePreviewListing = React.useMemo(
    () => ({
      price: form.price,
      location: form.location,
      specs,
      rePricePerSqm: null,
    }),
    [form.price, form.location, specs]
  );

  const cardPreview =
    previewItem ||
    {
      title: form.title,
      price: form.price,
      location: form.location,
      cat: "realestate",
      images: [
        ...existingImages,
        ...previews.map((url) => ({ url })),
      ],
      createdAt: new Date().toISOString(),
    };

  const hasDealType = Boolean(dealType);
  const hasSubcategory = Boolean(form.subcategory?.trim());
  const hasLocation = Boolean(form.location?.trim());
  const hasDistrict =
    districts.length === 0 || Boolean(getSpecValue(specs, "Район"));
  const coreSpecsComplete = areRealEstateCoreSpecsComplete(form, specs);
  const hasTitle = Boolean(form.title.trim());
  const hasPrice = Boolean(getPriceDigits(form.price));
  const hasPhotos = photosCount >= minPhotos;

  const canPublish =
    hasDealType &&
    hasSubcategory &&
    hasLocation &&
    hasDistrict &&
    coreSpecsComplete &&
    hasTitle &&
    hasPrice &&
    hasPhotos &&
    (!requirePhone || hasPhone) &&
    !saving;

  const publishHintParts = buildPublishHintParts({
    form,
    specs,
    photosCount,
    minPhotos,
    isRealEstate: true,
    t,
  });
  if (requirePhone && !hasPhone) {
    publishHintParts.unshift(t("listing.phoneHintShort"));
  }
  const publishHint = publishHintParts.length
    ? `${t("form.fillPrefix")} ${publishHintParts.join(", ")}`
    : "";

  const sidebarChecks = [
    {
      key: "type",
      label: t("form.objectType"),
      ok: hasDealType && hasSubcategory,
      detail:
        hasDealType && hasSubcategory
          ? `${dealType}, ${form.subcategory}`
          : t("form.notSelected"),
    },
    {
      key: "location",
      label: t("form.address"),
      ok: hasLocation && hasDistrict,
      detail:
        hasLocation && hasDistrict
          ? `${form.location}${getSpecValue(specs, "Район") ? `, ${getSpecValue(specs, "Район")}` : ""}`
          : t("form.notSpecified"),
    },
    {
      key: "params",
      label: t("form.parameters"),
      ok: coreSpecsComplete,
      detail: coreSpecsComplete ? t("form.filled") : t("form.notFilled"),
    },
    {
      key: "photos",
      label: t("form.photos"),
      ok: hasPhotos,
      detail: `${photosCount}/${photoLimit}`,
    },
    {
      key: "title",
      label: t("form.titleLabel"),
      ok: hasTitle,
      detail: hasTitle ? t("form.specified") : t("form.notSpecified"),
    },
    {
      key: "price",
      label: t("form.price"),
      ok: hasPrice,
      detail: hasPrice
        ? `${formatPriceInput(form.price)} ${t("price.currency")}`
        : t("form.priceEmpty"),
    },
  ];

  const steps = [
    { id: "details", label: t("marketplace.detailsStep"), fields: ["category", "location", "specs"] },
    { id: "photos", label: t("form.photos"), fields: ["photos"] },
    { id: "publish", label: t("marketplace.publishStep"), fields: ["title", "price", "description", "phone"] },
  ];
  const wizard = useListingFormSteps({
    steps, onSubmit, invalidField, error,
    validationData: { form, specs, existingImages, files, isRealEstate: true, t },
  });
  function fieldError(field) {
    return wizard.error?.field === field ? (
      <p className="listing-form-field-error" role="alert">{wizard.error.message}</p>
    ) : null;
  }

  return (
    <form
      id={formId}
      ref={wizard.formRef}
      onSubmit={wizard.submit}
      className="listing-form-layout market-form"
    >
      <section className="listing-form-layout__main">
        <ListingFormStepper steps={steps} current={wizard.current} onSelect={wizard.moveTo} disabled={saving || compressing} />
        <h2 className="market-form__step-title" data-step-heading tabIndex={-1}>{steps[wizard.current].label}</h2>
        {wizard.current === 0 && (
          <>
            <div className="listing-form-card" data-field="category">
              <div className="listing-form-card__head">
                <div className="listing-form-card__title">
                  <Building2 className="w-5 h-5 text-sun" />
                  {t("realestate.form.dealSectionTitle")}
                </div>
              </div>

              <div className="listing-form-card__body space-y-4">
                <div>
                  <label className="listing-form-label listing-form-label-required">
                    {t("realestate.dealType")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {availableDeals.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          updateSpecByName(setSpecs, "Тип сделки", item.value)
                        }
                        aria-pressed={dealType === item.value}
                        className={`listing-form-chip ${
                          dealType === item.value
                            ? "listing-form-chip--active"
                            : ""
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="listing-form-label listing-form-label-required">
                    {t("realestate.form.propertyType")}
                  </label>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.entries(ALL_RE_SUBCATEGORIES).map(([name, meta]) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setField("subcategory", name)}
                        aria-pressed={form.subcategory === name}
                        className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                          form.subcategory === name
                            ? "border-sun bg-sun-50"
                            : "bg-white"
                        }`}
                      >
                        <div className="font-semibold">{name}</div>
                        <div className="text-xs text-ink-500 mt-1">
                          {meta.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                {fieldError("category")}
              </div>
            </div>

            <div className="listing-form-card" data-field="location">
              <div className="listing-form-card__head">
                <div className="listing-form-card__title">
                  <MapPin className="w-5 h-5 text-sun" />
                  {t("realestate.form.addressSectionTitle")}
                </div>
              </div>

              <div className="listing-form-card__body space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="property-city" className="listing-form-label listing-form-label-required">
                      {t("realestate.city")}
                    </label>
                    <select
                      id="property-city"
                      value={form.location}
                      onChange={(e) => {
                        const city = e.target.value;
                        setField("location", city);
                        updateSpecByName(setSpecs, "Район", "");
                        const center = getCityCoordinates(city);
                        setGeo({ lat: center.lat, lng: center.lng });
                      }}
                      className="listing-form-select"
                    >
                      {REAL_ESTATE_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  {districts.length > 0 ? (
                    <div>
                      <label htmlFor="property-district" className="listing-form-label listing-form-label-required">
                        {t("realestate.form.districtLabel")}
                      </label>
                      <select
                        id="property-district"
                        value={getSpecValue(specs, "Район")}
                        onChange={(e) =>
                          updateSpecByName(setSpecs, "Район", e.target.value)
                        }
                        className="listing-form-select"
                      >
                        <option value="">{t("realestate.form.selectDistrict")}</option>
                        {districts.map((district) => (
                          <option key={district} value={district}>
                            {district}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className="listing-form-label">{t("realestate.form.addressLabel")}</label>
                  <input
                    value={getSpecValue(specs, "Адрес")}
                    onChange={(e) =>
                      updateSpecByName(setSpecs, "Адрес", e.target.value)
                    }
                    placeholder={t("form.streetPlaceholder")}
                    className="listing-form-input"
                  />
                </div>

                <RealEstateMapPin
                  city={form.location}
                  geo={geo}
                  setGeo={setGeo}
                />

                {form.subcategory === "Новостройки" && developments.length > 0 ? (
                  <div>
                    <label className="listing-form-label">{t("realestate.form.complexLabel")}</label>
                    <select
                      value={getSpecValue(specs, "ЖК")}
                      onChange={(e) =>
                        updateSpecByName(setSpecs, "ЖК", e.target.value)
                      }
                      className="listing-form-select"
                    >
                      <option value="">{t("realestate.form.selectComplex")}</option>
                      {developments.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                {fieldError("location")}
              </div>
            </div>

            <div className="listing-form-card overflow-hidden" data-field="specs">
              <div className="listing-form-card__head">
                <div className="listing-form-card__title">
                  <ListChecks className="w-5 h-5 text-sun" />
                  {t("realestate.form.paramsSectionTitle")}
                </div>
              </div>

              {coreFields.length > 0 && (
                <RealEstateListingSpecFields
                  fields={coreFields}
                  onUpdateByName={(name, value) => updateSpecByName(setSpecs, name, value)}
                />
              )}
              {optionalFields.length > 0 && (
                <details className="market-form__optional">
                  <summary>{t("listing.specsShowMore", { count: optionalFields.length })}</summary>
                  <RealEstateListingSpecFields
                    fields={optionalFields}
                    onUpdateByName={(name, value) => updateSpecByName(setSpecs, name, value)}
                  />
                </details>
              )}
              <div className="px-4">{fieldError("specs")}</div>
            </div>
          </>
        )}

        {wizard.current === 1 && <ListingFormPhotosSection
          photosCount={photosCount}
          photoLimit={photoLimit}
          minPhotos={minPhotos}
          error={(wizard.error?.field === "photos" ? wizard.error.message : "") || photoError}
          existingImages={existingImages}
          previews={previews}
          isDragOver={isDragOver}
          compressing={compressing}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            onFiles(e.dataTransfer.files);
          }}
          onInputFiles={onInputFiles}
          onRemoveExisting={removeExistingImage}
          onRemoveNew={removeFile}
          onClearNew={clearNewFiles}
          onMoveExisting={onMoveExisting}
          onMoveNew={onMoveNew}
          onMakeCoverExisting={onMakeCoverExisting}
          onMakeCoverNew={onMakeCoverNew}
        />}

        {wizard.current === 2 && (
          <>
            <div className="listing-form-card">
              <div className="listing-form-card__head">
                <div className="listing-form-card__title">
                  <Info className="w-5 h-5 text-sun" />
                  {t("realestate.form.priceDescSectionTitle")}
                </div>
              </div>

              <div className="listing-form-card__body space-y-4">
                <div data-field="title">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <label htmlFor="property-title" className="listing-form-label listing-form-label-required">
                      {t("form.title")}
                    </label>
                    <button
                      type="button"
                      onClick={handleSuggestTitle}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sun hover:text-sun-700"
                    >
                      <PencilLine className="w-3.5 h-3.5" />
                      {t("form.generateTitle")}
                    </button>
                  </div>
                  <input
                    id="property-title"
                    aria-invalid={wizard.error?.field === "title"}
                    value={form.title}
                    onChange={(e) =>
                      setField("title", e.target.value.slice(0, TITLE_MAX))
                    }
                    placeholder={t("form.reTitlePlaceholder")}
                    className="listing-form-input"
                  />
                  <div className="listing-form-meta">
                    {form.title.length}/{TITLE_MAX}
                  </div>
                  {fieldError("title")}
                </div>

                <div data-field="price">
                  <label htmlFor="property-price" className="listing-form-label listing-form-label-required">
                    {t("form.price")}
                  </label>
                  <div className="listing-form-price-wrap">
                    <input
                      id="property-price"
                      aria-invalid={wizard.error?.field === "price"}
                      value={form.price}
                      onChange={(e) =>
                        setField("price", formatPriceInput(e.target.value))
                      }
                      onPaste={(e) => {
                        e.preventDefault();
                        setField(
                          "price",
                          formatPriceInput(e.clipboardData.getData("text"))
                        );
                      }}
                      placeholder={t("form.rePricePlaceholder")}
                      inputMode="numeric"
                      autoComplete="off"
                    />
                    <span className="listing-form-price-suffix">{t("price.currency")}</span>
                  </div>
                  {fieldError("price")}
                </div>

                <PriceAdequacyBadge item={pricePreviewListing} />

                <div data-field="description">
                  <label htmlFor="property-description" className="listing-form-label">{t("form.description")}</label>
                  <textarea
                    id="property-description"
                    value={form.description}
                    onChange={(e) =>
                      setField("description", e.target.value.slice(0, DESC_MAX))
                    }
                    placeholder={t("form.reDescPlaceholder")}
                    className="listing-form-textarea"
                  />
                  <div className="listing-form-meta">
                    {form.description.length}/{DESC_MAX}
                  </div>
                  {fieldError("description")}
                </div>
              </div>
            </div>
            {requirePhone && !hasPhone && (
              <div className="listing-form-card p-4 space-y-2" data-field="phone">
                <p>{t("listing.phoneNeeded")}</p>
                <Link to="/profile?tab=profile" className="market-link">{t("listing.goAddPhone")}</Link>
                {fieldError("phone")}
              </div>
            )}
            {cardPreview && (
              <details className="listing-form-preview-mobile lg:hidden">
                <summary>{t("listing.previewShow")}</summary>
                <ListingFormPreview item={cardPreview} />
              </details>
            )}
          </>
        )}
        <ListingFormStepActions
          steps={steps}
          current={wizard.current}
          onBack={() => wizard.moveTo(wizard.current - 1)}
          saving={saving}
          compressing={compressing}
          isEdit={isEdit}
        />
      </section>

      <ListingFormPublicationSidebar
        categoryTitle={t("categories.realestate")}
        subcategory={form.subcategory}
        checks={sidebarChecks}
        showPublish={false}
        canPublish={canPublish}
        publishHint={publishHint}
        saving={saving}
        resetDisabled={saving || compressing}
        isEdit={isEdit}
        onReset={onReset}
        requirePhone={requirePhone}
        hasPhone={hasPhone}
        previewItem={cardPreview}
        moderationHint={!isEdit ? t("listing.moderationLikelyHint") : null}
        footerNote={
          isEdit ? t("listing.editModerationHint") : t("listing.publishHint")
        }
      />
    </form>
  );
}

export function isRealEstateWizardCategory(catKey) {
  return catKey === "realestate";
}

export { buildRealEstateSuggestedTitle as buildSuggestedTitle };
