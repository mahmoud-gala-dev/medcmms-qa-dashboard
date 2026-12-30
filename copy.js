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
  var PUBLISHED = new Set(["FR-AM-01", "FR-AM-02", "FR-AM-03", "FR-AM-04", "FR-AM-05", "FR-AM-06", "FR-AM-07", "FR-AM-08", "FR-AM-09", "FR-AM-10", "FR-AM-11", "FR-AM-12", "FR-AM-13", "FR-AM-14", "FR-AM-15", "FR-AM-16", "FR-AM-17", "FR-AM-18", "FR-AM-19", "FR-AM-20", "FR-AM-21", "FR-AM-22", "FR-AM-23", "FR-AM-24", "FR-AM-25", "FR-AM-26", "FR-AM-27", "FR-AM-28", "FR-AM-29", "FR-AM-30", "FR-AM-31", "FR-AM-32", "FR-AM-33", "FR-AM-34", "FR-AM-35", "FR-AM-36", "FR-AM-37", "FR-AUD-001", "FR-AUD-002", "FR-AUD-003", "FR-AUD-004", "FR-AUD-005", "FR-CAT-01", "FR-CAT-02", "FR-CAT-03", "FR-CAT-04", "FR-CAT-05", "FR-CAT-06", "FR-DSH-001", "FR-DSH-002", "FR-DSH-003", "FR-DSH-004", "FR-DSH-005", "FR-DSH-006", "FR-DSH-007", "FR-DSH-008", "FR-DSH-009", "FR-DSH-010", "FR-DSH-011", "FR-INV-001", "FR-INV-002", "FR-INV-003", "FR-INV-004", "FR-INV-005", "FR-INV-006", "FR-INV-007", "FR-INV-008", "FR-INV-009", "FR-INV-010", "FR-INV-011", "FR-INV-012", "FR-INV-013", "FR-INV-014", "FR-INV-015", "FR-INV-016", "FR-INV-017", "FR-INV-018", "FR-INV-019", "FR-INV-020", "FR-INV-021", "FR-INV-022", "FR-INV-023", "FR-INV-024", "FR-INV-025", "FR-INV-026", "FR-INV-027", "FR-INV-028", "FR-INV-029", "FR-INV-030", "FR-INV-031", "FR-INV-032", "FR-INV-033", "FR-INV-034", "FR-INV-035", "FR-INV-036", "FR-INV-037", "FR-INV-038", "FR-INV-039", "FR-INV-040", "FR-INV-041", "FR-INV-042", "FR-INV-043", "FR-INV-044", "FR-INV-045", "FR-INV-046", "FR-INV-047", "FR-INV-048", "FR-INV-049", "FR-INV-050", "FR-INV-051", "FR-INV-052", "FR-INV-053", "FR-INV-054", "FR-INV-055", "FR-INV-056", "FR-INV-057", "FR-INV-058", "FR-INV-059", "FR-INV-060", "FR-INV-061", "FR-INV-062", "FR-INV-063", "FR-INV-064", "FR-INV-065", "FR-INV-066", "FR-INV-067", "FR-INV-068", "FR-LOC-001", "FR-LOC-002", "FR-LOC-003", "FR-LOC-004", "FR-LOC-005", "FR-LOC-006", "FR-LOC-007", "FR-LOC-008", "FR-LOC-009", "FR-LOC-010", "FR-LOC-011", "FR-LOC-012", "FR-LOC-013", "FR-LOC-014", "FR-LOC-015", "FR-LOC-016", "FR-LOC-017", "FR-NTF-001", "FR-NTF-002", "FR-NTF-003", "FR-NTF-004", "FR-NTF-005", "FR-PLT-001", "FR-PLT-002", "FR-PLT-003", "FR-PLT-004", "FR-PLT-005", "FR-PLT-006", "FR-PLT-007", "FR-PLT-008", "FR-PLT-009", "FR-PLT-010", "FR-PLT-011", "FR-PLT-012", "FR-PLT-013", "FR-PLT-014", "FR-PLT-015", "FR-PM-001", "FR-PM-002", "FR-PM-003", "FR-PM-004", "FR-PM-005", "FR-PM-006", "FR-PM-007", "FR-PM-008", "FR-PM-009", "FR-PM-010", "FR-PM-011", "FR-PM-012", "FR-PM-013", "FR-PM-014", "FR-PM-015", "FR-PM-016", "FR-PM-017", "FR-PM-018", "FR-PM-019", "FR-PM-020", "FR-PM-021", "FR-PM-022", "FR-PM-023", "FR-PM-024", "FR-PM-025", "FR-PM-026", "FR-PRC-001", "FR-PRC-002", "FR-PRC-003", "FR-PRC-004", "FR-PRC-005", "FR-PRC-006", "FR-PRC-007", "FR-PRC-008", "FR-PRC-009", "FR-PRC-010", "FR-PRC-011", "FR-PRC-012", "FR-SUP-001", "FR-SUP-002", "FR-SUP-003", "FR-SUP-004", "FR-SUP-005", "FR-SUP-006", "FR-SUP-007", "FR-SUP-008", "FR-SUP-009", "FR-SUP-010", "FR-SUP-011", "FR-SUP-012", "FR-TEM-001", "FR-TEM-002", "FR-TEM-003", "FR-TEM-004", "FR-TEM-005", "FR-TEM-006", "FR-TEM-007", "FR-TEM-008", "FR-TEM-009", "FR-TEM-010", "FR-TEM-011", "FR-TEM-012", "FR-TEM-013", "FR-TEM-014", "FR-TEM-015", "FR-TEM-016", "FR-UAM-001", "FR-UAM-002", "FR-UAM-003", "FR-UAM-004", "FR-UAM-005", "FR-UAM-006", "FR-UAM-007", "FR-UAM-008", "FR-UAM-009", "FR-UPR-001", "FR-UPR-002", "FR-UPR-003", "FR-UPR-004", "FR-WM-01", "FR-WM-02", "FR-WM-03", "FR-WM-04", "FR-WM-05", "FR-WM-06", "FR-WM-07", "FR-WM-08", "FR-WM-09", "FR-WM-10", "FR-WM-11", "FR-WM-12", "FR-WM-13", "FR-WM-14", "FR-WM-15", "FR-WM-16", "FR-WM-17", "FR-WM-18", "FR-WM-19", "FR-WM-20", "FR-WM-21", "FR-WM-22", "FR-WM-23", "FR-WM-24", "FR-WM-25", "FR-WM-26", "FR-WM-27", "FR-WM-28", "FR-WM-29", "FR-WM-30", "FR-WM-31", "FR-WM-32", "FR-WM-33", "FR-WM-34", "FR-WM-35", "FR-WM-36", "FR-WM-37", "FR-WM-38", "FR-WM-39", "FR-WM-40", "FR-WM-41", "FR-WM-42", "FR-WM-43", "FR-WM-44", "FR-WM-45", "FR-WM-46", "FR-WM-47", "FR-WM-48", "FR-WM-49", "FR-WM-50", "NFR-001", "NFR-002", "NFR-003", "NFR-004", "NFR-005", "NFR-006", "NFR-007", "NFR-008", "NFR-009", "NFR-010", "NFR-011", "NFR-012", "NFR-013", "RULE-01", "RULE-02", "RULE-03", "RULE-04", "RULE-05", "RULE-06", "RULE-07", "RULE-08", "RULE-09", "RULE-10", "RULE-11", "RULE-12", "RULE-13", "RULE-14", "RULE-15", "RULE-16", "RULE-17", "RULE-18", "RULE-19", "RULE-20", "RULE-21", "RULE-22", "RULE-23", "RULE-24", "RULE-25", "RULE-26", "RULE-27", "RULE-28", "RULE-29", "RULE-30", "RULE-31", "RULE-32", "RULE-33", "RULE-34", "US-AM-01", "US-AM-02", "US-AM-03", "US-AM-04", "US-AM-05", "US-AM-06", "US-AM-07", "US-AM-08", "US-AM-09", "US-AM-10", "US-AM-11", "US-AM-12", "US-AM-13", "US-AM-14", "US-AM-15", "US-AM-16", "US-AM-17", "US-AM-18", "US-AM-19", "US-AUD-01", "US-AUD-02", "US-CAT-01", "US-CAT-02", "US-CAT-03", "US-DSH-01", "US-DSH-02", "US-DSH-03", "US-DSH-04", "US-DSH-05", "US-INV-01", "US-INV-02", "US-INV-03", "US-INV-04", "US-INV-05", "US-INV-06", "US-INV-07", "US-INV-08", "US-INV-09", "US-INV-10", "US-INV-11", "US-INV-12", "US-INV-13", "US-INV-14", "US-INV-15", "US-INV-16", "US-INV-17", "US-INV-18", "US-INV-19", "US-LOC-01", "US-LOC-02", "US-LOC-03", "US-LOC-04", "US-LOC-05", "US-NTF-01", "US-NTF-02", "US-NTF-03", "US-PLT-01", "US-PLT-02", "US-PLT-03", "US-PLT-04", "US-PLT-05", "US-PM-01", "US-PM-02", "US-PM-03", "US-PM-04", "US-PM-05", "US-PM-06", "US-PM-07", "US-PRC-01", "US-PRC-02", "US-PRC-03", "US-PRC-04", "US-SUP-01", "US-SUP-02", "US-SUP-03", "US-SUP-04", "US-SUP-05", "US-TEM-01", "US-TEM-02", "US-TEM-03", "US-TEM-04", "US-UAM-01", "US-UAM-02", "US-UAM-03", "US-UAM-04", "US-UPR-01", "US-UPR-02", "US-UPR-03", "US-WM-01", "US-WM-02", "US-WM-03", "US-WM-04", "US-WM-05", "US-WM-06", "US-WM-07", "US-WM-08", "US-WM-09", "US-WM-10", "US-WM-11", "US-WM-12", "US-WM-13", "US-WM-14", "US-WM-15", "US-WM-16", "US-WM-17", "US-WM-18", "US-WM-19", "US-WM-20", "US-WM-21", "US-WM-22", "US-WM-23", "US-WM-24"]);
  function mkLink(id) {
    if (!PUBLISHED.has(id)) return null;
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
      var L1 = mkLink(id); if (!L1) continue;
      if (hd) hd.appendChild(L1); else cards[i].appendChild(L1);
    }
    var rows = document.querySelectorAll('.drow');
    for (i = 0; i < rows.length; i++) {
      if (rows[i].querySelector('a.plink')) continue;
      var mo = rows[i].querySelector('.mono');
      if (!mo) continue;
      var L2 = mkLink(mo.textContent.trim()); if (L2) rows[i].appendChild(L2);
    }
    var ones = document.querySelectorAll('.one');
    for (i = 0; i < ones.length; i++) {
      if (ones[i].querySelector('a.plink')) continue;
      var mo2 = ones[i].querySelector('.rhead .mono');
      var nav = ones[i].querySelector('.onenav');
      if (!mo2 || !nav) continue;
      var L3 = mkLink(mo2.textContent.trim()); if (L3) nav.insertBefore(L3, nav.firstChild);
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

/* ---- Fonts: Alexandria (headings) + Tajawal (body) ---- */
(function () {
  if (document.getElementById('gf-fonts')) return;
  var l = document.createElement('link');
  l.id = 'gf-fonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700;800&family=Tajawal:wght@300;400;500;700&display=swap';
  document.head.appendChild(l);
  var st = document.createElement('style');
  st.id = 'gf-style';
  st.textContent =
    'body,.wrap,.sub,.q,.note,.lbl,.kpi .l,button,.fbtn,input,select,textarea{font-family:"Tajawal","Cairo",system-ui,sans-serif !important}' +
    'h1,h2,h3,h4,h5,.hero h1,.kpi .n,.chip,.qlab span,.tabs a,.rhead,.casehead .t{font-family:"Alexandria","Tajawal",system-ui,sans-serif !important}' +
    'h1,h2,h3{line-height:1.55;letter-spacing:0}' +
    'h1{font-weight:800}h2,h3{font-weight:700}' +
    '.mono,code,pre,.qtext[style*="monospace"]{font-family:ui-monospace,SFMono-Regular,Menlo,monospace !important}' +
    'body{font-size:15.5px;line-height:1.85}';
  document.head.appendChild(st);
})();

/* ---- Plain-Arabic verdict reasons + "no fix prompt" explanation ---- */
(function () {
  var REASON = {
    'منفّذ': 'الوظيفة موجودة في الكود وشغالة، وشوفناها بنفسنا على الموقع.',
    'مشتق: منفّذ': 'الوظيفة موجودة في الكود وشغالة، وشوفناها بنفسنا على الموقع.',
    'جزئي': 'فيه جزء متعمل، بس لسه ناقص حاجة تمنعه يبقى مكتمل — الفجوة مكتوبة تحت.',
    'مشتق: جزئي': 'فيه جزء متعمل، بس لسه ناقص حاجة تمنعه يبقى مكتمل — الفجوة مكتوبة تحت.',
    'مفقود': 'مفيش أي أثر للبند ده في الكود ولا على الموقع.',
    'مشتق: مفقود': 'مفيش أي أثر للبند ده في الكود ولا على الموقع.',
    'مرجّح': 'مفيش دليل واضح إنه متعمل، بس فيه كود قريب منه ممكن يغطيه — محتاج تأكيد من الفريق.',
    'غير مُقيَّم': 'ده قاعدة عمل من الملف، مش شاشة ولا وظيفة. محتاج مراجعة بشرية أو اختبار سلوكي، ومش عيب مؤكد في الكود.',
    'مرحلة 2': 'البند ده من المرحلة الثانية، مش مطلوب في النسخة الحالية.',
    'ملغى': 'البند ده ملغى في نسخة الملف الحالية.'
  };
  var NOPROMPT = {
    'منفّذ': 'البند ده متعمل في الكود، فمفيش حاجة تتصلّح — عشان كده مفيش له بروميت. البروميتات بتتكتب للمفقود والجزئي بس.',
    'مشتق: منفّذ': 'البند ده متعمل في الكود، فمفيش حاجة تتصلّح — عشان كده مفيش له بروميت. البروميتات بتتكتب للمفقود والجزئي بس.',
    'مرجّح': 'مفيش دليل مباشر إن البند ده متعمل، فمحتاج تأكيد من الفريق الأول. لو طلع ناقص، يتكتب له بروميت وقتها.',
    'غير مُقيَّم': 'البند ده قاعدة عمل من الملف، مش شاشة ولا وظيفة: محتاج مراجعة بشرية أو اختبار سلوكي، ومش عيب مؤكد في الكود — عشان كده مفيش له بروميت إصلاح. البروميتات بتتكتب للمفقود والجزئي بس.',
    'مرحلة 2': 'البند ده من المرحلة الثانية، مش مطلوب في النسخة الحالية — فمفيش له بروميت.',
    'ملغى': 'البند ده ملغى في نسخة الملف الحالية — فمفيش له بروميت.'
  };
  function verdictOnPage() {
    var c = document.querySelector('header.hero h1 .chip') || document.querySelector('header.hero .chip');
    return c ? c.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function reviewBlockHTML(id, v) {
    var why = NOPROMPT[v] || 'البند ده مش عيب مؤكد في الكود، فمفيش له بروميت إصلاح.';
    return '<h3>بروميت المراجعة</h3>' +
      '<p class="q">' + why + ' لكن له <b>بروميت مراجعة</b>: بيمشي الوكيل على الكود وقاعدة البيانات، ويشغّل Playwright لو السلوك مش مقروء من الكود، وبيرجع بقرار (منفّذ / جزئي / مفقود) ومعه الدليل.</p>' +
      '<div class="entry" data-rpid="' + id + '"><div class="qlab"><span>بروميت مراجعة البند</span>' +
      '<button class="fbtn" data-rp="' + id + '">انسخ بروميت المراجعة</button>' +
      '<a class="fbtn" href="review-prompts.html#rp-' + id + '">افتح في صفحة المراجعة</a></div>' +
      '<pre class="ptext" style="white-space:pre-wrap;font-size:13px;line-height:1.85;margin:0"></pre></div>';
  }
  function loadReview(cb) {
    if (window.REVIEW) { cb(); return; }
    if (window.__rvQ) { window.__rvQ.push(cb); return; }
    window.__rvQ = [cb];
    var sc = document.createElement('script');
    sc.src = 'review-prompts.js';
    sc.onload = function () { var q = window.__rvQ || []; window.__rvQ = null; for (var i = 0; i < q.length; i++) q[i](); };
    sc.onerror = function () { window.__rvQ = null; };
    document.head.appendChild(sc);
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-rp]') : null;
    if (!b) return;
    ev.preventDefault();
    var id = b.getAttribute('data-rp');
    loadReview(function () {
      var txt = (window.REVIEW || {})[id] || '';
      var pre = b.closest('.entry').querySelector('pre');
      if (pre && txt) pre.textContent = txt;
      if (txt && window.__copyText) window.__copyText(b, txt);
      else if (b) b.textContent = 'تعذر تحميل البروميت — افتح صفحة المراجعة';
    });
  });
  function fixPageText() {
    var v = verdictOnPage();
    var groups = document.querySelectorAll('.grp');
    for (var i = 0; i < groups.length; i++) {
      var h = groups[i].querySelector('h3');
      if (!h) continue;
      var ht = h.textContent;
      if (ht.indexOf('القرار') === 0 || ht.indexOf('القرار:') >= 0) {
        var p = groups[i].querySelector('p.q');
        if (p && REASON[v] && p.dataset.fx !== '1') { p.textContent = REASON[v]; p.dataset.fx = '1'; }
      }
    }
    if (!/\/req-[^\/]+\.html$/.test(location.pathname)) return;
    var host = document.querySelector('.notehost[data-id]');
    var itemId = host ? host.dataset.id : '';
    var gs = document.querySelectorAll('.grp');
    for (var j = 0; j < gs.length; j++) {
      var h3 = gs[j].querySelector('h3');
      if (!h3 || h3.textContent.indexOf('بروميت') < 0) continue;
      if (gs[j].querySelector('.entry')) continue;            /* already has a fix prompt */
      if (gs[j].dataset.fx === '1') continue;
      gs[j].dataset.fx = '1';
      gs[j].innerHTML = reviewBlockHTML(itemId, v);
    }
  }
  function addExplainer() {
    var h2 = document.querySelector('section h2');
    if (!h2 || document.getElementById('fx-explain')) return;
    var isVerd = /القرارات/.test(document.title) || /القرارات/.test(h2.textContent);
    var isCases = /حالة|حالات/.test(h2.textContent);
    if (!isVerd && !isCases) return;
    var d = document.createElement('div');
    d.id = 'fx-explain'; d.className = 'note';
    d.style.cssText = 'margin:10px 0 4px;font-size:14.5px';
    d.textContent = isVerd
      ? 'بروميتات الإصلاح بتتكتب للمفقود والجزئي بس. البند المنفّذ أو القاعدة اللي محتاجة مراجعة بشرية مش عيب مؤكد في الكود، فمفيش له بروميت.'
      : 'كل حالة ليها بروميت لو نتيجتها جزئي أو فاشل. الحالة الناجحة أو المتعطّلة مش عيب في الكود، فمفيش لها بروميت إصلاح.';
    h2.parentNode.insertBefore(d, h2.nextSibling);
  }
  function run() { try { fixPageText(); addExplainer(); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  setTimeout(run, 600);
  setTimeout(run, 2000);
})();

/* ---- AI generator (Groq) on item and case pages ---- */
(function () {
  if (!/\/req-[^\/]+\.html$/.test(location.pathname) && !/\/case-TC-\d+\.html$/.test(location.pathname)) return;
  if (document.querySelector('script[src="ai.js"]')) return;
  var sc = document.createElement('script');
  sc.src = 'ai.js'; sc.async = true;
  document.head.appendChild(sc);
})();

/* ---- notes -> Supabase sync (insert-only from the page) ---- */
(function () {
  if (!document.querySelector('.aitools, .notehost, .aiblock')) return;
  if (document.querySelector('script[src="sync.js"]')) return;
  var sc = document.createElement('script');
  sc.src = 'sync.js'; sc.async = true;
  document.head.appendChild(sc);
})();

/* ---- build stamp so a stale cached page is obvious ---- */
(function () {
  var BUILD = 'v16 · 30 ديسمبر 2026';
  window.__QA_BUILD = BUILD;
  function stamp() {
    var h = document.querySelector('header.hero');
    if (!h || document.getElementById('build-stamp')) return;
    var el = document.createElement('div');
    el.id = 'build-stamp';
    el.style.cssText = 'margin-top:6px;font-size:11.5px;opacity:.65';
    el.textContent = 'نسخة الداشبورد: ' + BUILD;
    h.appendChild(el);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stamp); else stamp();
  setTimeout(stamp, 1200);
})();

/* ---- nav link + progress strip on every page, and the context-menu layer ---- */
(function () {
  function ensureNav() {
    var nav = document.querySelector('nav.tabs');
    if (!nav || nav.querySelector('a[href="catalog.html"]')) return;
    var a = document.createElement('a');
    a.href = 'catalog.html'; a.textContent = 'الفهرس';
    var first = nav.querySelector('a');
    if (first) nav.insertBefore(a, first.nextSibling); else nav.appendChild(a);
  }
  function draw(stats) {
    var hero = document.querySelector('header.hero');
    if (!hero || document.getElementById('qa-progress')) return;
    var box = document.createElement('div');
    box.id = 'qa-progress';
    box.style.cssText = 'margin-top:10px;background:#0a1a2b;border:1px solid #1c2c44;border-radius:12px;padding:10px 12px';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap">' +
        '<b style="font-size:14px">نسبة الاكتمال: ' + stats.done + ' من ' + stats.total + ' بند = ' + stats.pct + '%</b>' +
        '<a href="catalog.html" style="font-size:12.5px">الفهرس وقوايم الاكتمال ›</a>' +
      '</div>' +
      '<div style="background:#071322;border:1px solid #1c2c44;border-radius:99px;height:14px;overflow:hidden;margin:7px 0 5px">' +
        '<span style="display:block;height:100%;width:' + stats.pct + '%;background:linear-gradient(90deg,#2ecc8f,#4d8dff)"></span>' +
      '</div>' +
      '<div style="font-size:12px;opacity:.8">داخل النطاق: ' + stats.ins_done + ' من ' + stats.ins_total + ' = ' + stats.ins_pct +
        '% · المكتمل = البند اللي حكمه «منفّذ» · <a href="catalog.html">التعريف والأرقام بالموديول</a></div>';
    hero.appendChild(box);
  }
  function fromData() {
    var d = window.DATA;
    if (!d || !d.length) return null;
    var C = { 'منفّذ': 1, 'مشتق: منفّذ': 1 }, I = { 'منفّذ': 1, 'مشتق: منفّذ': 1, 'جزئي': 1, 'مشتق: جزئي': 1, 'مفقود': 1, 'مشتق: مفقود': 1, 'مرجّح': 1 };
    var done = 0, ins = 0, insDone = 0;
    d.forEach(function (r) { if (C[r.verdict]) done++; if (I[r.verdict]) { ins++; if (C[r.verdict]) insDone++; } });
    return { total: d.length, done: done, pct: Math.round(done * 1000 / d.length) / 10, ins_total: ins, ins_done: insDone, ins_pct: Math.round(insDone * 1000 / (ins || 1)) / 10 };
  }
  function boot() {
    ensureNav();
    var st = fromData();
    if (st) { draw(st); return; }
    if (window.QASTATS) { draw(window.QASTATS); return; }
    var sc = document.createElement('script');
    sc.src = 'stats.js?v=16';
    sc.onload = function () { if (window.QASTATS) draw(window.QASTATS); };
    document.head.appendChild(sc);
  }
  function loadCtx() {
    if (document.querySelector('script[src="ctxmenu.js"]')) return;
    var sc = document.createElement('script');
    sc.src = 'ctxmenu.js?v=16'; sc.async = true;
    document.head.appendChild(sc);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(); loadCtx(); });
  else { boot(); loadCtx(); }
  setTimeout(boot, 1500);
})();

/* ---- keep the navigation strip complete: case pages get the same position counter ---- */
(function () {
  function ensureStrip() {
    if (!/\/case-TC-\d+\.html$/.test(location.pathname)) return;
    var strip = document.querySelector('.onenav');
    if (!strip || strip.querySelector('.pos')) return;
    var m = location.pathname.match(/case-(TC-\d+)\.html/);
    if (!m) return;
    var n = parseInt(m[1].replace('TC-', ''), 10);
    var span = document.createElement('span');
    span.className = 'pos';
    span.textContent = m[1] + ' — ' + n + ' من 24';
    strip.insertBefore(span, strip.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureStrip);
  else ensureStrip();
  setTimeout(ensureStrip, 800);
})();
