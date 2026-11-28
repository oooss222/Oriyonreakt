import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { goToAuth } from "../lib/auth";
import {
  SPEC_DEPENDENCIES,
  LOCATIONS,
  PRICE_MAX_DIGITS,
  formatPriceInput,
  getPriceDigits,
} from "../data/specOptions";
import {
  CATS,
  TITLE_MAX,
  DESC_MAX,
  buildSpecTemplate,
  mergeSpecsWithExisting,
  compactSpecsForSubmit,
  filterSpecsToTemplate,
} from "../data/listingCategories";
import { getListingPhotoLimit, getListingMinPhotos } from "../lib/listingPhotoLimits";
import { useUnsavedChanges } from "../lib/useUnsavedChanges";
import { REAL_ESTATE_CAT } from "../data/realEstate";
import RealEstateListingWizard, {
  isRealEstateWizardCategory,
} from "./RealEstateListingWizard";
import ListingFormSpecFields, {
  areListingSpecsComplete,
} from "./listing/ListingFormSpecFields";
import ListingFormPhotosSection from "./listing/ListingFormPhotosSection";
import ListingFormPublicationSidebar from "./listing/ListingFormPublicationSidebar";
import ListingFormMobilePublishBar from "./listing/ListingFormMobilePublishBar";
import ListingSubmitResult from "./listing/ListingSubmitResult";
import ListingCategoryPicker from "./listing/ListingCategoryPicker";
import {
  validateListingForm,
  buildPublishHintParts,
  areRealEstateCoreSpecsComplete,
} from "../lib/listingFormValidation";
import {
  clearListingDraft,
  clearRemoteListingDraft,
} from "../lib/listingFormDraft";
import {
  buildListingSuggestedTitle,
  canSuggestListingTitle,
} from "../lib/listingFormTitles";
import {
  mergeUserIntoStorage,
  readStoredUser,
  userHasSellerPhone,
} from "../lib/sellerContact";
import { compressImageFiles, moveArrayItem } from "../lib/imageCompress";
import { getListingFormErrorMessage } from "../lib/listingFormErrors";
import ListingGuidedForm, {
  isGuidedWizardCategory,
} from "./listing/ListingGuidedForm";
import { useI18n } from "../i18n";
import {
  Info,
  PencilLine,
  ListChecks,
  MapPin,
} from "lucide-react";

const LISTING_FORM_ID = "listing-form";

function scrollToField(field) {
  if (!field || typeof document === "undefined") return;
  const el =
    document.querySelector(`[data-field="${field}"]`) ||
    document.getElementById(LISTING_FORM_ID);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
}

