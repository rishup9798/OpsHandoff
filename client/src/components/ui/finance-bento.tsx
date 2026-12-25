"use client";
// @ts-nocheck
/*
 * Finance Bento by @romanvasnev (https://21st.dev/@romanvasnev/components/finance-bento, MIT).
 * The layout, CSS, gradients, dot-matrix figure and chart drawing are the component's own.
 * Changed for OpsHandoff: the cards show incidents, tasks and handovers from the API, the
 * currency switch is gone, the period is 7D/30D/90D, cards link to their records, breakpoints
 * follow the panel width, and every value placed in HTML is escaped.
 */
import * as React from "react";

const CSS = `.fpb{font-family:"Geist Variable",ui-sans-serif,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;color:#fff;width:100%}
.fpb *{box-sizing:border-box}
.fpb .fpb-c{border-radius:28px}
.fpb .vbrow{display:flex;justify-content:flex-end;margin-top:16px}
.fpb{--acc:#E8FF1F;--t1:#fff;--t2:rgba(255,255,255,.56);--t3:rgba(255,255,255,.38);--hair:rgba(255,255,255,.14);--ease:cubic-bezier(.32,.72,0,1);
    --fiat:#FFFFFF;--stocks:#A9B2FF;--crypto:#FFB37A}
.fpb *{box-sizing:border-box}
.fpb .fpb-c{container-type:inline-size;position:relative;padding:0;background:#000;color:#fff}
.fpb .top{display:flex;align-items:center;gap:14px;height:44px;margin-bottom:16px}
.fpb .top h1{margin:0;font-size:28px;font-weight:700;letter-spacing:-.03em;flex:1}
.fpb .top h1 span{font-weight:500;color:var(--t3);font-size:15px;letter-spacing:-.01em;margin-left:12px}
.fpb .seg{display:flex;padding:3px;gap:2px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
.fpb .seg button{border:0;height:28px;min-width:44px;padding:0 12px;border-radius:11px;background:transparent;color:var(--t2);font:600 12.5px "Geist Variable",sans-serif;cursor:pointer;transition:background .25s,color .25s}
.fpb .seg button[aria-pressed="true"]{background:#fff;color:#0b0b0c}
.fpb .seg button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.fpb .ctrls{display:flex;gap:10px}
.fpb .ava{width:40px;height:40px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px rgba(255,255,255,.18);flex:0 0 auto}
.fpb .grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:14px}
.fpb .h1{height:376px}
.fpb .h2{height:168px}
.fpb .h3{height:330px}
.fpb #nw{grid-column:span 8}
.fpb #alloc{grid-column:span 4}
.fpb .kpi{grid-column:span 3}
.fpb #flow{grid-column:span 5}
.fpb #crypto{grid-column:span 4}
.fpb #stocks{grid-column:span 3}
@container (max-width:1039px){.fpb #nw{grid-column:span 12}
.fpb #alloc{grid-column:span 6;grid-row:span 2;height:auto}
.fpb .kpi{grid-column:span 6}
.fpb #flow{grid-column:span 12}
.fpb #crypto,.fpb #stocks{grid-column:span 6}}
@container (max-width:680px){
.fpb .top{flex-wrap:wrap;height:auto;gap:12px}
.fpb .top h1{flex:1;font-size:24px}
.fpb .top h1 span{display:block;margin:4px 0 0}
.fpb .ctrls{order:3;flex:1 0 100%;justify-content:space-between}
.fpb .ava{order:2}
.fpb #nw{height:420px}
.fpb #nw .legend{flex:1 0 100%;order:3;margin-top:8px}
.fpb #nw .hrow{flex-wrap:wrap}
.fpb #nw .nrow{flex-wrap:wrap;gap:6px 16px}
.fpb #alloc{grid-column:span 12;grid-row:auto;height:376px}
.fpb .kpi{grid-column:span 6}
.fpb #crypto,.fpb #stocks{grid-column:span 12}
.fpb .grid{gap:12px}}
@container (max-width:460px){.fpb .kpi{grid-column:span 12}}
.fpb .card{position:relative;border-radius:28px;overflow:hidden;opacity:0;transform:translateY(14px) scale(.985);transition:opacity .7s ease,transform .9s var(--ease)}
.fpb .in .card{opacity:1;transform:none}
.fpb .card .rim{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 0 0 1px rgba(255,255,255,.06);pointer-events:none;z-index:9}
.fpb .g{position:absolute;inset:0}
.fpb .core{position:absolute;left:10%;right:10%;top:16%;bottom:-6%;border-radius:90px;filter:blur(60px)}
.fpb .glass{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(20px)}
.fpb .glass .rim{display:none}
.fpb .solid{background:var(--acc);color:#0b0b0c}
.fpb .solid .rim{box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}
.fpb .in-c{position:absolute;inset:0;padding:22px 24px;z-index:2}
.fpb .ttl{font-size:18px;font-weight:600;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}
.fpb .cap{font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t2)}
.fpb .solid .cap{color:rgba(0,0,0,.55)}
.fpb .big{font-size:40px;font-weight:200;letter-spacing:-.04em;line-height:1;font-variant-numeric:tabular-nums}
.fpb .delta{font:600 12.5px "Geist Mono Variable",monospace;color:var(--acc);letter-spacing:-.02em}
.fpb .muted{font-size:12.5px;color:var(--t3);font-weight:500;letter-spacing:-.01em}
.fpb .chip{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:11px;background:rgba(0,0,0,.85);color:#fff;font:600 11px "Geist Mono Variable",monospace;letter-spacing:-.02em}
.fpb .legend{display:flex;gap:16px;font-size:12px;font-weight:500;color:var(--t2)}
.fpb .legend span{display:inline-flex;align-items:center;gap:6px}
.fpb .legend i{width:8px;height:8px;border-radius:50%}
.fpb .row{display:flex;align-items:center;gap:12px}
.fpb .mono{font-family:"Geist Mono Variable",monospace;font-variant-numeric:tabular-nums}
.fpb .dots circle{transition:opacity .26s,transform .26s;transform-box:fill-box;transform-origin:center}
.fpb .tip{position:fixed;z-index:50;pointer-events:none;background:rgba(14,14,16,.92);color:#fff;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:9px 11px;font-size:12px;
    backdrop-filter:blur(16px);box-shadow:0 12px 30px -10px rgba(0,0,0,.6);opacity:0;transform:translateY(4px);transition:opacity .15s,transform .15s;white-space:nowrap;min-width:150px}
.fpb .tip.on{opacity:1;transform:none}
.fpb .tip .t{color:var(--t2);margin-bottom:5px;font-weight:500}
.fpb .tip .r{display:flex;justify-content:space-between;gap:14px;align-items:center;line-height:19px}
.fpb .tip .r span{display:inline-flex;align-items:center;gap:6px;color:var(--t2)}
.fpb .tip i{width:7px;height:7px;border-radius:50%}
.fpb .tip b{font:500 12px "Geist Mono Variable",monospace}
.fpb .vb-badge{--vb-on:#6a5cff;display:inline-flex;align-items:center;gap:9px;height:34px;padding:0 12px 0 11px;border-radius:17px;background:#111113;border:1px solid rgba(255,255,255,.1);color:#fff;text-decoration:none;font:500 13px/1 "Geist Variable",sans-serif;letter-spacing:-.02em;box-shadow:0 8px 24px -14px rgba(0,0,0,.25);transition:border-color .25s}
.fpb .vb-badge:hover{border-color:color-mix(in oklab,var(--vb-on) 45%,transparent)}
.fpb .vb-mark{display:grid;grid-template-columns:repeat(5,3px);grid-template-rows:repeat(3,3px);gap:2px}
.fpb .vb-mark i{width:3px;height:3px;border-radius:50%;background:rgba(255,255,255,.16);transition:background .3s}
.fpb .vb-mark i.on{background:var(--vb-on)}
.fpb .vb-badge:hover .vb-mark i.on{animation:vbw .9s cubic-bezier(.3,1.4,.4,1) calc(var(--x)*60ms) 1}
.fpb .vb-badge:hover .vb-mark i:not(.on){background:color-mix(in oklab,var(--vb-on) 22%,transparent)}
@keyframes vbw{0%,100%{transform:none}40%{transform:translateY(-2px) scale(1.35)}}
.fpb .vb-by{color:rgba(255,255,255,.5)}
.fpb .vb-arr{height:12px;width:0;margin-left:-9px;opacity:0;transform:translate(-4px,4px);transition:all .3s cubic-bezier(.2,.9,.25,1)}
.fpb .vb-badge:hover .vb-arr{width:12px;margin-left:0;opacity:1;transform:none}
.fpb a{color:inherit;text-decoration:none}
.fpb a:focus-visible{outline:2px solid var(--acc);outline-offset:-3px}
.fpb a.in-c{display:block;border-radius:inherit}
@media (prefers-reduced-motion: reduce){.fpb .card{transition:none}}`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const GR={
  blue:{top:'#b9a6ff',base:'#2e43ff',bottom:'#6d7dff',core:'#05082a'},
  graph:{top:'#9a9aa8',base:'#3a3a44',bottom:'#55555f',core:'#060608'},
  pink:{top:'#ffb3d6',base:'#ff2a85',bottom:'#ff6aa8',core:'#3a031c'},
  copper:{top:'#f6bf96',base:'#c2683a',bottom:'#dc8a5c',core:'#1d0b05'},
  green:{top:'#a6e8c8',base:'#36956f',bottom:'#58b58c',core:'#061d15'},
  lime:{top:'#f4ffb8',base:'#a3c400',bottom:'#c9e03a',core:'#121700'},
};
export function bg({top,base,bottom,core}){return `<div class="g" style="background:linear-gradient(180deg,${top} 0%,${base} 36%,${base} 74%,${bottom} 100%)"></div><div class="core" style="background:${core}"></div>`}

