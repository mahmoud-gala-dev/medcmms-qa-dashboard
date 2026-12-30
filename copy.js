/* Robust copy for every copy button:
   1) navigator.clipboard.writeText  2) textarea + execCommand('copy')  3) select the text + «اتحدد — دوس Ctrl+C» */
(function () {
  function flash(btn, label, ms) {
    if (!btn) return;
    if (!btn._busy) { btn._lab = btn.textContent; btn._busy = 1; }
    btn.textContent = label;
    btn.classList.add('copied');
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      btn.textContent = btn._lab || 'نسخ';
      btn.classList.remove('copied');
      btn._busy = 0;
    }, ms || 1800);
  }
  function pickTarget(btn) {
    var box = btn ? btn.closest('.qblock,.entry,.promptbox,.one,.card,section') : null;
    if (!box) return null;
    var sel = ['[data-full]', '.qtext', '.prompt', '.ptext', 'pre', 'textarea'];
    for (var i = 0; i < sel.length; i++) {
      var el = box.querySelector(sel[i]);
      if (el && ((el.innerText || el.value || '') + '').trim()) return el;
    }
    return box;
  }
  function selectEl(el) {
    try {
      var r = document.createRange();
      r.selectNodeContents(el);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
      el.scrollIntoView({ block: 'center' });
    } catch (e) {}
  }
  function legacy(btn, text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-2000px;left:0;opacity:0';
      document.body.appendChild(ta);
      var ok = false;
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) { window.__lastCopy = 'execCommand'; flash(btn, 'اتنسخ ✓'); return true; }
    } catch (e) {}
    var el = pickTarget(btn);
    if (el) selectEl(el);
    window.__lastCopy = 'select';
    flash(btn, 'اتحدد — دوس Ctrl+C', 5000);
    return false;
  }
  function copyText(btn, text) {
    text = (text == null) ? '' : String(text);
    if (!text.trim()) { window.__lastCopy = 'empty'; flash(btn, 'مفيش نص', 2500); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      var p = null;
      try { p = navigator.clipboard.writeText(text); } catch (e) { p = null; }
      if (p && p.then) {
        p.then(function () { window.__lastCopy = 'clipboard'; flash(btn, 'اتنسخ ✓'); },
               function () { legacy(btn, text); });
        return;
      }
    }
    legacy(btn, text);
  }
  window.__copyText = copyText;
  function qtext(btn) {
    var q = btn.closest('.qblock');
    var t = q ? q.querySelector('.qtext') : null;
    return t ? (t.dataset.full || t.textContent || '') : '';
  }
  window.cp = function (b) { copyText(b, qtext(b)); };
  window.cpe = function (b) { var e = b.closest('.entry'); copyText(b, e ? (e.dataset.prompt || '') : ''); };
  window.cpAll = function (b, id) {
    var r = (window.DATA || []).filter(function (x) { return x.id === id; })[0];
    var t = r ? (r.id + ' — ' + r.verdict + '\nنص البند من الملف (' + r.doc + ' · القسم ' + r.section + '):\n"' + r.quote + '"\nالموديول: ' + r.module + ' · الأولوية: ' + r.prio) : '';
    copyText(b, t);
  };
  window.copyWithThread = function (b, id) {
    var base = (window.PROMPT_OF && window.PROMPT_OF(id)) || '';
    var t = (typeof threadText === 'function') ? threadText(id) : '';
    copyText(b, base ? (base + (t ? '\n\n' + t : '')) : t);
  };
  var st = document.createElement('style');
  st.textContent = '.copied{outline:2px solid #2ecc8f !important;background:#1f6b4f !important;color:#eafff5 !important}';
  document.head.appendChild(st);
})();