export default function ListingForm({
  mode = "create",
  listingId = null,
  initialData = null,
  initialCat = "",
  onSuccess,
  backTo = "/profile?tab=my",
}) {
  const nav = useNavigate();
  const { t } = useI18n();
  const token = localStorage.getItem("auth_token") || "";
  const isEdit = mode === "edit";

  const startCat =
    initialCat && CATS[initialCat] ? initialCat : "transport";

  const [form, setForm] = React.useState({
    title: "",
    price: "",
    location: "Душанбе",
    cat: startCat,
    subcategory: CATS[startCat]?.subs?.[0] || "",
    description: "",
  });

  const [specs, setSpecs] = React.useState(() =>
    buildSpecTemplate(startCat, CATS[startCat]?.subs?.[0] || "")
  );
  const [existingImages, setExistingImages] = React.useState([]);
  const [files, setFiles] = React.useState([]);
  const [previews, setPreviews] = React.useState([]);
  const [err, setErr] = React.useState("");
  const [photoError, setPhotoError] = React.useState("");
  const [loading, setLoading] = React.useState(isEdit);
  const [saving, setSaving] = React.useState(false);
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [geo, setGeo] = React.useState(null);
  const [hasPhone, setHasPhone] = React.useState(() =>
    userHasSellerPhone(readStoredUser())
  );
  const [submitResult, setSubmitResult] = React.useState(null);
  const [compressing, setCompressing] = React.useState(false);
  const [invalidField, setInvalidField] = React.useState("");
  const [categoryPicked, setCategoryPicked] = React.useState(
    () => Boolean(isEdit || (initialCat === REAL_ESTATE_CAT && CATS[initialCat]))
  );
  const [editBaseline, setEditBaseline] = React.useState(null);
  const skipLeaveRef = React.useRef(false);

  const applyCategorySpecs = React.useCallback(
    (catKey, subcategory, existingSpecs = []) => {
      const template = buildSpecTemplate(catKey, subcategory);
      setSpecs(mergeSpecsWithExisting(template, existingSpecs));
    },
    []
  );

  React.useEffect(() => {
    if (isEdit || !initialCat || !CATS[initialCat]) return;

    setForm((state) => ({
      ...state,
      cat: initialCat,
      subcategory: "",
      location: initialCat === REAL_ESTATE_CAT ? "Душанбе" : state.location,
    }));
    applyCategorySpecs(initialCat, "");
  }, [initialCat, isEdit, applyCategorySpecs]);

  React.useEffect(() => {
    if (!isEdit || !initialData) return;

    const cat = initialData.cat || "transport";
    const catConfig = CATS[cat];
    const subcategory =
      initialData.subcategory || catConfig?.subs?.[0] || "";

    setForm({
      title: initialData.title || "",
      price: initialData.price
        ? formatPriceInput(getPriceDigits(String(initialData.price)))
        : "",
      location: initialData.location || initialData.city || LOCATIONS[0],
      cat,
      subcategory,
      description: initialData.description || "",
    });

    const images = Array.isArray(initialData.images) ? initialData.images : [];
    setExistingImages(
      images.map((img) => ({
        url: img.url || img,
        alt: img.alt || initialData.title || "",
      }))
    );

    applyCategorySpecs(
      cat,
      subcategory,
      Array.isArray(initialData.specs) ? initialData.specs : []
    );

    if (initialData.reLat != null && initialData.reLng != null) {
      setGeo({ lat: initialData.reLat, lng: initialData.reLng });
    }

    setLoading(false);
  }, [isEdit, initialData, applyCategorySpecs]);

  React.useEffect(() => {
    if (!isEdit || loading) return;
    // Capture once after the listing has been hydrated into state.
    setEditBaseline(
      JSON.stringify({
        form,
        specs,
        geo,
        existingImages,
        fileCount: files.length,
      })
    );
  }, [isEdit, loading]);

  React.useEffect(() => {
    if (isEdit) return undefined;

    clearListingDraft();
    if (token) clearRemoteListingDraft(token);

    return undefined;
  }, [isEdit, token]);

  React.useEffect(() => {
    if (!token) return undefined;

    let alive = true;

    api
      .me(token)
      .then((user) => {
        if (!alive || !user) return;
        mergeUserIntoStorage(user);
        setHasPhone(userHasSellerPhone(user));
      })
      .catch(() => {
        if (alive) setHasPhone(userHasSellerPhone(readStoredUser()));
      });

    return () => {
      alive = false;
    };
  }, [token]);

  React.useEffect(() => {
    if (!files.length) {
      setPreviews([]);
      return;
    }

    let alive = true;

    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          })
      )
    ).then((arr) => {
      if (alive) setPreviews(arr);
    });

    return () => {
      alive = false;
    };
  }, [files]);

  const setField = (key, value) => {
    setForm((state) => ({
      ...state,
      [key]: value,
    }));
  };

  const priceDigits = getPriceDigits(form.price);

  const handlePriceChange = (rawValue) => {
    setField("price", formatPriceInput(rawValue));
  };

  const applyPickedCategory = (catKey, subcategory) => {
    const nextLimit = getListingPhotoLimit(catKey);
    const trimmedExistingCount = Math.min(existingImages.length, nextLimit);

    setForm((state) => ({
      ...state,
      cat: catKey,
      subcategory: subcategory || "",
      location: catKey === REAL_ESTATE_CAT ? "Душанбе" : state.location,
    }));
    setExistingImages((current) => current.slice(0, nextLimit));
    setFiles((current) =>
      current.slice(0, Math.max(0, nextLimit - trimmedExistingCount))
    );
    applyCategorySpecs(catKey, subcategory || "", []);
    setCategoryPicked(true);
  };

  const handleCatChange = (catKey) => {
    const nextLimit = getListingPhotoLimit(catKey);
    const trimmedExistingCount = Math.min(existingImages.length, nextLimit);

    setForm((state) => ({
      ...state,
      cat: catKey,
      subcategory: "",
    }));
    setExistingImages((current) => current.slice(0, nextLimit));
    setFiles((current) =>
      current.slice(0, Math.max(0, nextLimit - trimmedExistingCount))
    );
    applyCategorySpecs(catKey, "", []);
  };

  const handleSubcategoryChange = (subcategory) => {
    const currentValues = compactSpecsForSubmit(
      filterSpecsToTemplate(form.cat, subcategory, specs)
    );

    setForm((state) => ({
      ...state,
      subcategory,
    }));

    applyCategorySpecs(form.cat, subcategory, currentValues);
  };

  const onFiles = async (list) => {
    if (compressing || saving) return;
    const photoLimit = getListingPhotoLimit(form.cat);
    const arr = Array.from(list || []).filter((file) =>
      file.type.startsWith("image/") || /\.heic$/i.test(file.name || "")
    );

    const total = existingImages.length + files.length + arr.length;

    if (total > photoLimit) {
      setPhotoError(t("form.maxPhotos", { count: photoLimit }));
      return;
    }

    setPhotoError("");
    setCompressing(true);

    try {
      const { files: compressed, unsupported } = await compressImageFiles(arr);
      const heicWarning = unsupported.length
        ? t("listing.photosHeicUnsupported")
        : "";

      // Create mode + auth: upload early so photos persist if the user retries submit
      if (!isEdit && token && compressed.length) {
        try {
          const formData = new FormData();
          compressed.forEach((file) => formData.append("images", file));
          const uploaded = await api.uploadImages(token, formData);
          const urls = (uploaded?.urls || []).map((url) => ({
            url,
            alt: form.title.trim(),
          }));

          if (!urls.length) {
            throw new Error(t("listing.errorPhotoRejected"));
          }

          setExistingImages((current) =>
            [...current, ...urls].slice(0, photoLimit)
          );
          setPhotoError(heicWarning);
          return;
        } catch (uploadError) {
          // Keep photos locally if upload fails; user can retry on submit
          setFiles((current) =>
            [...current, ...compressed].slice(
              0,
              photoLimit - existingImages.length
            )
          );
          setPhotoError(
            getListingFormErrorMessage(
              uploadError,
              t,
              uploadError?.message || t("listing.createError")
            )
          );
          return;
        }
      }

      setFiles((current) =>
        [...current, ...compressed].slice(0, photoLimit - existingImages.length)
      );
      setPhotoError(heicWarning);
    } catch (error) {
      setPhotoError(
        getListingFormErrorMessage(
          error,
          t,
          error?.message || t("listing.createError")
        )
      );
    } finally {
      setCompressing(false);
    }
  };

  const onInputFiles = (event) => {
    onFiles(event.target.files);
    event.target.value = "";
  };

  const removeFile = (index) => {
    setFiles((arr) => arr.filter((_, i) => i !== index));
    setPreviews((arr) => arr.filter((_, i) => i !== index));
  };

  const removeExistingImage = (index) => {
    setExistingImages((arr) => arr.filter((_, i) => i !== index));
  };

  const clearNewFiles = () => {
    setFiles([]);
    setPreviews([]);
  };

  const moveExistingImage = (from, to) => {
    setExistingImages((arr) => moveArrayItem(arr, from, to));
  };

  const moveNewFile = (from, to) => {
    setFiles((arr) => moveArrayItem(arr, from, to));
    setPreviews((arr) => moveArrayItem(arr, from, to));
  };

  const makeCoverExisting = (index) => {
    if (index <= 0) return;
    setExistingImages((arr) => moveArrayItem(arr, index, 0));
  };

  const makeCoverNew = (index) => {
    setFiles((arr) => moveArrayItem(arr, index, 0));
    setPreviews((arr) => moveArrayItem(arr, index, 0));
  };

  const removeSpecRow = (index) => {
    const row = specs[index];
    if (row?.locked) return;

    setSpecs((state) => state.filter((_, i) => i !== index));
  };

  const updateSpec = (index, key, value) => {
    setSpecs((state) => {
      let next = state.map((row, i) =>
        i === index ? { ...row, [key]: value } : row
      );

      if (key === "value") {
        const changedName = next[index]?.name;
        const dependentNames = SPEC_DEPENDENCIES[changedName] || [];

        if (dependentNames.length > 0) {
          next = next.map((row) =>
            dependentNames.includes(row.name) ? { ...row, value: "" } : row
          );
        }
      }

      return next;
    });
  };

  const resetForm = () => {
    setPhotoError("");
    if (isEdit && initialData) {
      const cat = initialData.cat || "transport";
      const catConfig = CATS[cat];
      const subcategory =
        initialData.subcategory || catConfig?.subs?.[0] || "";

      setForm({
        title: initialData.title || "",
        price: initialData.price
          ? formatPriceInput(getPriceDigits(String(initialData.price)))
          : "",
        location: initialData.location || initialData.city || LOCATIONS[0],
        cat,
        subcategory,
        description: initialData.description || "",
      });

      const images = Array.isArray(initialData.images) ? initialData.images : [];
      setExistingImages(
        images.map((img) => ({
          url: img.url || img,
          alt: img.alt || initialData.title || "",
        }))
      );

      applyCategorySpecs(
        cat,
        subcategory,
        Array.isArray(initialData.specs) ? initialData.specs : []
      );
    } else {
      setForm({
        title: "",
        price: "",
        location: "Душанбе",
        cat: "transport",
        subcategory: CATS.transport.subs[0],
        description: "",
      });
      applyCategorySpecs("transport", CATS.transport.subs[0]);
      setExistingImages([]);
    }

    setFiles([]);
    setPreviews([]);
    setErr("");

    if (!isEdit) {
      clearListingDraft();
      clearRemoteListingDraft(token);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setErr("");

    if (!token) {
      goToAuth(nav, `${window.location.pathname}${window.location.search}`);
      return;
    }

    if (saving || compressing) return;

    if (!isEdit && !hasPhone) {
      setErr(t("listing.phoneRequired"));
      setInvalidField("phone");
      scrollToField("phone");
      return;
    }

    const validation = validateListingForm({
      form,
      specs,
      existingImages,
      files,
      isRealEstate: isRealEstateWizardCategory(form.cat),
      t,
    });

    if (validation.message) {
      setErr(validation.message);
      setInvalidField(validation.field || "");
      scrollToField(validation.field);
      return;
    }

    setInvalidField("");

    const compactSpecs = compactSpecsForSubmit(specs);

    try {
      setSaving(true);

      let uploadedImages = [];

      if (files.length) {
        const formData = new FormData();
        files.forEach((file) => formData.append("images", file));
        const uploaded = await api.uploadImages(token, formData);
        uploadedImages = (uploaded?.urls || []).map((url) => ({
          url,
          alt: form.title.trim(),
        }));
      }

      const allImages = [
        ...existingImages.map((img) => ({
          url: img.url,
          alt: img.alt || form.title.trim(),
        })),
        ...uploadedImages,
      ];

      const payload = {
        title: form.title.trim(),
        price: getPriceDigits(form.price)
          ? formatPriceInput(form.price)
          : "",
        location: LOCATIONS.includes(form.location)
          ? form.location
          : form.location || LOCATIONS[0],
        cat: form.cat.trim(),
        subcategory: form.subcategory.trim(),
        description: form.description || "",
        specs: compactSpecs,
        images: allImages,
        lat: geo?.lat,
        lng: geo?.lng,
      };

      const result = isEdit
        ? await api.updateListing(token, listingId, payload)
        : await api.createListing(token, payload);

      if (!isEdit) {
        clearListingDraft();
        clearRemoteListingDraft(token);
        setSubmitResult(result);
        return;
      }

      skipLeaveRef.current = true;
      onSuccess?.(result);
    } catch (error) {
      const field = error?.details?.field;
      setInvalidField(field === "subcategory" || field === "cat" ? "category" : field || "");
      setErr(
        getListingFormErrorMessage(
          error,
          t,
          isEdit ? t("listing.saveError") : t("listing.createError")
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const requestFormSubmit = () => {
    const el = document.getElementById(LISTING_FORM_ID);
    if (typeof el?.requestSubmit === "function") {
      el.requestSubmit();
      return;
    }
    el?.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  };

  const cat = CATS[form.cat];
  const subs = cat?.subs || [];
  const photosCount = existingImages.length + previews.length;
  const photoLimit = getListingPhotoLimit(form.cat);
  const minPhotos = getListingMinPhotos(form.cat);
  const useRealEstateWizard = isRealEstateWizardCategory(form.cat);
  const useGuidedWizard = isGuidedWizardCategory(form.cat);
  const specsComplete = useRealEstateWizard
    ? areRealEstateCoreSpecsComplete(form, specs)
    : areListingSpecsComplete(specs);

  const previewItem = React.useMemo(
    () => ({
      title: form.title,
      price: form.price,
      location: form.location,
      cat: form.cat,
      images: [
        ...existingImages,
        ...previews.map((url) => ({ url })),
      ],
      createdAt: new Date().toISOString(),
    }),
    [form.title, form.price, form.location, form.cat, existingImages, previews]
  );
  const hasTitle = Boolean(form.title.trim());
  const hasPrice = Boolean(priceDigits.length);
  const hasPhotos = photosCount >= minPhotos;
  const hasLocation = Boolean(form.location?.trim());
  const hasSubcategory = Boolean(form.subcategory?.trim());
  const phoneOk = isEdit || hasPhone;
  const editSnapshot = JSON.stringify({
    form,
    specs,
    geo,
    existingImages,
    fileCount: files.length,
  });
  const isDirty =
    isEdit &&
    !loading &&
    !saving &&
    !skipLeaveRef.current &&
    editBaseline != null &&
    editSnapshot !== editBaseline;
  useUnsavedChanges(isDirty);
  const canPublish =
    hasTitle &&
    hasPrice &&
    hasPhotos &&
    hasLocation &&
    hasSubcategory &&
    specsComplete &&
    phoneOk &&
    !saving;

  const publishHintParts = buildPublishHintParts({
    form,
    specs,
    photosCount,
    minPhotos,
    isRealEstate: useRealEstateWizard,
    t,
  });
  if (!phoneOk) publishHintParts.unshift(t("listing.phoneHintShort"));
  const publishHint = publishHintParts.length
    ? `${t("form.fillPrefix")} ${publishHintParts.join(", ")}`
    : "";

  const progressItems = [
    {
      key: "title",
      label: t("form.title"),
      ok: hasTitle,
      detail: hasTitle ? t("form.specsFilled") : t("form.hintTitle"),
    },
    {
      key: "photos",
      label: t("form.photos"),
      ok: hasPhotos,
      detail: `${photosCount}/${photoLimit}`,
    },
    {
      key: "specs",
      label: t("form.specs"),
      ok: specsComplete,
      detail: specsComplete ? t("form.specsFilled") : t("form.specsEmpty"),
    },
    {
      key: "price",
      label: t("form.price"),
      ok: hasPrice,
      detail: hasPrice
        ? `${formatPriceInput(form.price)} ${t("price.currency")}`
        : t("form.priceEmpty"),
    },
    {
      key: "location",
      label: t("form.location"),
      ok: hasLocation,
      detail: form.location || t("listing.noLocation"),
    },
  ];
  const progressDone = progressItems.filter((item) => item.ok).length;
  const progressTotal = progressItems.length;
  const progressLabel = t("listing.filledProgress", {
    done: progressDone,
    total: progressTotal,
  });

  const suggestListingTitle = () => {
    setField("title", buildListingSuggestedTitle(form.cat, specs));
  };

  if (loading) {
    return (
      <div className="container-x py-6">
        <div className="rounded-2xl border bg-white p-6 text-center">
          {t("common.loading")}
        </div>
      </div>
    );
  }

  if (submitResult) {
    return (
      <ListingSubmitResult
        listing={submitResult}
        onEditAgain={() => {
          const id = submitResult.id || submitResult._id;
          if (id) nav(`/edit/${id}`);
          else setSubmitResult(null);
        }}
      />
    );
  }

  const subcategoryLabel = form.subcategory.includes(" — ")
    ? form.subcategory.split(" — ").slice(1).join(" — ")
    : form.subcategory;
  const showNarrowLayout = !isEdit && !categoryPicked;
  const showPageError = Boolean(err) && (!invalidField || (!useGuidedWizard && !useRealEstateWizard));

  return (
    <div
      className={`listing-form-page min-h-[calc(100vh-4rem)] ${
        showNarrowLayout ? "listing-form-page--narrow" : "listing-form-page--wide"
      }`}
    >
      <div className="listing-form-header">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-ink">
          {isEdit ? t("listing.editForm") : t("listing.createForm")}
        </h1>

        {(isEdit || !categoryPicked) && (
          <p className="max-w-2xl text-sm text-ink-400 md:text-base">
            {t(isEdit ? "listing.editHint" : "listing.createHint")}
          </p>
        )}

        {(isEdit || categoryPicked) && !useGuidedWizard && !useRealEstateWizard ? (
          <div className="listing-form-progress">
            <div
              className="listing-form-progress__bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progressTotal}
              aria-valuenow={progressDone}
              aria-label={progressLabel}
            >
              <span
                style={{
                  width: `${Math.round((progressDone / progressTotal) * 100)}%`,
                }}
              />
            </div>
            <span>{progressLabel}</span>
          </div>
        ) : null}

        {categoryPicked && !isEdit && useRealEstateWizard ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="listing-form-cat-chip">
              {cat?.img ? (
                <img
                  src={cat.img}
                  alt=""
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : null}
              <span className="font-semibold text-ink">
                {[cat?.shortTitle || cat?.title || form.cat, subcategoryLabel]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setCategoryPicked(false)}
              disabled={saving || compressing}
              className="text-sm font-medium text-sun hover:text-sun-700"
            >
              {t("listing.changeCategory")}
            </button>
          </div>
        ) : null}

        {isEdit ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              to={backTo}
              className="inline-flex text-sm text-ink-400 hover:text-ink transition"
            >
              {t("form.back")}
            </Link>
          </div>
        ) : null}
      </div>

      {showPageError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-2xl border border-red-200 bg-red-50 text-red-700 p-4 space-y-2"
        >
          <p>{err}</p>
          {!hasPhone && !isEdit ? (
            <Link
              to="/profile?tab=profile"
              className="inline-flex text-sm font-semibold text-sun-700 hover:underline"
            >
              {t("listing.goAddPhone")}
            </Link>
          ) : null}
        </div>
      ) : null}

      {!isEdit && !categoryPicked ? (
        <ListingCategoryPicker
          initialCat={initialCat}
          onSelect={(catKey, subcategory) =>
            applyPickedCategory(catKey, subcategory)
          }
        />
      ) : null}

      {(!isEdit && !categoryPicked) ? null : useRealEstateWizard ? (
        <RealEstateListingWizard
          form={form}
          setForm={setForm}
          specs={specs}
          setSpecs={setSpecs}
          geo={geo}
          setGeo={setGeo}
          files={files}
          previews={previews}
          existingImages={existingImages}
          onFiles={onFiles}
          onInputFiles={onInputFiles}
          removeFile={removeFile}
          removeExistingImage={removeExistingImage}
          clearNewFiles={clearNewFiles}
          onMoveExisting={moveExistingImage}
          onMoveNew={moveNewFile}
          onMakeCoverExisting={makeCoverExisting}
          onMakeCoverNew={makeCoverNew}
          compressing={compressing}
          photoLimit={photoLimit}
          onSubmit={submit}
          saving={saving}
          isEdit={isEdit}
          onReset={resetForm}
          formId={LISTING_FORM_ID}
          requirePhone={!isEdit}
          hasPhone={hasPhone}
          previewItem={previewItem}
          invalidField={invalidField}
          error={err}
          photoError={photoError}
        />
      ) : useGuidedWizard ? (
        <ListingGuidedForm
          form={form}
          setForm={setForm}
          specs={specs}
          onUpdateSpec={updateSpec}
          onRemoveSpec={removeSpecRow}
          previews={previews}
          existingImages={existingImages}
          onInputFiles={onInputFiles}
          removeFile={removeFile}
          removeExistingImage={removeExistingImage}
          clearNewFiles={clearNewFiles}
          onMoveExisting={moveExistingImage}
          onMoveNew={moveNewFile}
          onMakeCoverExisting={makeCoverExisting}
          onMakeCoverNew={makeCoverNew}
          compressing={compressing}
          isDragOver={isDragOver}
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
          photoLimit={photoLimit}
          onSubmit={submit}
          formId={LISTING_FORM_ID}
          invalidField={invalidField}
          error={err}
          photoError={photoError}
          saving={saving}
          previewItem={previewItem}
          isEdit={isEdit}
          requirePhone={!isEdit}
          hasPhone={hasPhone}
          categoryTitle={cat?.shortTitle || cat?.title || form.cat}
          subcategoryLabel={subcategoryLabel}
          categoryImage={cat?.img || ""}
          onChangeCategory={() => setCategoryPicked(false)}
          sidebar={
            <ListingFormPublicationSidebar
              categoryTitle={cat?.shortTitle || cat?.title}
              subcategory={subcategoryLabel}
              checks={progressItems}
              progressLabel={progressLabel}
              showPublish={false}
              canPublish={canPublish}
              publishHint={publishHint}
              saving={saving}
              resetDisabled={saving || compressing}
              isEdit={isEdit}
              onReset={resetForm}
              requirePhone={!isEdit}
              hasPhone={hasPhone}
              previewItem={previewItem}
              moderationHint={!isEdit ? t("listing.moderationLikelyHint") : null}
              footerNote={
                isEdit
                  ? t("listing.editModerationHint")
                  : t("listing.publishHint")
              }
            />
          }
        />
      ) : (
      <form
        id={LISTING_FORM_ID}
        onSubmit={submit}
        className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] gap-5"
      >
        <section className="space-y-5 min-w-0">
          <div className="listing-form-card" data-field="title">
            <div className="listing-form-card__head">
              <div className="listing-form-card__title">
                <Info className="w-5 h-5 text-sun" />
                {t("form.basicInfo")}
              </div>
            </div>

            <div className="listing-form-card__body">
              <div>
                <div className="flex items-center justify-between gap-3 mb-1">
                  <label className="listing-form-label listing-form-label-required">
                    {t("form.title")}
                  </label>
                  {canSuggestListingTitle(form.cat) ? (
                    <button
                      type="button"
                      onClick={suggestListingTitle}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sun hover:text-sun-700"
                    >
                      <PencilLine className="w-3.5 h-3.5" />
                      {t("form.generateTitle")}
                    </button>
                  ) : null}
                </div>
                <input
                  value={form.title}
                  onChange={(e) =>
                    setField("title", e.target.value.slice(0, TITLE_MAX))
                  }
                  placeholder={t("form.titlePlaceholder")}
                  className="listing-form-input"
                />
                <div className="listing-form-meta">
                  {form.title.length}/{TITLE_MAX}
                </div>
              </div>

              <div>
                <label className="listing-form-label listing-form-label-required">
                  {t("form.price")}
                </label>
                <div className="listing-form-price-wrap">
                  <input
                    value={form.price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    onPaste={(e) => {
                      e.preventDefault();
                      handlePriceChange(e.clipboardData.getData("text"));
                    }}
                    placeholder={t("form.pricePlaceholder")}
                    inputMode="numeric"
                    autoComplete="off"
                  />
                  <span className="listing-form-price-suffix">{t("price.currency")}</span>
                </div>
                <div className="listing-form-meta">
                  {priceDigits.length}/{PRICE_MAX_DIGITS} {t("form.digits")}
                </div>
              </div>

              <div>
                <label className="listing-form-label">{t("form.location")}</label>
                <div className="listing-form-location-segment">
                  {LOCATIONS.map((city) => {
                    const active = form.location === city;

                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => setField("location", city)}
                        className={`listing-form-location-btn ${
                          active ? "listing-form-location-btn--active" : ""
                        }`}
                      >
                        <MapPin className="w-4 h-4" />
                        {city}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="listing-form-label">{t("form.category")}</label>
                  <select
                    value={form.cat}
                    onChange={(e) => handleCatChange(e.target.value)}
                    className="listing-form-select"
                  >
                    {Object.entries(CATS).map(([key, value]) => (
                      <option key={key} value={key}>
                        {value.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="listing-form-label">{t("form.subcategory")}</label>
                  <select
                    value={form.subcategory}
                    onChange={(e) => handleSubcategoryChange(e.target.value)}
                    className="listing-form-select"
                  >
                    {cat?.subGroups ? (
                      <>
                        {cat.subGroups.map(({ group, items }) => (
                          <optgroup key={group} label={group}>
                            {items.map((item) => (
                              <option key={item} value={`${group} — ${item}`}>
                                {item}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                        {subs
                          .filter((sub) => !sub.includes(" — "))
                          .map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))}
                      </>
                    ) : (
                      subs.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="listing-form-label">{t("form.description")}</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setField("description", e.target.value.slice(0, DESC_MAX))
                  }
                  placeholder={t("form.descriptionPlaceholder")}
                  className="listing-form-textarea"
                />
                <div className="listing-form-meta">
                  {form.description.length}/{DESC_MAX}
                </div>
              </div>
            </div>
          </div>

          <ListingFormPhotosSection
            error={photoError}
            photosCount={photosCount}
            photoLimit={photoLimit}
            minPhotos={minPhotos}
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
            onMoveExisting={moveExistingImage}
            onMoveNew={moveNewFile}
            onMakeCoverExisting={makeCoverExisting}
            onMakeCoverNew={makeCoverNew}
          />

          <div className="listing-form-card overflow-hidden" data-field="specs">
            <div className="listing-form-card__head">
              <div className="listing-form-card__title">
                <ListChecks className="w-5 h-5 text-sun" />
                {t("form.specs")}
              </div>
            </div>

            <ListingFormSpecFields
              specs={specs}
              onUpdate={updateSpec}
              onRemove={removeSpecRow}
              invalid={invalidField === "specs"}
            />
          </div>
        </section>

        <ListingFormPublicationSidebar
          categoryTitle={cat?.title}
          subcategory={form.subcategory}
          checks={progressItems}
          progressLabel={progressLabel}
          canPublish={canPublish}
          publishHint={publishHint}
          saving={saving}
          isEdit={isEdit}
          onReset={resetForm}
          requirePhone={!isEdit}
          hasPhone={hasPhone}
          previewItem={previewItem}
          moderationHint={!isEdit ? t("listing.moderationLikelyHint") : null}
          footerNote={
            isEdit
              ? t("listing.editModerationHint")
              : t("listing.publishHint")
          }
        />
      </form>
      )}

      <ListingFormMobilePublishBar
        canPublish={canPublish}
        saving={saving}
        isEdit={isEdit}
        publishHint={publishHint}
        onPublish={requestFormSubmit}
        visible={(isEdit || categoryPicked) && !useGuidedWizard && !useRealEstateWizard}
      />
    </div>
  );
}