const markup = (o) => `<div class="fpb-c canvas">
  <div class="top">
    <h1>${esc(o.title)}<span id="asof">${esc(o.subtitle)}</span></h1>
    <div class="ctrls"><div class="seg" id="period" role="group" aria-label="Date range"></div>
    <div class="seg"><a href="/handovers/new" data-nav><button type="button" tabindex="-1">New handover</button></a></div></div>
  </div>
  <div class="grid" id="grid">
    <section class="card h1" id="nw" aria-label="Operational overview"></section>
    <section class="card h1" id="alloc" aria-label="Severity"></section>
    <section class="card h2 kpi" id="ret"></section>
    <section class="card glass h2 kpi" id="cash"></section>
    <section class="card glass h2 kpi" id="pay" aria-label="Next tasks"></section>
    <section class="card glass h2 kpi" id="goals" aria-label="Shift progress"></section>
    <section class="card h3" id="flow" aria-label="Incident activity"></section>
    <section class="card h3" id="crypto" aria-label="Services"></section>
    <section class="card h3" id="stocks" aria-label="Task priority"></section>
  </div>
</div>
<div class="tip" id="tip"></div>`;

/** Pick up to `count` evenly spaced points, always keeping the last one. */
const sample = (list, count) => list.length <= count ? list
  : Array.from({ length: count }, (_, i) => list[Math.round((i * (list.length - 1)) / (count - 1))]);

