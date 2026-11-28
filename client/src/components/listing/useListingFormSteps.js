import React from "react";
import { validateListingForm } from "../../lib/listingFormValidation";

export default function useListingFormSteps({ steps, validationData, onSubmit, invalidField, error }) {
  const [current, setCurrent] = React.useState(0);
  const [localError, setLocalError] = React.useState(null);
  const formRef = React.useRef(null);
  const pendingFocus = React.useRef(null);

  function focusStep(field) {
    const section = field ? formRef.current?.querySelector(`[data-field="${field}"]`) : null;
    const target = section?.querySelector('input:not([type="hidden"]), textarea, select')
      || section?.querySelector("button:not(:disabled), a[href]")
      || formRef.current?.querySelector("[data-step-heading]");
    target?.focus();
    if (section) section.scrollIntoView({ block: "nearest" });
  }

  function moveTo(index, field = "") {
    setLocalError(null);
    if (index === current) {
      focusStep(field);
      return;
    }
    pendingFocus.current = field;
    setCurrent(index);
  }

  React.useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    focusStep(pendingFocus.current);
    pendingFocus.current = null;
  }, [current]);

  React.useEffect(() => {
    if (!invalidField || !error) return;
    const index = steps.findIndex((step) => step.fields.includes(invalidField));
    if (index !== -1) moveTo(index, invalidField);
  }, [invalidField, error]);

  function submit(event) {
    event.preventDefault();
    const last = current === steps.length - 1;
    const result = validateListingForm({
      ...validationData,
      fields: last ? undefined : steps[current].fields,
    });
    if (result.field) {
      const index = steps.findIndex((step) => step.fields.includes(result.field));
      if (index !== -1) moveTo(index, result.field);
      setLocalError(result);
      return;
    }
    setLocalError(null);
    if (last) onSubmit(event);
    else moveTo(current + 1);
  }

  const currentError = localError
    ? validateListingForm({ ...validationData, fields: [localError.field] })
    : invalidField && error && { field: invalidField, message: error };

  return {
    current,
    error: currentError?.field ? currentError : null,
    formRef,
    moveTo,
    submit,
  };
}
