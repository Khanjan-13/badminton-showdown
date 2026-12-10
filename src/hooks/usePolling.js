import { useCallback, useEffect, useRef, useState } from 'react';

export function usePolling(fetcher, intervalMs = 5000, enabled = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  const execute = useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const result = await fetcher();
        if (isMountedRef.current) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(err.message || 'Failed to load data.');
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetcher]
  );

  useEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) {
        void execute(false);
      }
    });

    if (!enabled || !intervalMs) {
      return () => {
        cancelled = true;
        isMountedRef.current = false;
      };
    }

    const timer = setInterval(() => {
      void execute(true);
    }, intervalMs);

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      clearInterval(timer);
    };
  }, [execute, intervalMs, enabled]);

  return {
    data,
    loading,
    refreshing,
    error,
    refresh: () => execute(true),
  };
}