/** Sum consecutive days into at most `count` buckets so the waves stay smooth. */
const buckets = (list, count) => {
  const size = Math.ceil(list.length / count), out = [];
  for (let end = list.length; end > 0; end -= size) {
    const part = list.slice(Math.max(0, end - size), end);
    const sum = (key) => part.reduce((a, d) => a + d[key], 0);
    out.unshift({ date: part[0].date, created: sum('created'), resolved: sum('resolved'), urgentCreated: sum('urgentCreated'), urgentResolved: sum('urgentResolved'), criticalCreated: sum('criticalCreated'), criticalResolved: sum('criticalResolved') });
  }
  return out;
};
const day = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const due = (value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function mount(root, data, { period, onPeriod, onNavigate }) {
  let alive = true;
  const frames = new Set();
  const RAF = (cb) => { if (!alive) return 0; const id = requestAnimationFrame((t) => { frames.delete(id); if (alive) cb(t); }); frames.add(id); return id; };
  const $id = (id) => root.querySelector('#' + id);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ACC = '#E8FF1F', T2 = 'rgba(255,255,255,.56)', T3 = 'rgba(255,255,255,.38)', HAIR = 'rgba(255,255,255,.14)';
  const COL = { fiat: '#FFFFFF', stocks: '#A9B2FF', crypto: '#FFB37A' };
  const MONO = 'Geist Mono Variable', SANS = 'Geist Variable';
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
  const num = (v) => Math.round(v).toLocaleString('en-US');
  const range = `last ${period} days`;
  const { overview, kpis, totals } = data;

function smoothPath(P,move=true){let d=(move?'M':'L')+`${P[0][0]},${P[0][1]}`;for(let i=0;i<P.length-1;i++){const p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2,k=.17;
  d+=`C${p1[0]+(p2[0]-p0[0])*k},${p1[1]+(p2[1]-p0[1])*k} ${p2[0]-(p3[0]-p1[0])*k},${p2[1]-(p3[1]-p1[1])*k} ${p2[0]},${p2[1]}`}return d}
const P2=(r,a)=>[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)];
const F={'0':['01110','10001','10011','10101','11001','10001','01110'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','10001','00001','00010','00100','01000','11111'],'3':['11111','00010','00100','00010','00001','10001','01110'],'4':['00010','00110','01010','10010','11111','00010','00010'],'5':['11111','10000','11110','00001','00001','10001','01110'],'6':['00110','01000','10000','11110','10001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],'8':['01110','10001','10001','01110','10001','10001','01110'],'9':['01110','10001','10001','01111','00001','00010','01100'],'$':['00100','01111','10100','01110','00101','11110','00100'],'€':['00111','01000','11110','01000','11110','01000','00111'],',':['0','0','0','0','0','1','1'],' ':['00','00','00','00','00','00','00']};
function DotNumber(host,pitch){
  const cols=48,svg=el('svg',{class:'dots','aria-hidden':'true'},host),cells=[];
  for(let c=0;c<cols;c++)for(let r=0;r<7;r++){const ci=el('circle',{cx:c*pitch+pitch/2,cy:r*pitch+pitch/2,r:pitch*.36,fill:'#fff',opacity:0},svg);ci.style.transitionDelay=(c*7)+'ms';cells.push([c,r,ci])}
  const set=t=>{const on=new Set();let x=0;for(const ch of t){const g=F[ch]||F[' '];const w=g[0].length;for(let r=0;r<7;r++)for(let k=0;k<w;k++)if(g[r][k]==='1')on.add((x+k)*8+r);x+=w+1}
    const used=Math.max(1,x-1);for(const [c,r,ci] of cells){const v=on.has(c*8+r);ci.setAttribute('opacity',v?1:(c<used?.08:0));ci.style.transform=v?'none':'scale(.55)'}
    svg.setAttribute('width',used*pitch);svg.setAttribute('height',7*pitch);svg.setAttribute('viewBox',`0 0 ${used*pitch} ${7*pitch}`)};
  let raf=0,cur=0;
  return {count(to,dur=900){cancelAnimationFrame(raf);const from=cur,t0=performance.now();let last='';
    const f=now=>{const t=reduce?1:Math.min(1,(now-t0)/dur);cur=from+(to-from)*ease(t);const s=Math.round(cur).toLocaleString('en-US');if(s!==last){set(s);last=s}if(t<1)raf=RAF(f)};raf=RAF(f)}};
}
function tween(node,to,fmt,dur=900){const from=+node.dataset.v||0,t0=performance.now();node.dataset.v=to;
  (function f(now){const t=reduce?1:Math.min(1,(now-t0)/dur);node.textContent=fmt(from+(to-from)*ease(t));if(t<1)RAF(f)})(t0)}
  const tip = $id('tip');
function showTip(x,y,title,rows){tip.innerHTML=`<div class="t">${title}</div>`+rows.map(([k,v,c])=>`<div class="r"><span>${c?`<i style="background:${c}"></i>`:''}${k}</span><b>${v}</b></div>`).join('');
  tip.classList.add('on');const r=tip.getBoundingClientRect();let L=x+16,T=y-r.height-14;if(L+r.width>innerWidth-8)L=x-r.width-16;if(T<8)T=y+16;tip.style.left=L+'px';tip.style.top=T+'px'}
const hideTip=()=>tip.classList.remove('on');


  /* ---- Operational overview: a stream of open incidents by severity ---- */
  const nw = $id('nw');
  nw.innerHTML = `${bg(GR.blue)}<div class="in-c">
    <div class="row hrow" style="justify-content:space-between"><div class="ttl">Operational overview</div>
      <div class="legend"><span><i style="background:${COL.crypto}"></i>Critical</span><span><i style="background:${COL.stocks}"></i>High</span><span><i style="background:${COL.fiat}"></i>Medium + Low</span></div></div>
    <div class="row nrow" style="margin-top:16px;align-items:flex-end;gap:16px"><div class="nwn" role="img" aria-label="${overview.total} incidents created"></div>
      <div style="padding-bottom:4px"><div class="delta">${overview.open} still open · ${overview.resolved} resolved</div><div class="muted" style="margin-top:3px">incidents created, ${range}</div></div></div>
    <svg class="nws" style="position:absolute;left:0;right:0;bottom:0;display:block" aria-hidden="true"></svg></div><div class="rim"></div>`;
  const nwNum = DotNumber(nw.querySelector('.nwn'), innerWidth < 520 ? 5.4 : 7);
  const D = sample(data.backlog, 13).map((p) => ({ l: day(p.date), fiat: p.other, stocks: p.high, crypto: p.critical }));
  const total = (p) => p.fiat + p.stocks + p.crypto;
  let nwGrow = 0, nwRaf = 0;
  function drawNW() {
    const svg = nw.querySelector('.nws'), W = nw.clientWidth, Hh = 226, top = 26, bot = 26, mid = top + (Hh - top - bot) / 2;
    svg.setAttribute('width', W); svg.setAttribute('height', Hh); svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
    const n = D.length, mx = Math.max(1, ...D.map(total)), half = (Hh - top - bot) / 2;
    const X = (i) => -20 + i / (n - 1) * (W + 40);
    const g = ease(nwGrow);
    const lay = D.map((p) => { const q = half / mx * g, f = p.fiat * q, s = p.stocks * q, c = p.crypto * q; return { f, fs: f + s, fsc: f + s + c }; });
    const band = (k) => { const T = D.map((p, i) => [X(i), mid - lay[i][k] - .75]), B = D.map((p, i) => [X(i), mid + lay[i][k] + .75]).reverse(); return smoothPath(T) + smoothPath(B, false) + 'Z'; };
    const marks = [Math.round((n - 1) * .18), Math.round((n - 1) * .55), n - 1];
    svg.innerHTML = `
      <defs><linearGradient id="nwf" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".25" stop-color="#fff" stop-opacity="1"/></linearGradient>
        <mask id="nwm"><rect width="${W}" height="${Hh}" fill="url(#nwf)"/></mask></defs>
      <g mask="url(#nwm)"><path d="${band('fsc')}" fill="${COL.crypto}" opacity=".95"/><path d="${band('fs')}" fill="${COL.stocks}"/><path d="${band('f')}" fill="${COL.fiat}" opacity=".95"/></g>
      ${marks.map((i, k) => { const x = Math.min(W - 36, Math.max(36, X(i))); return `<g style="opacity:${g > .6 ? 1 : 0};transition:opacity .4s ${k * .08}s">
        <line x1="${x}" x2="${x}" y1="${top - 4}" y2="${Hh - bot + 4}" stroke="rgba(0,0,0,.55)" stroke-width="1.5"/>
        <rect x="${x - 34}" y="${top - 14}" width="68" height="22" rx="11" fill="#000"/><text x="${x}" y="${top + 1}" text-anchor="middle" font-size="11" font-weight="600" fill="#fff" font-family="${MONO}">${total(D[i])} open</text>
        <rect x="${x - 30}" y="${Hh - bot - 8}" width="60" height="22" rx="11" fill="#000"/><text x="${x}" y="${Hh - bot + 7}" text-anchor="middle" font-size="10.5" font-weight="500" fill="rgba(255,255,255,.7)" font-family="${MONO}">${D[i].l}</text></g>`; }).join('')}
      <line class="hl" y1="${top}" y2="${Hh - bot}" stroke="#fff" stroke-width="1.5" opacity="0"/>
      <rect width="${W}" height="${Hh}" fill="transparent" class="hit"/>`;
    const hit = svg.querySelector('.hit'), hl = svg.querySelector('.hl');
    hit.onpointermove = (e) => {
      const r = svg.getBoundingClientRect(), z = r.width / W, x = (e.clientX - r.left) / z;
      const i = Math.max(0, Math.min(n - 1, Math.round((x + 20) / (W + 40) * (n - 1)))), p = D[i];
      hl.setAttribute('x1', X(i)); hl.setAttribute('x2', X(i)); hl.setAttribute('opacity', 1);
      showTip(r.left + X(i) * z, r.top + (mid - lay[i].fsc) * z, p.l, [['Critical', p.crypto, COL.crypto], ['High', p.stocks, COL.stocks], ['Medium + Low', p.fiat, COL.fiat], ['Open', total(p)]]);
    };
    hit.onpointerleave = () => { hl.setAttribute('opacity', 0); hideTip(); };
  }
  function updateNW() {
    nwNum.count(overview.total);
    cancelAnimationFrame(nwRaf); const t0 = performance.now(); nwGrow = 0;
    const f = (now) => { nwGrow = reduce ? 1 : Math.min(1, (now - t0) / 1100); drawNW(); if (nwGrow < 1) nwRaf = RAF(f); };
    nwRaf = RAF(f);
  }

  /* ---- Severity: a half gauge of tick marks ---- */
  const al = $id('alloc');
  al.innerHTML = `${bg(GR.graph)}<div class="in-c">
    <div class="row" style="justify-content:space-between"><div class="ttl">Severity</div><span class="chip" style="background:rgba(255,255,255,.12)">${period}D</span></div>
    <svg class="alg" width="300" height="168" viewBox="-150 -150 300 168" style="position:absolute;left:50%;margin-left:-150px;top:62px" aria-hidden="true"></svg>
    <div class="all" style="position:absolute;left:24px;right:24px;bottom:16px"></div></div><div class="rim"></div>`;
  function updateAlloc() {
    const colors = { Critical: COL.crypto, High: COL.stocks, Medium: COL.fiat, Low: 'rgba(255,255,255,.35)' };
    const sum = data.severity.reduce((a, s) => a + s.count, 0);
    let acc = 0;
    const edges = data.severity.map((s) => { acc += sum ? s.count / sum : 0; return { name: s.name, to: acc }; });
    const n = 56, svg = al.querySelector('.alg'); let s = '';
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = 180 + f * 180, band = sum && edges.find((e) => f <= e.to + 1e-9);
      const [x1, y1] = P2(136, a), [x2, y2] = P2(i % 7 === 0 ? 112 : 118, a);
      s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${band ? colors[band.name] : HAIR}" stroke-width="3.2" stroke-linecap="round" style="opacity:0;animation:tk .4s ${i * 12}ms forwards"/>`;
    }
    const urgent = sum ? Math.round((data.severity[0].count + data.severity[1].count) / sum * 100) : 0;
    s += `<text y="-22" text-anchor="middle" font-family="${SANS}" font-weight="200" font-size="52" fill="#fff" letter-spacing="-2">${urgent}<tspan font-size="17" dy="-24" fill="${T2}">%</tspan></text><text y="0" text-anchor="middle" font-size="12" font-weight="500" fill="${T3}" font-family="${SANS}">critical or high</text>`;
    svg.innerHTML = `<style>@keyframes tk{to{opacity:1}}</style>` + s;
    al.querySelector('.all').innerHTML = data.severity.map((row, i) =>
      `<div class="row" style="height:28px;${i ? 'border-top:1px solid rgba(255,255,255,.1)' : ''}"><i style="width:8px;height:8px;border-radius:50%;background:${colors[row.name]}"></i><span style="flex:1;font-size:13px;font-weight:600">${esc(row.name)}</span><span class="mono muted" style="width:44px;text-align:right">${sum ? Math.round(row.count / sum * 100) : 0}%</span><span class="mono" style="width:44px;text-align:right;font-size:13px">${row.count}</span></div>`).join('');
  }

  /* ---- KPI: open incidents (solid accent tile) ---- */
  const ret = $id('ret');
  ret.innerHTML = `${bg(GR.lime)}<a class="in-c" href="/incidents?state=unfinished" data-nav aria-label="Open incidents"><div class="row" style="justify-content:space-between"><div class="cap">Open incidents</div><span class="chip">+${overview.total} new</span></div>
    <div style="position:absolute;left:22px;bottom:32px;display:flex;align-items:center;gap:8px"><svg width="30" height="36" viewBox="0 0 34 40" aria-hidden="true"><path d="M17 37V5M5 17L17 5l12 12" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span class="big rtv" style="font-size:52px">0</span></div>
    <div class="muted" style="position:absolute;left:24px;bottom:14px;font-size:11.5px">All unresolved, right now</div></a><div class="rim"></div>`;
  const updateRet = () => tween(ret.querySelector('.rtv'), kpis.openIncidents, num);

  /* ---- KPI: pending tasks with completion ticks ---- */
  const cash = $id('cash');
  const doneShare = totals.tasks ? (totals.tasks - kpis.pendingTasks) / totals.tasks : 0;
  cash.innerHTML = `<a class="in-c" href="/tasks?state=unfinished" data-nav aria-label="Pending Tasks"><div class="row" style="justify-content:space-between"><div class="cap">Pending tasks</div><span class="muted">Overdue</span></div>
    <div class="row" style="margin-top:14px;align-items:baseline;justify-content:space-between"><span class="big csv" style="font-size:38px">0</span><span class="mono" style="font-size:20px;font-weight:500">${kpis.overdueTasks}</span></div>
    <svg class="cst" height="22" style="position:absolute;left:24px;right:24px;bottom:22px;width:calc(100% - 48px)" aria-hidden="true"></svg></a>`;
  function updateCash(instant) {
    if (!instant) tween(cash.querySelector('.csv'), kpis.pendingTasks, num);
    const svg = cash.querySelector('.cst'), W = svg.getBoundingClientRect().width || 220, n = 36; let s = '';
    for (let i = 0; i < n; i++) { const x = 1 + i * (W - 2) / (n - 1), on = doneShare > 0 && i / (n - 1) <= doneShare; s += `<line x1="${x}" x2="${x}" y1="${i % 6 === 0 ? 2 : 8}" y2="20" stroke="${on ? ACC : 'rgba(255,255,255,.28)'}" stroke-width="1.6" stroke-linecap="round" style="transition:stroke .2s ${i * 14}ms"/>`; }
    svg.innerHTML = s + `<text x="${W}" y="0" dy="-4" text-anchor="end" font-size="10" fill="${T3}" font-family="${MONO}">${Math.round(doneShare * 100)}% done</text>`;
  }

  /* ---- KPI: next tasks ---- */
  const pay = $id('pay');
  function updatePay() {
    const rows = data.taskList.slice(0, 3);
    pay.innerHTML = `<div class="in-c" style="padding-bottom:14px"><div class="row" style="justify-content:space-between"><div class="cap">Next tasks</div><span class="mono muted">${kpis.pendingTasks} left</span></div>
      <div style="margin-top:10px">${rows.length ? rows.map((t, i) => { const late = new Date(t.dueDate) < new Date(); return `<a class="row" href="/tasks/${esc(t._id)}" data-nav style="height:34px;gap:8px;${i ? 'border-top:1px solid rgba(255,255,255,.08)' : ''}"><i style="flex:0 0 24px;height:24px;border-radius:8px;background:rgba(255,255,255,.1);display:grid;place-items:center;font:600 11px '${SANS}';font-style:normal">${esc(t.title.charAt(0).toUpperCase())}</i><span style="flex:1;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.title)}</span><span class="mono" style="font-size:11.5px;white-space:nowrap;color:${late ? COL.crypto : T3}">${due(t.dueDate)}</span></a>`; }).join('') : '<div class="muted">Nothing pending</div>'}</div></div>`;
  }

  /* ---- KPI: shift progress ---- */
  const goals = $id('goals');
  const acked = Math.max(0, totals.submittedHandovers - kpis.unacknowledged);
  const GO = [
    ['Acknowledged', acked, totals.submittedHandovers, '/history'],
    ['Tasks completed', totals.tasks - kpis.pendingTasks, totals.tasks, '/tasks'],
  ];
  function updateGoals() {
    goals.innerHTML = `<div class="in-c"><div class="row" style="justify-content:space-between"><div class="cap">Shift progress</div><span class="muted">${kpis.unacknowledged} waiting</span></div>
      ${GO.map(([name, have, all, to], k) => `<a href="${to}" data-nav style="display:block;margin-top:${k ? 14 : 16}px"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:600"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</span><span class="mono" style="font-weight:500;white-space:nowrap">${have}<span class="muted"> of ${all}</span></span></div>
        <svg width="100%" height="12" style="margin-top:8px;display:block" class="gl" data-f="${all ? have / all : 0}" aria-hidden="true"></svg></a>`).join('')}</div>`;
    RAF(() => goals.querySelectorAll('.gl').forEach((svg, k) => {
      const W = svg.getBoundingClientRect().width, n = 40, f = +svg.dataset.f; let s = '';
      for (let i = 0; i < n; i++) { const x = 1 + i * (W - 2) / (n - 1), on = f > 0 && i / (n - 1) <= f; s += `<line x1="${x}" x2="${x}" y1="${i % 8 === 0 ? 0 : 4}" y2="12" stroke="${on ? ACC : 'rgba(255,255,255,.28)'}" stroke-width="1.6" stroke-linecap="round" style="opacity:0;animation:tk2 .3s ${300 + k * 150 + i * 12}ms forwards"/>`; }
      svg.innerHTML = '<style>@keyframes tk2{to{opacity:1}}</style>' + s;
    }));
  }

  /* ---- Incident activity: mirrored waves, created above, resolved below ---- */
  const flow = $id('flow');
  const net = overview.total - data.trend.reduce((a, d) => a + d.resolved, 0);
  flow.innerHTML = `${bg(GR.pink)}<div class="in-c">
    <div class="row" style="justify-content:space-between"><div><div class="ttl">Incident activity</div><div class="muted" style="margin-top:4px">Net <span class="mono" style="color:${ACC}">${net > 0 ? '+' : ''}${net}</span> open, ${range}</div></div>
      <div class="legend" style="flex-direction:column;gap:4px;align-items:flex-end"><span><i style="background:#fff"></i>Created</span><span><i style="background:#FFD0E6"></i>Resolved</span></div></div>
    <svg class="fls" style="position:absolute;left:0;bottom:12px" aria-hidden="true"></svg></div><div class="rim"></div>`;
  const B = buckets(data.trend, period === 7 ? 7 : 6);
  // All incidents, then critical + high, then critical only.
  const UP = ['created', 'urgentCreated', 'criticalCreated'].map((k) => B.map((d) => d[k]));
  const DOWN = ['resolved', 'urgentResolved', 'criticalResolved'].map((k) => B.map((d) => d[k]));
  let flowRaf = 0;
  function updateFlow(instant) {
    const svg = flow.querySelector('.fls'), W = flow.clientWidth, Hh = 246, L = 38, R = W - 30, mid = Hh / 2, lab = 16, amp = mid - lab - 8;
    const max = Math.max(3, Math.ceil(Math.max(...UP[0], ...DOWN[0]) / 3) * 3);
    svg.setAttribute('width', W); svg.setAttribute('height', Hh); svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
    const X = (i) => L + i / (B.length - 1) * (R - L);
    cancelAnimationFrame(flowRaf); const t0 = instant ? -1e6 : performance.now();
    const frame = (now) => {
      const g = ease(reduce ? 1 : Math.min(1, (now - t0) / 1200));
      const path = (arr, dir) => smoothPath(arr.map((v, i) => [X(i), mid + dir * (lab + v / max * amp * g)]));
      let s = '';
      [0, 1, 2, 3].forEach((step) => {
        const v = step * max / 3, yT = mid - lab - v / max * amp, yB = mid + lab + v / max * amp;
        s += `<line x1="${L}" x2="${R}" y1="${yT}" y2="${yT}" stroke="${HAIR}"/><line x1="${L}" x2="${R}" y1="${yB}" y2="${yB}" stroke="${HAIR}"/>
          <text x="${L - 12}" y="${yT + 3.5}" text-anchor="end" font-size="10" fill="${T3}" font-family="${MONO}">${v}</text><text x="${L - 12}" y="${yB + 3.5}" text-anchor="end" font-size="10" fill="${T3}" font-family="${MONO}">${v}</text>
          <line x1="${R + 8}" x2="${R + 14}" y1="${yT}" y2="${yT}" stroke="${T3}"/><line x1="${R + 8}" x2="${R + 14}" y1="${yB}" y2="${yB}" stroke="${T3}"/>`;
      });
      const every = W < 420 ? 2 : 1;
      B.forEach((d, i) => { if ((B.length - 1 - i) % every === 0) s += `<text x="${X(i)}" y="${mid + 4}" text-anchor="middle" font-size="10.5" font-weight="500" fill="rgba(255,255,255,.75)" font-family="${MONO}">${day(d.date)}</text>`; });
      [2, 1, 0].forEach((j) => {
        s += `<path d="${path(UP[j], -1)}" fill="none" stroke="#fff" stroke-opacity="${[1, .55, .3][j]}" stroke-width="${j ? 1.6 : 2.4}" stroke-linecap="round"/>`;
        s += `<path d="${path(DOWN[j], 1)}" fill="none" stroke="#FFD0E6" stroke-opacity="${[1, .55, .3][j]}" stroke-width="${j ? 1.6 : 2.4}" stroke-linecap="round"/>`;
      });
      s += `<line class="hl" y1="10" y2="${Hh - 10}" stroke="#fff" stroke-opacity=".5" opacity="0"/><rect class="hit" x="${L - 10}" width="${R - L + 20}" height="${Hh}" fill="transparent"/>`;
      svg.innerHTML = s;
      const hit = svg.querySelector('.hit'), hl = svg.querySelector('.hl');
      hit.onpointermove = (e) => {
        const r = svg.getBoundingClientRect(), z = r.width / W, x = (e.clientX - r.left) / z, i = Math.max(0, Math.min(B.length - 1, Math.round((x - L) / (R - L) * (B.length - 1))));
        hl.setAttribute('x1', X(i)); hl.setAttribute('x2', X(i)); hl.setAttribute('opacity', 1);
        showTip(r.left + X(i) * z, r.top + (mid - lab - UP[0][i] / max * amp) * z, (period === 7 ? '' : 'From ') + day(B[i].date), [['Created', UP[0][i], '#fff'], ['Resolved', DOWN[0][i], '#FFD0E6'], ['Critical created', UP[2][i]]]);
      };
      hit.onpointerleave = () => { hl.setAttribute('opacity', 0); hideTip(); };
      if (g < 1) flowRaf = RAF(frame);
    };
    flowRaf = RAF(frame);
  }

  /* ---- Services: where the open incidents are ---- */
  const cr = $id('crypto');
  cr.innerHTML = `${bg(GR.copper)}<div class="in-c"><div class="row" style="justify-content:space-between"><div class="ttl">Services</div><span class="muted">7 days</span></div>
    <div class="row" style="margin-top:14px;align-items:flex-end;justify-content:space-between"><span class="big crv">0</span><span style="padding-bottom:4px"><span class="muted">with open incidents</span></span></div>
    <div class="crb" style="margin-top:16px"></div>
    <div class="crl" style="position:absolute;left:24px;right:24px;bottom:14px"></div></div><div class="rim"></div>`;
  function spark(values, id) {
    const W = 72, H = 30, hi = Math.max(1, ...values), Y = (v) => H - 4 - v / hi * (H - 8);
    const P = values.map((v, i) => [2 + i / (values.length - 1) * (W - 6), Y(v)]), e = P[P.length - 1];
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="sg${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <path d="${smoothPath(P)}L${e[0]},${H}L${P[0][0]},${H}Z" fill="url(#sg${id})"/><path d="${smoothPath(P)}" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${e[0]}" cy="${e[1]}" r="3" fill="${values[values.length - 1] ? ACC : '#fff'}" stroke="rgba(0,0,0,.35)" stroke-width="1"/></svg>`;
  }
  function updateCrypto() {
    const list = data.services.top;
    tween(cr.querySelector('.crv'), data.services.total, num);
    const share = list.map((s) => (kpis.openIncidents ? s.open / kpis.openIncidents : 0));
    cr.querySelector('.crb').innerHTML = `<div style="display:flex;gap:3px;height:6px">${list.map((s, i) => `<div style="flex:${share[i]} 1 0;border-radius:3px;background:rgba(255,255,255,${[.95, .6, .32][i]});transform-origin:left;transform:scaleX(0);transition:transform .8s var(--ease) ${.1 + i * .1}s" class="crs"></div>`).join('')}</div>`;
    RAF(() => RAF(() => cr.querySelectorAll('.crs').forEach((b) => (b.style.transform = 'scaleX(1)'))));
    cr.querySelector('.crl').innerHTML = list.length ? list.map((s, i) => `<a class="row" href="/incidents?state=unfinished" data-nav style="height:50px;${i ? 'border-top:1px solid rgba(255,255,255,.1)' : ''}">
      <div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}</div><div class="mono muted" style="font-size:11px">${Math.round(share[i] * 100)}% of open</div></div>${spark(s.week, i)}
      <div style="width:56px;text-align:right"><div class="mono" style="font-size:13px">${s.open}</div><div class="mono muted" style="font-size:11px">open</div></div></a>`).join('') : '<div class="muted">No open incidents</div>';
  }

  /* ---- Task priority: capsule columns ---- */
  const st = $id('stocks');
  const WK = ['Crit', 'High', 'Med', 'Low'], WV = data.taskPriority.map((t) => t.count);
  st.innerHTML = `${bg(GR.green)}<div class="in-c"><div class="ttl">Task priority</div>
    <div style="margin-top:14px"><span class="big stv" style="font-size:34px">0</span></div><div class="row" style="margin-top:6px;gap:8px"><span class="delta">${WV[0]} critical</span><span class="muted">unfinished</span></div>
    <svg class="sts" style="position:absolute;left:18px;bottom:14px" aria-hidden="true"></svg></div><div class="rim"></div>`;
  function updateStocks(instant) {
    if (!instant) tween(st.querySelector('.stv'), kpis.pendingTasks, num);
    const svg = st.querySelector('.sts'), W = st.clientWidth - 36, Hh = 160, pb = 18, bw = 22, max = Math.max(4, Math.ceil(Math.max(...WV) / 2) * 2), gap = (W - 24 - bw * WV.length) / (WV.length - 1);
    svg.setAttribute('width', W); svg.setAttribute('height', Hh);
    const Y = (x) => (Hh - pb) * (1 - x / max) + 6; let s = '';
    [0, max / 2, max].forEach((t) => (s += `<text x="0" y="${Math.max(9, Y(t) - 2)}" font-size="9.5" fill="${T3}" font-family="${MONO}">${t}</text>`));
    WV.forEach((x, i) => {
      const X = 22 + i * (bw + gap), lead = i === 0;
      s += `<rect x="${X}" y="${Y(max)}" width="${bw}" height="${Hh - pb + 6 - Y(max)}" rx="${bw / 2}" fill="rgba(0,0,0,.28)"/>
        <rect class="sb" x="${X}" y="${Hh - pb + 6}" width="${bw}" height="0" rx="${Math.min(bw / 2, (Hh - pb + 6 - Y(x)) / 2)}" fill="${lead ? ACC : '#fff'}" data-y="${Y(x)}" data-h="${Hh - pb + 6 - Y(x)}" style="transition:y .8s var(--ease) ${i * 70}ms,height .8s var(--ease) ${i * 70}ms"/>
        <text x="${X + bw / 2}" y="${Hh - 1}" text-anchor="middle" font-size="10" fill="${lead ? '#fff' : T3}" font-family="${MONO}">${WK[i]}</text>
        <rect class="hit" x="${X - 4}" y="0" width="${bw + 8}" height="${Hh}" fill="transparent" data-i="${i}"/>`;
    });
    svg.innerHTML = s;
    RAF(() => RAF(() => svg.querySelectorAll('.sb').forEach((b) => { b.setAttribute('y', b.dataset.y); b.setAttribute('height', b.dataset.h); })));
    svg.querySelectorAll('.hit').forEach((h) => { h.onpointermove = (e) => { const i = +h.dataset.i; showTip(e.clientX, e.clientY, data.taskPriority[i].name + ' priority', [['Unfinished', WV[i], '#fff']]); }; h.onpointerleave = hideTip; });
  }

  /* ---------- controls ---------- */
  const host = $id('period');
  host.innerHTML = [7, 30, 90].map((d) => `<button type="button" data-days="${d}" aria-pressed="${d === period}">${d}D</button>`).join('');
  host.querySelectorAll('button').forEach((b) => (b.onclick = () => onPeriod(+b.dataset.days)));
  const onClick = (e) => {
    const link = e.target.closest('a[data-nav]');
    if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); hideTip(); onNavigate(link.getAttribute('href'));
  };
  root.addEventListener('click', onClick);
  function updateAll() { updateNW(); updateAlloc(); updateRet(); updateCash(); updatePay(); updateGoals(); updateFlow(); updateCrypto(); updateStocks(); }

  let rz; const ro = new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (!started) return; cancelAnimationFrame(nwRaf); nwGrow = 1; drawNW(); updateFlow(true); updateStocks(true); updateCash(true); updateGoals(); }, 120); });
  let started = false;
  ['nw', 'flow', 'stocks', 'cash'].forEach((id) => ro.observe($id(id)));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    if (!alive) return;
    $id('grid').classList.add('in');
    root.querySelectorAll('.card').forEach((c, i) => (c.style.transitionDelay = (i * 60) + 'ms'));
    updateAll(); started = true;
  });

  return () => { alive = false; frames.forEach((f) => cancelAnimationFrame(f)); ro.disconnect(); clearTimeout(rz); root.removeEventListener('click', onClick); };
}

export function FinanceBento({ data, period, onPeriod, onNavigate, title = 'Overview', subtitle = '' }) {
  const ref = React.useRef(null);
  const actions = React.useRef({});
  actions.current = { onPeriod, onNavigate };
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = markup({ title, subtitle });
    const stop = mount(el, data, { period, onPeriod: (d) => actions.current.onPeriod(d), onNavigate: (to) => actions.current.onNavigate(to) });
    return () => { stop(); el.innerHTML = ''; };
  }, [data, title, subtitle]); // `period` belongs to `data`, so it is read when the data arrives
  return (
    <>
      <style>{CSS}</style>
      <div ref={ref} className="fpb" />
    </>
  );
}

export default FinanceBento;
