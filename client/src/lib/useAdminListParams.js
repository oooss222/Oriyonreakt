import { useSearchParams } from "react-router-dom";

export function useAdminListParams(defaults, pageKey = "page") {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [key, params.get(key) || value])
  );
  const pageValue = Number(params.get(pageKey));
  const page = Number.isSafeInteger(pageValue) && pageValue > 1 ? pageValue : 1;

  const update = (changes, replace = false) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value === defaults[key] || (key === pageKey && value === 1)) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    if (next.toString() !== params.toString()) {
      setParams(next, { replace, preventScrollReset: true });
    }
  };

  return {
    filters,
    page,
    setFilter: (key, value, replace = key === "q") => update({ [key]: value, [pageKey]: 1 }, replace),
    setPage: (value, replace) => update({ [pageKey]: value }, replace),
    reset: () => update({ ...defaults, [pageKey]: 1 }),
  };
}
