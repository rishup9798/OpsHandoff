/** Layered gradient and soft dark core from the Finance Bento cards. */
const TONES = {
  blue: { top: '#b9a6ff', base: '#2e43ff', bottom: '#6d7dff', core: '#05082a' },
  graph: { top: '#9a9aa8', base: '#3a3a44', bottom: '#55555f', core: '#060608' },
  pink: { top: '#ffb3d6', base: '#ff2a85', bottom: '#ff6aa8', core: '#3a031c' },
  copper: { top: '#f6bf96', base: '#c2683a', bottom: '#dc8a5c', core: '#1d0b05' },
  green: { top: '#a6e8c8', base: '#36956f', bottom: '#58b58c', core: '#061d15' },
  lime: { top: '#f4ffb8', base: '#a3c400', bottom: '#c9e03a', core: '#121700' },
};

export default function Backdrop({ tone }) {
  const t = TONES[tone];
  return (
    <>
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${t.top} 0%, ${t.base} 36%, ${t.base} 74%, ${t.bottom} 100%)` }} />
      <div className="absolute rounded-[90px] blur-[60px]" style={{ left: '10%', right: '10%', top: '16%', bottom: '-6%', background: t.core }} />
    </>
  );
}
