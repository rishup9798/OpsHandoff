/** The search dialog from the sidebar reference, connected to the real API. */
import { Command, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import http from '../services/api';

const SOURCES = [
  ['incidents', 'Incident', 'title'],
  ['tasks', 'Task', 'title'],
  ['handovers', 'Handover', 'shiftName'],
];

export default function CommandMenu({ onClose }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [state, setState] = useState({ term: '', results: [], error: '' });
  const query = term.trim();

  useEffect(() => {
    if (!query) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const pages = await Promise.all(SOURCES.map(([path]) => http.get(`/${path}?limit=5&search=${encodeURIComponent(query)}`)));
        const results = pages.flatMap((page, i) => {
          const [path, kind, label] = SOURCES[i];
          return page.data.map((item) => ({ to: `/${path}/${item._id}`, kind, title: item[label] }));
        });
        if (active) setState({ term: query, results, error: '' });
      } catch (error) {
        if (active) setState({ term: query, results: [], error: error.message });
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const go = (to) => { onClose(); navigate(to); };
  const ready = query && state.term === query;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[15vh] backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="rise relative w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-[#111113] shadow-2xl" role="dialog" aria-modal="true" aria-label="Search">
        <form className="flex items-center border-b border-white/10 px-4" onSubmit={(e) => { e.preventDefault(); if (ready && state.results[0]) go(state.results[0].to); }}>
          <Search className="mr-3 size-[18px] text-white/50" strokeWidth={1.5} />
          <input autoFocus value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search records"
            className="flex-1 bg-transparent py-4 text-[14px] outline-none placeholder:text-white/35" placeholder="Search incidents, tasks, handovers…" />
          <kbd className="ml-2 hidden rounded border border-white/10 px-1.5 font-mono text-[10px] text-white/50 sm:inline">ESC</kbd>
          <button type="button" onClick={onClose} aria-label="Close search" className="ml-3 cursor-pointer rounded-md p-1 text-white/50 hover:bg-white/10"><X size={18} /></button>
        </form>
        <div className="max-h-80 overflow-y-auto p-2">
          {!ready && (
            <div className="flex flex-col items-center py-6 text-[13px] text-white/45">
              <Command className="mb-2 size-6 opacity-50" strokeWidth={1.5} />
              {query ? 'Searching…' : 'Type to search'}
            </div>
          )}
          {ready && state.error && <p className="p-4 text-[13px] text-red-300">{state.error}</p>}
          {ready && !state.error && !state.results.length && <p className="p-4 text-[13px] text-white/45">No matches</p>}
          {ready && state.results.map((r) => (
            <button key={r.to} onClick={() => go(r.to)} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] hover:bg-white/10">
              <span className="truncate">{r.title}</span><span className="text-white/40">{r.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
