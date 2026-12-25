import { useCallback, useEffect, useState } from 'react';
import http from '../services/api';

/** GET a URL and track loading and error state. Call reload() after a change. */
export function useApi(url) {
  const [state, setState] = useState({ url: null, data: null, meta: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true; // ignore responses that arrive after the URL changed
    http
      .get(url)
      .then((res) => active && setState({ url, data: res.data, meta: res.meta, error: null }))
      .catch((err) => active && setState({ url, data: null, meta: null, error: err.message }));
    return () => {
      active = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = state.url !== url;
  return { data: loading ? null : state.data, meta: state.meta, error: loading ? null : state.error, loading, reload };
}
