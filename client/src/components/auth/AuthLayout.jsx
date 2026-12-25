import OwlScene from './OwlScene';
import './auth.css';

/** The night-desk frame shared by every signed-out screen. */
export default function AuthLayout({ owlState, reading, children }) {
  return (
    <div className="auth" data-lamp={owlState}>
      <main className="auth-grid">
        <section className="auth-stage" aria-label="OpsHandoff">
          <div className="auth-intro">
            <p className="auth-brand">OpsHandoff</p>
            <p className="auth-tagline">Every shift starts with clarity.</p>
          </div>
          <div className="auth-scene">
            <OwlScene state={owlState} reading={reading} />
          </div>
        </section>
        <div className="auth-side">{children}</div>
      </main>
    </div>
  );
}
