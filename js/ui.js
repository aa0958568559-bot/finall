// 畫面共用元件
import { DAY_LABEL, toMin } from './logic/schedule.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2800);
}

export function openModal(html, wide = false) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.dataset.action = 'backdrop';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(back);
  back.querySelectorAll('[data-fscope]').forEach(applyFilter);
  const f = back.querySelector('input, select, textarea, button');
  if (f) f.focus({ preventScroll: true });
}
// 取代瀏覽器內建的 confirm()：LINE、IG 等 App 內建瀏覽器常常把 confirm 直接擋掉（回傳 false），按鈕就像沒反應
export function ask(message, okText = '確定', cancelText = '取消') {
  return new Promise(resolve => {
    const back = document.createElement('div');
    back.className = 'modal-back ask-back';
    back.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true"><p class="ask-text">${esc(message)}</p>
      <div class="row ask-btns"><button class="btn outline grow" data-ask="0">${esc(cancelText)}</button><button class="btn grow" data-ask="1">${esc(okText)}</button></div></div>`;
    const done = v => { back.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    back.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-ask]');
      if (b) done(b.dataset.ask === '1'); else if (e.target === back) done(false);
    });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(back);
    back.querySelector('[data-ask="1"]').focus({ preventScroll: true });
  });
}
export function closeModal() { document.querySelectorAll('.modal-back').forEach(m => m.remove()); }
export const modalHead = title => `<div class="modal-head"><h2>${esc(title)}</h2><button class="btn ghost small" data-action="close-modal">關閉</button></div>`;

const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  select: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  timetable: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  exams: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  progress: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  guide: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  admin: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>'
};
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ''}</svg>`;

export function progressBar(done, doing, need, big = false) {
  const a = Math.min(100, (done / need) * 100);
  const b = Math.min(100 - a, (doing / need) * 100);
  return `<div class="progress ${big ? 'big' : ''}" role="img" aria-label="已修 ${done}、修課中 ${doing}、共需 ${need} 學分"><div class="done" style="width:${a}%"></div><div class="doing" style="width:${b}%"></div></div>`;
}

export const empty = (text, btn = '') => `<div class="empty"><p>${text}</p>${btn}</div>`;
export const stars = v => `<span class="stars-inline" aria-label="${v} 顆星">${'★'.repeat(Math.round(v))}${'☆'.repeat(5 - Math.round(v))}</span>`;

// 週課表：items [{name, sub, slots, color}]；blocked [{day,start,end,label}]
export function timetable(items, blocked = [], hourH = 36) {
  const startH = 8, endH = 21, H = hourH;
  const top = t => ((toMin(t) - startH * 60) / 60) * H;
  const days = [1, 2, 3, 4, 5, ...[6, 7].filter(d => items.some(it => it.slots.some(s => s.day === d)) || blocked.some(u => u.day === d))];
  const cols = days.map(d => {
    const blocks = [];
    items.forEach((it, i) => it.slots.filter(s => s.day === d).forEach(s => {
      const act = it.id ? ` data-action="tt-course" data-id="${esc(it.id)}" role="button" tabindex="0"` : '';
      blocks.push(`<div class="tt-block c${(it.color ?? i) % 5}${it.id ? ' clickable' : ''}"${act} style="top:${top(s.start)}px;height:${Math.max(18, top(s.end) - top(s.start) - 2)}px" title="${esc(it.name)} ${s.start}-${s.end}"><b>${esc(it.name)}</b><span>${s.start}-${s.end}</span>${it.sub ? `<span>${esc(it.sub)}</span>` : ''}</div>`);
    }));
    blocked.filter(u => u.day === d).forEach(u => {
      blocks.push(`<div class="tt-block blocked" style="top:${top(u.start)}px;height:${Math.max(18, top(u.end) - top(u.start) - 2)}px" title="${esc(u.label)}"><b>${esc(u.label || '不可上課')}</b><span>不可上課</span></div>`);
    });
    return `<div class="tt-col" style="--h:${H}px;height:${(endH - startH) * H}px">${blocks.join('')}</div>`;
  });
  const hours = Array.from({ length: endH - startH + 1 }, (_, i) => startH + i);
  return `<div class="tt-wrap"><p class="tt-swipe-hint small muted">↔ 左右滑動查看完整課表</p><div class="tt" style="grid-template-columns:44px repeat(${days.length}, 1fr)">
    <div></div>${days.map(d => `<div class="tt-head">${DAY_LABEL[d]}</div>`).join('')}
    <div class="tt-hours" style="height:${(endH - startH) * H}px">${hours.map(h => `<div style="top:${(h - startH) * H}px">${h}:00</div>`).join('')}</div>
    ${cols.join('')}
  </div></div>`;
}

export function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- 清單搜尋＋多選篩選（不用重畫整頁，直接在畫面上隱藏不符合的項目） ----------
// 項目要有 data-filter-item="可搜尋的文字"，以及 data-f="k:req g:2 ..."（篩選用的標籤）。
// 同一組條件裡勾多個＝符合任一個；不同組之間＝都要符合。搜尋可以直接打字，也可以按「搜尋」或 Enter。
const FS = {};
export function filterBar(key, groups = [], placeholder = '搜尋課名或課號') {
  const st = FS[key] || (FS[key] = { q: '', on: {} });
  const n = Object.values(st.on).reduce((a, v) => a + v.length, 0);
  return `<div class="filter-bar" data-fscope="${esc(key)}">
    <div class="search-inline" role="search"><input class="input" type="search" data-filter value="${esc(st.q)}" placeholder="🔍 ${esc(placeholder)}" aria-label="${esc(placeholder)}"><button type="button" class="btn" data-action="filter-go">搜尋</button></div>
    ${groups.length ? `<details class="filter-panel" ${n ? 'open' : ''}><summary>篩選條件<span class="small muted" data-fcount>${n ? `（已選 ${n} 項）` : '（可複選）'}</span></summary>
      ${groups.map(([g, label, opts]) => `<div class="ff-group"><span class="ff-label">${esc(label)}</span><div class="chips">${opts.map(([v, l]) => {
        const on = (st.on[g] || []).includes(v);
        return `<label class="chip ${on ? 'on' : ''}"><input type="checkbox" class="sr-only" data-ff="${esc(g)}" value="${esc(v)}" ${on ? 'checked' : ''}>${esc(l)}</label>`;
      }).join('')}</div></div>`).join('')}
      <button type="button" class="btn ghost small" data-action="filter-clear">清除條件</button>
    </details>` : ''}
    <p class="small muted" data-filter-empty hidden>找不到符合的項目，換個關鍵字或條件試試看。</p>
  </div>`;
}
const rootOf = bar => bar.closest('[data-froot]') || bar.closest('.card, .onboard-card, .modal') || document;
export function applyFilter(bar) {
  const key = bar.dataset.fscope;
  const q = (bar.querySelector('[data-filter]')?.value || '').trim();
  const on = {};
  bar.querySelectorAll('[data-ff]:checked').forEach(i => (on[i.dataset.ff] = on[i.dataset.ff] || []).push(i.value));
  FS[key] = { q, on };
  const norm = q.toLowerCase().replace(/\s/g, '');
  const active = !!norm || Object.keys(on).length > 0;
  const root = rootOf(bar);
  let shown = 0;
  root.querySelectorAll('[data-filter-item]').forEach(el => {
    const tags = (el.dataset.f || '').split(' ');
    const hit = (!norm || el.dataset.filterItem.toLowerCase().replace(/\s/g, '').includes(norm)) &&
      Object.entries(on).every(([g, vs]) => vs.some(v => tags.includes(`${g}:${v}`)));
    el.hidden = !hit; if (hit) shown++;
  });
  root.querySelectorAll('.completed-group, .fgroup').forEach(g => {
    const n = g.querySelectorAll('[data-filter-item]:not([hidden])').length;
    g.hidden = active && !n;
    const cnt = g.querySelector('[data-gcount]');
    if (cnt) cnt.textContent = active ? `${n} 門符合` : cnt.dataset.gcount;
    if (g.tagName === 'DETAILS') {
      if (active && n && !g.open) { g.open = true; g.dataset.autoOpen = '1'; }
      if (!active && g.dataset.autoOpen) { g.open = false; delete g.dataset.autoOpen; }
    }
  });
  if (active) root.querySelectorAll('details.completed-archive').forEach(d => { if (d.querySelector('[data-filter-item]:not([hidden])')) d.open = true; });
  const n = Object.values(on).reduce((a, v) => a + v.length, 0);
  const c = bar.querySelector('[data-fcount]'); if (c) c.textContent = n ? `（已選 ${n} 項）` : '（可複選）';
  const empty = bar.querySelector('[data-filter-empty]'); if (empty) empty.hidden = !active || shown > 0;
}
export const applyAllFilters = () => document.querySelectorAll('[data-fscope]').forEach(applyFilter);
