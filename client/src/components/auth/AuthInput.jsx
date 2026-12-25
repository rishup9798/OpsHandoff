import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

export function AuthInput({ label, hint, ...props }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="auth-label">{label}</label>
      <input id={id} className="auth-input" {...props} />
      {hint && <p className="auth-hint">{hint}</p>}
    </div>
  );
}

export function PasswordInput({ label = 'Password', hint, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="auth-label">{label}</label>
      <div className="relative">
        <input id={id} className="auth-input !pr-12" type={shown ? 'text' : 'password'} spellCheck={false} {...props} />
        <button type="button" className="auth-eye" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}>
          {shown ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint && <p className="auth-hint">{hint}</p>}
    </div>
  );
}
