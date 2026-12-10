import { useCallback, useEffect, useRef, useState } from 'react';

export function useAsyncData(fetcher, { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const mountedRef = useRef(true);

  const runFetch = useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const result = await fetcher();
        if (mountedRef.current) {
          setData(result);
        }
        return result;
      } catch (err) {
        if (mountedRef.current) {
          setError(err.message || 'Failed to load data.');
        }
        return null;
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetcher]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (!immediate) {
      return () => {
        mountedRef.current = false;
      };
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void runFetch(false);
      }
    });

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, [runFetch, immediate]);

  const reload = useCallback(() => runFetch(false), [runFetch]);
  const refresh = useCallback(() => runFetch(true), [runFetch]);

  return {
    data,
    setData,
    loading,
    refreshing,
    error,
    setError,
    reload,
    refresh,
  };
}