/* ---- Markdown rendering for quoted source text (.qtext[data-full]); copy keeps raw text ---- */
(function () {
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(،])\*([^*\n]+)\*(?=[\s.,;:!?،)]|$)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[\s(،])_([^_\n]+)_(?=[\s.,;:!?،)]|$)/g, '$1<em>$2</em>');
    return s;
  }
  function mdRender(t) {
    t = (t || '').replace(/\r/g, '');
    var out = [], lines = t.split('\n'), i = 0;
    var isUl = function (x) { return /^\s*[-*•]\s+/.test(x); };
    var isOl = function (x) { return /^\s*\d+[.)]\s+/.test(x); };
    var isH = function (x) { return /^\s*#{1,4}\s+/.test(x); };
    while (i < lines.length) {
      var L = lines[i];
      if (/^```/.test(L)) {
        var buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre class="mdpre"><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      if (isUl(L)) {
        var items = [];
        while (i < lines.length && isUl(lines[i])) { items.push('<li>' + inline(lines[i].replace(/^\s*[-*•]\s+/, '')) + '</li>'); i++; }
        out.push('<ul>' + items.join('') + '</ul>');
        continue;
      }
      if (isOl(L)) {
        var ol = [];
        while (i < lines.length && isOl(lines[i])) { ol.push('<li>' + inline(lines[i].replace(/^\s*\d+[.)]\s+/, '')) + '</li>'); i++; }
        out.push('<ol>' + ol.join('') + '</ol>');
        continue;
      }
      if (isH(L)) { out.push('<div class="mdh">' + inline(L.replace(/^\s*#{1,4}\s+/, '')) + '</div>'); i++; continue; }
      if (!L.trim()) { i++; continue; }
      var p = [];
      while (i < lines.length && lines[i].trim() && !/^```/.test(lines[i]) && !isUl(lines[i]) && !isOl(lines[i]) && !isH(lines[i])) { p.push(inline(lines[i])); i++; }
      out.push('<p>' + p.join('<br>') + '</p>');
    }
    return out.join('');
  }
  window.__md = mdRender;
  function renderQ(q) {
    if (!q || q.dataset.md === '1') return;
    var raw = q.dataset.full;
    if (raw == null) return;
    var shown = (q.textContent || '').trim();
    var truncated = shown.slice(-1) === '…' && raw.length > shown.length;
    var txt = truncated ? (raw.slice(0, 200).replace(/\s+$/, '') + '…') : raw;
    q.innerHTML = mdRender(txt);
    q.dataset.md = '1';
    q.classList.add('qmd');
  }

  /* ---- «صفحة البند» link on every requirement row/card in every view mode ---- */
  function mkLink(id) {
    var a = document.createElement('a');
    a.className = 'plink';
    a.href = 'req-' + id + '.html';
    a.textContent = 'صفحة البند ›';
    a.onclick = function (ev) { ev.stopPropagation(); };
    return a;
  }
  function addItemLinks() {
    var i, a, id;
    var cards = document.querySelectorAll('.req[id^="item-"]');
    for (i = 0; i < cards.length; i++) {
      if (cards[i].querySelector('a.plink')) continue;
      id = cards[i].id.slice(5);
      var hd = cards[i].querySelector('.rhead');
      if (hd) hd.appendChild(mkLink(id)); else cards[i].appendChild(mkLink(id));
    }
    var rows = document.querySelectorAll('.drow');
    for (i = 0; i < rows.length; i++) {
      if (rows[i].querySelector('a.plink')) continue;
      var mo = rows[i].querySelector('.mono');
      if (!mo) continue;
      rows[i].appendChild(mkLink(mo.textContent.trim()));
    }
    var ones = document.querySelectorAll('.one');
    for (i = 0; i < ones.length; i++) {
      if (ones[i].querySelector('a.plink')) continue;
      var mo2 = ones[i].querySelector('.rhead .mono');
      var nav = ones[i].querySelector('.onenav');
      if (!mo2 || !nav) continue;
      nav.insertBefore(mkLink(mo2.textContent.trim()), nav.firstChild);
    }
  }
  window.__addItemLinks = addItemLinks;
  function sweep() {
    var list = document.querySelectorAll('.qtext[data-full]');
    for (var i = 0; i < list.length; i++) renderQ(list[i]);
    try { addItemLinks(); } catch (e) {}
  }
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || window.setTimeout)(function () { pending = false; try { sweep(); } catch (e) {} }, 16);
  }
  window.__renderQ = renderQ;
  window.__sweepMd = sweep;
  window.tog = function (b) {
    var q = b.parentElement.querySelector('.qtext');
    if (!q) return;
    var full = q.dataset.full || '';
    if (q.dataset.open === '1') {
      q.innerHTML = mdRender(full.slice(0, 200).replace(/\s+$/, '') + '…');
      q.dataset.open = '0'; b.textContent = 'اعرض النص كامل';
    } else {
      q.innerHTML = mdRender(full);
      q.dataset.open = '1'; b.textContent = 'اقفل النص';
    }
    q.dataset.md = '1'; q.classList.add('qmd');
  };
  var st = document.createElement('style');
  st.textContent = '.qtext.qmd{white-space:normal}' +
    '.qtext.qmd p{margin:.3em 0}' +
    '.qtext.qmd ul,.qtext.qmd ol{margin:.3em 1.3em;padding:0}' +
    '.qtext.qmd li{margin:.15em 0}' +
    '.qtext.qmd code{background:#0a1a2b;border:1px solid #1c2c44;border-radius:4px;padding:0 4px;font-size:.92em;direction:ltr;display:inline-block}' +
    '.qtext.qmd .mdpre{background:#0a1a2b;border:1px solid #1c2c44;border-radius:8px;padding:8px;overflow:auto;white-space:pre-wrap;direction:ltr;text-align:left}' +
    '.qtext.qmd strong{color:#fff}' +
    '.qtext.qmd .mdh{font-weight:700;color:#fff;margin:.4em 0}' +
    '.plink{display:inline-block;margin:4px 8px;padding:2px 10px;border:1px solid #2f6fd0;border-radius:99px;font-size:12.5px;color:#8fb6ff;text-decoration:none;white-space:nowrap}' +
    '.plink:hover{background:#132c4f}';
  document.head.appendChild(st);
  function start() {
    sweep();
    try {
      var mo = new MutationObserver(function () { schedule(); });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
