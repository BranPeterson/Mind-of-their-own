/* MOTO comic reader
   Horizontal page flip (3D leaf turn) and horizontal strip mode.
   Shared by index.html and studio.html so Bran's preview matches the live site exactly.

   MotoReader.mount(el, {
     chapters: [...],          // from content/comic.json (only the ones to show)
     direction: 'ltr'|'rtl',
     chapterId, page,          // where to start (page is 0 based)
     mode: 'flip'|'strip',
     resolveSrc: page => url,  // optional, Studio uses this for local drafts
     onChange: ({chapterId, page}) => {},
     onClose: () => {}         // optional, shows a close button
   })
*/
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const ICON = {
    left: '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>',
    zoom: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M10.5 7.5v6M7.5 10.5h6"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="3" y="7" width="18" height="10" rx="2"/></svg>'
  };

  // one hidden SVG filter for the hand inked keyline, shared by every reader on the page
  function ensureInkFilter() {
    if (document.getElementById('mr-ink')) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML = '<filter id="mr-ink"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/>' +
      '<feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>';
    document.body.appendChild(svg);
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /** Build one page element with Bran's alignment applied. Exported for the Studio. */
  function pageEl(page, src) {
    const d = document.createElement('div');
    d.className = 'mr-page fit-' + (page.fit || 'fit');
    d.style.background = page.bg || '#000';
    if (src) {
      const img = new Image();
      img.alt = page.alt || '';
      img.decoding = 'async';
      img.draggable = false;
      img.src = src;
      img.style.transform = pageTransform(page);
      img.onerror = () => { img.remove(); d.insertAdjacentHTML('beforeend', '<div class="mr-missing">Page image missing</div>'); };
      d.appendChild(img);
    } else {
      d.innerHTML = '<div class="mr-missing">No image yet</div>';
    }
    return d;
  }
  function pageTransform(p) {
    const x = (p.x || 0) * 100, y = (p.y || 0) * 100;
    return `translate(${x}%, ${y}%) rotate(${p.rot || 0}deg) scale(${p.zoom || 1})`;
  }

  function mount(root, opts) {
    ensureInkFilter();
    const o = Object.assign({ direction: 'ltr', mode: 'flip', page: 0 }, opts);
    const resolve = o.resolveSrc || (p => p.src);
    let chapters = (o.chapters || []).filter(c => c && c.pages);
    let ci = Math.max(0, chapters.findIndex(c => c.id === o.chapterId));
    let pi = o.page || 0;
    let mode = o.mode;
    let busy = false, ended = false;
    let zoom = 1, zx = 0, zy = 0;
    const rtl = () => o.direction === 'rtl';

    root.classList.add('mr');
    root.tabIndex = 0;
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'Comic reader');
    root.innerHTML = `
      <div class="mr-top">
        <div class="mr-title"><span>Chapter</span><b></b></div>
        <div class="mr-seg" role="group" aria-label="Reading mode">
          <button class="mr-btn" data-mode="flip" aria-pressed="true">Flip</button>
          <button class="mr-btn" data-mode="strip" aria-pressed="false">Strip</button>
        </div>
        <button class="mr-btn mr-hide-sm" data-act="zoom" aria-label="Zoom">${ICON.zoom}</button>
        <button class="mr-btn" data-act="thumbs" aria-label="All pages" aria-pressed="false">${ICON.grid}</button>
        <button class="mr-btn" data-act="full" aria-label="Full screen">${ICON.full}</button>
        ${o.onClose ? `<button class="mr-btn" data-act="close" aria-label="Close reader">${ICON.close}</button>` : ''}
      </div>
      <div class="mr-viewport"><div class="mr-stage"></div></div>
      <div class="mr-strip" hidden></div>
      <button class="mr-arrow l" aria-label="Previous page">${ICON.left}</button>
      <button class="mr-arrow r" aria-label="Next page">${ICON.right}</button>
      <div class="mr-thumbs" aria-label="Pages"></div>
      <div class="mr-rotate">${ICON.phone} Turn your phone sideways for bigger pages</div>
      <div class="mr-bottom">
        <div class="mr-scrub"><span class="mr-count">1 / 1</span><input type="range" min="1" max="1" value="1" aria-label="Page"></div>
        <div class="mr-hint">Drag, swipe or use the arrow keys to turn pages</div>
      </div>`;
    const $ = s => root.querySelector(s);
    const viewport = $('.mr-viewport'), stage = $('.mr-stage'), strip = $('.mr-strip');
    const thumbs = $('.mr-thumbs'), range = $('.mr-scrub input'), count = $('.mr-count');
    const arrowL = $('.mr-arrow.l'), arrowR = $('.mr-arrow.r');
    root.classList.toggle('rtl', rtl());

    const ch = () => chapters[ci];
    const pages = () => (ch() ? ch().pages : []);

    /* ---------- sizing ---------- */
    function ratioOf(p) { return p && p.spread ? 8 / 3 : 4 / 3; }
    function fitBox(ratio, box) {
      const W = box.clientWidth - 24, H = box.clientHeight;
      let w = W, h = w / ratio;
      if (h > H) { h = H; w = h * ratio; }
      return { w: Math.max(40, Math.floor(w)), h: Math.max(30, Math.floor(h)) };
    }
    function sizeStage() {
      const s = fitBox(ratioOf(pages()[pi]), viewport);
      stage.style.width = s.w + 'px'; stage.style.height = s.h + 'px';
    }

    /* ---------- flip mode ---------- */
    function slot(page, extraClass) {
      const s = document.createElement('div');
      s.className = 'mr-slot ' + (extraClass || '');
      const z = document.createElement('div'); z.className = 'mr-zoomwrap';
      z.appendChild(pageEl(page, resolve(page)));
      s.appendChild(z);
      return s;
    }
    function renderFlip() {
      stage.innerHTML = '';
      ended = false;
      const list = pages();
      if (!list.length) {
        stage.style.width = '100%'; stage.style.height = '100%';
        stage.innerHTML = '<div class="mr-empty">Pages for this chapter are on the way.</div>';
        updateUI(); return;
      }
      sizeStage();
      const cur = slot(list[pi], 'mr-current');
      const frame = document.createElement('div'); frame.className = 'mr-frame';
      stage.append(cur, frame);
      resetZoom();
      preload();
      updateUI();
    }
    function preload() {
      [pi + 1, pi + 2, pi - 1].forEach(i => { const p = pages()[i]; if (p) { const im = new Image(); im.src = resolve(p); } });
    }

    // Build the leaf for a turn. forward = moving to a later page.
    function buildTurn(forward) {
      const list = pages();
      const target = forward ? pi + 1 : pi - 1;
      if (!list[target]) return null;
      stage.innerHTML = '';
      const under = slot(forward ? list[target] : list[pi], 'mr-under');
      const us = document.createElement('div'); us.className = 'mr-under-shade'; under.appendChild(us);
      const leaf = document.createElement('div'); leaf.className = 'mr-leaf';
      const front = document.createElement('div'); front.className = 'mr-face mr-front';
      front.appendChild(pageEl(forward ? list[pi] : list[target], resolve(forward ? list[pi] : list[target])));
      const shade = document.createElement('div'); shade.className = 'mr-shade'; front.appendChild(shade);
      const back = document.createElement('div'); back.className = 'mr-face mr-back';
      leaf.append(front, back);
      const frame = document.createElement('div'); frame.className = 'mr-frame';
      stage.append(under, leaf, frame);
      return { leaf, target, forward };
    }
    // progress 0 = leaf flat, 1 = leaf fully turned away
    function setLeaf(t, progress) {
      const sign = rtl() ? 1 : -1;
      const ang = sign * 180 * progress;
      const lift = Math.sin(progress * Math.PI) * 0.035;
      t.leaf.style.transform = `rotateY(${ang}deg) scale(${1 + lift})`;
      stage.style.setProperty('--p', progress.toFixed(3));
    }
    function animateTurn(t, from, to, ms, done) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) ms = 1;
      const t0 = performance.now();
      busy = true;
      function step(now) {
        const k = clamp((now - t0) / ms, 0, 1);
        const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        setLeaf(t, from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else { busy = false; done(); }
      }
      requestAnimationFrame(step);
    }
    function turn(forward) {
      if (busy || zoom > 1) return;
      const list = pages();
      if (forward && pi >= list.length - 1) { showEnd(); return; }
      if (!forward && ended) { hideEnd(); return; }
      if (!forward && pi <= 0) return;
      // spread size changes: resize stage first for the destination page
      const t = buildTurn(forward);
      if (!t) return;
      if (forward) {
        animateTurn(t, 0, 1, 720, () => { pi = t.target; renderFlip(); emit(); });
      } else {
        setLeaf(t, 1);
        animateTurn(t, 1, 0, 720, () => { pi = t.target; renderFlip(); emit(); });
      }
    }

    /* drag to turn */
    let drag = null;
    viewport.addEventListener('pointerdown', e => {
      if (mode !== 'flip' || busy || e.button > 0) return;
      if (zoom > 1) { drag = { pan: true, x: e.clientX, y: e.clientY, zx, zy }; viewport.setPointerCapture(e.pointerId); return; }
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), started: false, turn: null };
      viewport.setPointerCapture(e.pointerId);
    });
    viewport.addEventListener('pointermove', e => {
      if (!drag) return;
      if (drag.pan) {
        zx = drag.zx + (e.clientX - drag.x); zy = drag.zy + (e.clientY - drag.y); applyZoom(); return;
      }
      let dx = e.clientX - drag.x;
      if (!drag.started) {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        drag.started = true;
        const forward = rtl() ? dx > 0 : dx < 0;
        if (forward && pi >= pages().length - 1) { drag.end = true; return; }
        drag.turn = buildTurn(forward);
        if (!drag.turn) { drag = null; return; }
        if (!forward) setLeaf(drag.turn, 1);
      }
      if (!drag.turn) return;
      const w = stage.clientWidth;
      const raw = Math.abs(dx) / (w * 0.9);
      const pr = drag.turn.forward ? clamp(raw, 0, 1) : clamp(1 - raw, 0, 1);
      setLeaf(drag.turn, pr);
      drag.pr = pr;
    });
    function endDrag(e) {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.pan) return;
      if (d.end) { showEnd(); return; }
      if (!d.started) { tapAt(e); return; }
      if (!d.turn) return;
      const dt = performance.now() - d.t;
      const fast = dt < 260;
      const t = d.turn, pr = d.pr == null ? (t.forward ? 0 : 1) : d.pr;
      const commit = t.forward ? (pr > .35 || fast) : (pr < .65 || fast);
      const to = t.forward ? (commit ? 1 : 0) : (commit ? 0 : 1);
      animateTurn(t, pr, to, 380, () => { if (commit) pi = t.target; renderFlip(); if (commit) emit(); });
    }
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', () => { if (drag && drag.turn) renderFlip(); drag = null; });

    function tapAt(e) {
      const r = viewport.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      if (zoom > 1) return;
      if (fx < .3) turn(rtl());
      else if (fx > .7) turn(!rtl());
      else root.classList.toggle('chrome-off');
    }
    viewport.addEventListener('dblclick', e => {
      if (mode !== 'flip') return;
      if (zoom > 1) { resetZoom(); return; }
      const r = stage.getBoundingClientRect();
      zoom = 2.2; zx = -(e.clientX - r.left) * (zoom - 1); zy = -(e.clientY - r.top) * (zoom - 1);
      applyZoom();
    });
    function applyZoom() {
      const w = stage.clientWidth, h = stage.clientHeight;
      zx = clamp(zx, -w * (zoom - 1), 0); zy = clamp(zy, -h * (zoom - 1), 0);
      const z = stage.querySelector('.mr-current .mr-zoomwrap');
      if (z) z.style.transform = zoom > 1 ? `translate(${zx}px,${zy}px) scale(${zoom})` : '';
      root.classList.toggle('zoomed', zoom > 1);
    }
    function resetZoom() { zoom = 1; zx = zy = 0; applyZoom(); }

    /* wheel and trackpad: horizontal or vertical scroll turns pages */
    let wheelAcc = 0, wheelLock = 0;
    root.addEventListener('wheel', e => {
      if (mode !== 'flip' || zoom > 1) return;
      if (!root.matches(':hover') && document.activeElement !== root) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLock) return;
      wheelAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(wheelAcc) > 60) {
        const forward = wheelAcc > 0; wheelAcc = 0; wheelLock = now + 650;
        turn(forward);
      }
    }, { passive: false });

    /* ---------- strip mode ---------- */
    function renderStrip() {
      strip.innerHTML = '';
      const list = pages();
      const h = strip.clientHeight - 36;
      list.forEach((p, i) => {
        const cell = document.createElement('div'); cell.className = 'mr-cell';
        const r = ratioOf(p);
        const w = Math.min(h * r, strip.clientWidth * .86);
        cell.style.width = w + 'px'; cell.style.height = (w / r) + 'px';
        cell.innerHTML = `<b>${i + 1}</b>`;
        const pe = pageEl(p, resolve(p));
        const img = pe.querySelector('img'); if (img) img.loading = 'lazy';
        cell.appendChild(pe);
        strip.appendChild(cell);
      });
      requestAnimationFrame(() => { const c = strip.children[pi]; if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' }); });
      updateUI();
    }
    let stripTick = 0;
    strip.addEventListener('scroll', () => {
      cancelAnimationFrame(stripTick);
      stripTick = requestAnimationFrame(() => {
        const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2;
        let best = 0, bd = 1e9;
        [...strip.children].forEach((c, i) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
        if (best !== pi) { pi = best; updateUI(); emit(); }
      });
    });
    // vertical wheel scrolls the strip sideways
    strip.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip.scrollLeft += (rtl() ? -1 : 1) * e.deltaY; }
    }, { passive: false });

    /* ---------- end of chapter ---------- */
    function showEnd() {
      if (ended) return;
      ended = true;
      const next = chapters[ci + 1];
      const end = document.createElement('div'); end.className = 'mr-end';
      end.innerHTML = `<p>End of chapter ${ch().number || ci + 1}</p><h3>${esc(ch().title || '')}</h3>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center">
          <button class="mr-btn" data-act="restart">Read again</button>
          ${next ? `<button class="mr-btn primary" data-act="nextch">Next: ${esc(next.title)}</button>` : '<button class="mr-btn primary" data-act="close-end">More pages soon</button>'}
        </div>`;
      stage.appendChild(end);
      updateUI();
    }
    function hideEnd() { ended = false; renderFlip(); }

    /* ---------- UI ---------- */
    function updateUI() {
      const list = pages(), c = ch();
      $('.mr-title b').textContent = c ? c.title : '';
      $('.mr-title span').textContent = c ? 'Chapter ' + (c.number || ci + 1) : '';
      const n = list.length;
      count.textContent = n ? `${pi + 1} / ${n}` : '0 / 0';
      range.max = Math.max(1, n); range.value = pi + 1;
      range.style.direction = rtl() ? 'rtl' : 'ltr';
      const atStart = pi <= 0, atEnd = ended;
      (rtl() ? arrowR : arrowL).disabled = atStart && !ended;
      (rtl() ? arrowL : arrowR).disabled = atEnd || !n;
      root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
      renderThumbsCurrent();
    }
    function renderThumbs() {
      thumbs.innerHTML = '';
      pages().forEach((p, i) => {
        const b = document.createElement('button');
        b.className = 'mr-thumb' + (p.spread ? ' spread' : '');
        b.setAttribute('aria-label', 'Page ' + (i + 1));
        b.appendChild(pageEl(p, resolve(p)));
        b.insertAdjacentHTML('beforeend', `<i>${i + 1}</i>`);
        b.onclick = () => go(i);
        thumbs.appendChild(b);
      });
      renderThumbsCurrent();
    }
    function renderThumbsCurrent() {
      [...thumbs.children].forEach((b, i) => b.setAttribute('aria-current', i === pi));
    }
    function esc(s) { return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

    function render() {
      root.classList.toggle('rtl', rtl());
      const flip = mode === 'flip';
      viewport.hidden = !flip; strip.hidden = flip;
      arrowL.hidden = arrowR.hidden = !flip;
      renderThumbs();
      flip ? renderFlip() : renderStrip();
    }
    function emit() { o.onChange && o.onChange({ chapterId: ch() && ch().id, page: pi }); }

    function go(i) {
      const n = pages().length; if (!n) return;
      i = clamp(i, 0, n - 1);
      if (i === pi && !ended) return;
      pi = i;
      if (mode === 'flip') renderFlip(); else { const c = strip.children[pi]; c && c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); updateUI(); }
      emit();
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b === arrowL) turn(rtl());
      else if (b === arrowR) turn(!rtl());
      else if (b.dataset.mode) { mode = b.dataset.mode; render(); }
      else if (b.dataset.act === 'thumbs') { const on = root.classList.toggle('thumbs-on'); b.setAttribute('aria-pressed', on); if (on) { const t = thumbs.children[pi]; t && t.scrollIntoView({ inline: 'center', block: 'nearest' }); } }
      else if (b.dataset.act === 'full') toggleFull();
      else if (b.dataset.act === 'zoom') { if (zoom > 1) resetZoom(); else { zoom = 2; zx = -stage.clientWidth / 2; zy = -stage.clientHeight / 2; applyZoom(); } }
      else if (b.dataset.act === 'close') o.onClose && o.onClose();
      else if (b.dataset.act === 'restart') { pi = 0; renderFlip(); emit(); }
      else if (b.dataset.act === 'nextch') { setChapter(chapters[ci + 1].id, 0); }
      else if (b.dataset.act === 'close-end') hideEnd();
    });
    range.addEventListener('input', () => go(+range.value - 1));
    root.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      const k = e.key;
      let dir = 0; // +1 forward, -1 back
      if (k === 'PageDown' || (k === ' ' && !e.shiftKey)) dir = 1;
      else if (k === 'PageUp' || (k === ' ' && e.shiftKey)) dir = -1;
      else if (k === 'ArrowRight') dir = rtl() ? -1 : 1;
      else if (k === 'ArrowLeft') dir = rtl() ? 1 : -1;
      if (dir) { e.preventDefault(); mode === 'flip' ? turn(dir > 0) : go(pi + dir); return; }
      if (k === 'Home') go(0);
      else if (k === 'End') go(pages().length - 1);
      else if (k === 'f' || k === 'F') toggleFull();
      else if (k === 'Escape') { if (zoom > 1) resetZoom(); else if (!document.fullscreenElement && o.onClose) o.onClose(); }
    });
    function toggleFull() {
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else (root.requestFullscreen || root.webkitRequestFullscreen).call(root).catch(() => {});
      } catch (_) {}
    }
    const ro = new ResizeObserver(() => { if (busy) return; mode === 'flip' ? (pages().length && (sizeStage(), applyZoom())) : renderStrip(); });
    ro.observe(root);

    function setChapter(id, page) {
      const i = chapters.findIndex(c => c.id === id);
      if (i < 0) return;
      ci = i; pi = page || 0; ended = false;
      render(); emit();
    }

    render();
    return {
      go, next: () => turn(true), prev: () => turn(false), setChapter,
      setMode: m => { mode = m; render(); },
      update(newChapters, direction) {
        chapters = (newChapters || []).filter(c => c && c.pages);
        if (direction) o.direction = direction;
        ci = clamp(ci, 0, Math.max(0, chapters.length - 1));
        pi = clamp(pi, 0, Math.max(0, pages().length - 1));
        render();
      },
      get state() { return { chapterId: ch() && ch().id, page: pi, mode }; },
      focus: () => root.focus(),
      destroy() { ro.disconnect(); root.innerHTML = ''; root.classList.remove('mr'); }
    };
  }

  window.MotoReader = { mount, pageEl, pageTransform };
})();
