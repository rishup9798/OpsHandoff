/** Drawn barn owl, used when WebGL is unavailable and while the 3D scene loads. */
export default function OwlFallback({ state }) {
  return (
    <svg viewBox="0 0 200 240" className="h-full w-full" aria-hidden="true" data-fallback="true">
      <rect x="20" y="205" width="160" height="12" rx="6" fill="#5a3a26" />
      <ellipse cx="100" cy="155" rx="50" ry="60" fill="#b9783f" />
      <ellipse cx="100" cy="163" rx="34" ry="48" fill="#f0ddbc" />
      <ellipse cx="100" cy="78" rx="60" ry="54" fill="#b9783f" />
      <path d="M100 55C75 25 38 55 55 92L100 128l45-36c17-37-20-67-45-37z" fill="#fbf0da" stroke="#80502f" strokeWidth="4" />
      {[80, 120].map((x) => (state === 'password'
        ? <path key={x} d={`M${x - 11} 80q11 9 22 0`} stroke="#80502f" strokeWidth="4" fill="none" />
        : <circle key={x} cx={x} cy="80" r="10" fill="#1c100b" />))}
      <path d="M94 93h12l-6 20z" fill="#d9b98a" />
    </svg>
  );
}
