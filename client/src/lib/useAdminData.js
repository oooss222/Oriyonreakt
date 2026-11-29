import React from "react";

export function useAdminData(request, { delay = 0, enabled = true } = {}) {
  const [revision, refresh] = React.useReducer((value) => value + 1, 0);
  const [response, setResponse] = React.useState(null);

  React.useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    const run = async () => {
      try {
        const data = await request(controller.signal);
        if (!controller.signal.aborted) setResponse({ request, revision, data });
      } catch (error) {
        if (!controller.signal.aborted) setResponse({ request, revision, error });
      }
    };
    const timer = setTimeout(run, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, revision, delay, enabled]);

  const current = response?.request === request ? response : null;
  return {
    data: current?.data,
    error: current?.revision === revision ? current?.error : null,
    loading: enabled && !response,
    refreshing: enabled && current?.revision !== revision,
    refresh,
  };
}
