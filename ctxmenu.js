/* Full context menus for the QA dashboard: item cards/rows, modules, and the page background.
   Loaded by copy.js on every page. */
(function () {
  var menu = null, submenu = null;
  var MANUAL = 'medcmms_manual_verdict';

  function closeAll() {
    if (submenu) { submenu.remove(); submenu = null; }
    if (menu) { menu.remove(); menu = null; }
  }
  function copy(txt) {
    var tmp = document.createElement('button');
    tmp.style.display = 'none';
    document.body.appendChild(tmp);
    if (window.__copyText) window.__copyText(tmp, txt);
    else if (navigator.clipboard) navigator.clipboard.writeText(txt);
    setTimeout(function () { tmp.remove(); }, 2200);
  }
  function dl(name, text, type) {
    var b = new Blob([text], { type: type || 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }
  function abs(u) { return new URL(u, location.href).href; }
  function dataFor(id) {
    var d = window.DATA || [];
    for (var i = 0; i < d.length; i++) if (d[i].id === id) return d[i];
    return null;
  }
  function manual() { try { return JSON.parse(localStorage.getItem(MANUAL) || '{}'); } catch (e) { return {}; } }
  function setManual(id, v) {
    var m = manual();
    if (v) m[id] = v; else delete m[id];
    localStorage.setItem(MANUAL, JSON.stringify(m));
    markChips();
  }
  function markChips() {
    var m = manual();
    document.querySelectorAll('.req[id^="item-"], .one').forEach(function (card) {
      var idEl = card.querySelector('.rhead .mono');
      if (!idEl) return;
      var id = idEl.textContent.trim();
      var old = card.querySelector('.manual-chip');
      if (m[id]) {
        if (!old) {
          old = document.createElement('span');
          old.className = 'chip manual-chip';
          old.style.cssText = 'background:#132c4f;border:1px solid #2f6fd0;color:#8fb6ff;font-size:11.5px';
          idEl.parentNode.insertBefore(old, idEl.nextSibling);
        }
        old.textContent = 'حكم يدوي: ' + m[id];
      } else if (old) old.remove();
    });
  }
  function itemOf(el) {
    var card = el.closest('.req[id^="item-"], .one, .drow');
    if (card) {
      var mono = card.querySelector('.mono');
      if (card.id && card.id.indexOf('item-') === 0) return { id: card.id.slice(5), el: card };
      if (mono) return { id: mono.textContent.trim(), el: card };
    }
    if (/\/(req-[^\/]+\.html|case-TC-\d+\.html)$/.test(location.pathname)) {
      var host = document.querySelector('.notehost[data-id]');
      if (host && !el.closest('.ctxmenu')) return { id: host.dataset.id, el: document.querySelector('section') };
    }
    return null;
  }
  function moduleOf(el) {
    var a = el.closest('a[href^="#mod-"]');
    if (a) return decodeURIComponent(a.getAttribute('href').slice(5));
    var sec = el.closest('[data-mod]');
    if (sec) return sec.dataset.mod;
    var tr = el.closest('tr');
    if (tr && tr.querySelector('a[href^="#mod-"]')) return decodeURIComponent(tr.querySelector('a[href^="#mod-"]').getAttribute('href').slice(5));
    return null;
  }

  function navTargets(id) {
    /* detail pages: use the same links the top strip uses, so both do exactly the same thing */
    var strip = document.querySelector('.onenav');
    if (strip) {
      var links = Array.prototype.filter.call(strip.querySelectorAll('a[href]'), function (a) {
        return /^(req|case)-[^\/]+\.html$/.test(a.getAttribute('href'));
      });
      var cur = (strip.querySelector('.pos') || {}).textContent || '';
      if (cur.indexOf(id) >= 0 && links.length) {
        return { prev: links[0] ? links[0].getAttribute('href') : null,
                 next: links[1] ? links[1].getAttribute('href') : null,
                 all: /^TC-/.test(id) ? 'cases.html' : 'requirements.html' };
      }
    }
    var d = window.DATA || [];
    var idx = -1;
    for (var i = 0; i < d.length; i++) if (d[i].id === id) { idx = i; break; }
    if (idx < 0) return { prev: null, next: null, all: /^TC-/.test(id) ? 'cases.html' : 'requirements.html' };
    return {
      prev: idx > 0 ? 'req-' + d[idx - 1].id + '.html' : null,
      next: idx < d.length - 1 ? 'req-' + d[idx + 1].id + '.html' : null,
      all: 'requirements.html'
    };
  }
  function itemMenu(id) {
    var d = dataFor(id);
    var quote = '';
    if (d) quote = d.quote;
    else {
      var q = document.querySelector('.qtext[data-full]');
      if (q) quote = q.dataset.full || q.textContent || '';
    }
    var nav = navTargets(id);
    var items = [];
    if (nav.prev) items.push({ label: '‹ البند السابق', run: function () { location.href = nav.prev; } });
    if (nav.next) items.push({ label: 'البند التالي ›', run: function () { location.href = nav.next; } });
    items.push({ label: 'كل البنود', run: function () { location.href = nav.all; } });
    items.push({ sep: 1 });
    items = items.concat([
      { label: 'افتح صفحة البند', run: function () { location.href = 'req-' + id + '.html'; } },
      { label: 'نسخ رقم البند', run: function () { copy(id); } },
      { label: 'نسخ اللينك المباشر', run: function () { copy(abs('req-' + id + '.html')); } },
      { label: 'نسخ نص البند', run: function () { copy(quote || id); } },
      { sep: 1 },
      { label: 'نسخ بروميت الإصلاح', run: function () { copyPrompt('fix', id); } },
      { label: 'نسخ بروميت المراجعة', run: function () { copyPrompt('review', id); } },
      { sep: 1 },
      { label: 'إضافة/تعديل ملاحظة', run: function () { focusNote(id); } },
      { label: 'تعليم الحكم (PASS / FAIL / غير مُقيَّم)', run: function () { verdictSub(id); } },
      { label: 'تصدير البند (JSON)', run: function () {
          dl('item-' + id + '.json', JSON.stringify({ id: id, item: d || null, quote: quote, url: abs('req-' + id + '.html'), exported_at: new Date().toISOString() }, null, 1));
        } }
    ]);
    return items;
  }
  function copyPrompt(kind, id) {
    var local = document.querySelector('[data-prompt]');
    var pageId = (document.querySelector('.notehost[data-id]') || {}).dataset ? document.querySelector('.notehost[data-id]').dataset.id : null;
    if (pageId === id && local) { copy(local.getAttribute('data-prompt')); return; }
    if (kind === 'fix') {
      if (window.PROMPTS && window.PROMPTS[id]) { copy(window.PROMPTS[id]); return; }
      window.open('fix-prompts.html#p-' + id, '_blank');
      return;
    }
    var sc = document.createElement('script');
    sc.src = 'review-prompts.js';
    sc.onload = function () {
      var t = (window.REVIEW || {})[id];
      if (t) copy(t); else window.open('review-prompts.html#rp-' + id, '_blank');
    };
    sc.onerror = function () { window.open('review-prompts.html#rp-' + id, '_blank'); };
    document.head.appendChild(sc);
  }
  function focusNote(id) {
    var host = document.querySelector('.notehost[data-id="' + id + '"]');
    if (!host) { location.href = 'req-' + id + '.html#notes'; return; }
    function tryFocus() {
      var body = host.querySelector('.aibody');
      if (body && body.hidden) {
        var btn = host.querySelector('.ailab .fbtn');
        if (btn) btn.click();
      }
      var ta = host.querySelector('textarea');
      if (ta) {
        host.scrollIntoView({ block: 'center' });
        ta.focus();
        ta.style.outline = '2px solid #2f6fd0';
        setTimeout(function () { ta.style.outline = ''; }, 2500);
      }
    }
    tryFocus();
    setTimeout(tryFocus, 300);
  }
  function verdictSub(id) {
    var rect = menu ? menu.getBoundingClientRect() : { right: 200, top: 100 };
    var items = [
      { label: 'PASS — مكتمل', run: function () { setManual(id, 'PASS'); } },
      { label: 'FAIL — ناقص', run: function () { setManual(id, 'FAIL'); } },
      { label: 'غير مُقيَّم', run: function () { setManual(id, 'غير مُقيَّم'); } },
      { label: 'امسح الحكم اليدوي', run: function () { setManual(id, null); } }
    ];
    show(rect.right - 8, rect.top, items, true);
  }
  function moduleMenu(m) {
    var ids = (window.DATA || []).filter(function (r) { return r.module === m; });
    return [
      { label: 'فلترة الصفحة بالموديول ده', run: function () {
          var sel = document.getElementById('f-m');
          if (sel) { sel.value = m; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.scrollIntoView({ block: 'center' }); }
          else location.href = 'catalog.html#mod-' + encodeURIComponent(m);
        } },
      { label: 'افتح كل بنود الموديول', run: function () { location.href = 'catalog.html#mod-' + encodeURIComponent(m); } },
      { label: 'نسخ اسم الموديول', run: function () { copy(m); } },
      { label: 'نسخ قائمة بنوده', run: function () {
          var txt = ids.map(function (r) { return r.id + ' — ' + r.verdict + ' — ' + r.quote; }).join('\n');
          if (!txt) {
            var sec = document.querySelector('[data-mod="' + m.replace(/"/g, '\\"') + '"]');
            if (sec) {
              txt = Array.prototype.map.call(sec.querySelectorAll('li[data-id]'), function (li) {
                var a = li.querySelector('a.iid');
                return (a ? a.textContent : li.dataset.id) + (li.dataset.q ? ' — ' + li.dataset.q : '');
              }).join('\n');
            }
          }
          copy(txt || m);
        } }
    ];
  }
  function bgMenu() {
    return [
      { label: 'تحديث الصفحة', run: function () { location.reload(); } },
      { label: 'رجوع', run: function () { history.back(); } },
      { label: 'تقدّم', run: function () { history.forward(); } },
      { label: 'نسخ لينك الصفحة', run: function () { copy(location.href); } },
      { label: 'افتح الفهرس', run: function () { location.href = 'catalog.html'; } },
      { sep: 1 },
      { label: 'تصدير الصفحة HTML', run: function () { dl(document.title.replace(/\s+/g, '-') + '.html', '<!doctype html>\n' + document.documentElement.outerHTML, 'text/html;charset=utf-8'); } },
      { label: 'تصدير الصفحة JSON', run: function () {
          dl(document.title.replace(/\s+/g, '-') + '.json', JSON.stringify({ url: location.href, title: document.title, exported_at: new Date().toISOString(), data: window.DATA || null }, null, 1));
        } }
    ];
  }
  function show(x, y, items, isSub) {
    var box = document.createElement('div');
    box.className = 'ctxmenu';
    items.forEach(function (it) {
      if (it.sep) { var hr = document.createElement('div'); hr.className = 'ctxsep'; box.appendChild(hr); return; }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ctxitem'; b.textContent = it.label;
      b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closeAll(); it.run(); });
      box.appendChild(b);
    });
    document.body.appendChild(box);
    var r = box.getBoundingClientRect();
    box.style.left = Math.max(6, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
    box.style.top = Math.max(6, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
    if (isSub) submenu = box; else menu = box;
  }
  function open(ev) {
    var t = ev.target;
    if (t.closest('.ctxmenu')) return;
    closeAll();
    var it = itemOf(t);
    if (it) { ev.preventDefault(); show(ev.clientX, ev.clientY, itemMenu(it.id)); return; }
    var m = moduleOf(t);
    if (m) { ev.preventDefault(); show(ev.clientX, ev.clientY, moduleMenu(m)); return; }
    ev.preventDefault();
    show(ev.clientX, ev.clientY, bgMenu());
  }
  document.addEventListener('contextmenu', open);
  document.addEventListener('click', function (e) { if (!e.target.closest('.ctxmenu')) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  var lp = null;
  document.addEventListener('touchstart', function (e) {
    if (e.target.closest('.ctxmenu')) return;
    var t = e.touches[0];
    lp = setTimeout(function () { open({ target: e.target, clientX: t.clientX, clientY: t.clientY, preventDefault: function () {} }); }, 550);
  }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) { document.addEventListener(ev, function () { clearTimeout(lp); }, { passive: true }); });
  var st = document.createElement('style');
  st.textContent = '.ctxmenu{position:fixed;z-index:9999;min-width:250px;background:#0b1a2b;border:1px solid #24405f;border-radius:12px;padding:6px;box-shadow:0 14px 40px rgba(0,0,0,.55);font-size:14px}' +
    '.ctxitem{display:block;width:100%;text-align:right;background:transparent;border:0;color:#e8eef7;padding:8px 10px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:14px}' +
    '.ctxitem:hover{background:#16304f}' +
    '.ctxsep{height:1px;background:#1c2c44;margin:5px 4px}';
  document.head.appendChild(st);
  setTimeout(markChips, 1200);
  window.__ctxMenu = { open: open, close: closeAll, manual: manual };
})();
