import { Link, Navigate, useLocation } from 'react-router-dom';
import { AuthInput, PasswordInput } from '../components/auth/AuthInput';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuthForm } from '../components/auth/useAuthForm';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const location = useLocation();
  const form = useAuthForm({ name: '', email: '', password: '' });

  // Signed in already, or the welcome animation has finished.
  if (user && (form.status === 'editing' || form.status === 'done')) return <Navigate to={location.state?.from || '/'} replace />;

  const onSubmit = (event) =>
    form.submit(event, () => (isRegister ? register(form.values) : login({ email: form.values.email, password: form.values.password })));
  const welcome = form.status === 'success' || form.status === 'done';

  return (
    <AuthLayout owlState={form.owlState} reading={form.reading}>
      <div className="auth-card rise">
        <p className="auth-kicker">DevOps Shift Handover Platform</p>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-sub">{isRegister ? 'Then join your company with an invitation or a workspace code.' : 'Sign in to continue your operational handover.'}</p>

        <form className="auth-form" onSubmit={onSubmit} aria-busy={form.status === 'loading'}>
          {isRegister && <AuthInput label="Name" {...form.bind('name')} minLength={2} maxLength={80} autoComplete="name" />}
          <AuthInput label="Work email" type="email" {...form.bind('email')} autoComplete="email" placeholder="you@company.com" />
          <PasswordInput
            {...form.bind('password', 'password')}
            minLength={isRegister ? 8 : undefined}
            hint={isRegister ? 'At least 8 characters.' : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          {form.error && <p className="auth-error" role="alert">{form.error}</p>}
          <button className="auth-button" disabled={form.busy}>
            {form.status === 'loading' && <span className="auth-spinner" aria-hidden="true" />}
            {form.status === 'loading' ? (isRegister ? 'Creating account…' : 'Signing in…') : isRegister ? 'Create account' : 'Sign In'}
          </button>
          <p className="auth-success" role="status">{welcome ? (isRegister ? 'Account created. Welcome.' : 'Welcome back.') : ''}</p>
        </form>

        <div className="auth-links">
          {isRegister ? (
            <span>Already registered? <Link to="/login">Sign in</Link></span>
          ) : (
            <>
              <Link to="/register/company">Create Company Workspace</Link>
              <Link to="/register">Join Existing Company</Link>
            </>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
