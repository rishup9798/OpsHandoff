import { useRef, useState } from 'react';

const SUCCESS_MS = 1100;

/**
 * Form state for the signed-out screens, kept apart from the sign-in logic. The owl
 * gets a state name and a reading position only, never a value that was typed.
 */
export function useAuthForm(initial) {
  const [values, setValues] = useState(initial);
  const [focus, setFocus] = useState(null); // 'text' | 'password' | null
  const [reading, setReading] = useState(0);
  const [status, setStatus] = useState('editing'); // editing | loading | success | done
  const [error, setError] = useState('');
  const sending = useRef(false);

  const bind = (name, type = 'text') => ({
    name,
    value: values[name],
    required: true,
    onFocus: () => {
      setFocus(type);
      if (type === 'text') setReading(Math.min(1, String(values[name]).length / 30));
    },
    onBlur: () => setFocus(null),
    onChange: (event) => {
      setValues((v) => ({ ...v, [name]: event.target.value }));
      if (type === 'text') setReading(Math.min(1, event.target.value.length / 30));
      if (error) setError('');
    },
  });

  async function submit(event, action) {
    event.preventDefault();
    if (sending.current) return; // one request at a time
    sending.current = true;
    setError('');
    setStatus('loading');
    try {
      await action();
      // Reached only after the server has confirmed.
      setStatus('success');
      const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : SUCCESS_MS;
      setTimeout(() => setStatus('done'), wait);
    } catch (err) {
      sending.current = false;
      setStatus('editing');
      setError(err.message);
    }
  }

  const owlState = status === 'success' || status === 'done' ? 'success'
    : focus === 'password' ? 'password'
    : status === 'loading' ? 'loading'
    : error ? 'error'
    : focus === 'text' ? 'email' : 'idle';

  return { values, bind, submit, status, error, owlState, reading: focus === 'text' ? reading : 0, busy: status !== 'editing' };
}
