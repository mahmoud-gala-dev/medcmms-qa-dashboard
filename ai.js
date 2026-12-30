/* AI layer (Groq) — browser only. The key lives in this browser's localStorage and is sent to Groq only. */
(function () {
  var KKEY = 'medcmms_groq_key', MKEY = 'medcmms_groq_model', GKEY = 'medcmms_ai_generated';
  var API = 'https://api.groq.com/openai/v1';
  var BASE = 'https://demo.testdevelopment.top:6712';
  var DEMO = 'المنشأة: demo-hospital · كلمة السر للحسابات التجريبية: Demo-User-2026#9 · قائمة المستخدمين في صفحة demo-accounts · التحقق بخطوتين بيتولد من POST /auth/demo-mfa-code';

  function getKey() { return (localStorage.getItem(KKEY) || '').trim(); }
  function getModel() { return localStorage.getItem(MKEY) || 'llama-3.3-70b-versatile'; }
  function itemId() {
    var h = document.querySelector('.notehost[data-id]');
    if (h) return h.dataset.id;
    var m = document.querySelector('h1 .mono');
    return m ? m.textContent.trim() : (document.title.split('—')[0] || '').trim();
  }
  function pageContext() {
    var parts = [];
    var q = document.querySelector('.qtext[data-full]');
    if (q) parts.push('نص البند من الملف:\n' + (q.dataset.full || q.textContent || ''));
    var h1 = document.querySelector('h1');
    if (h1) parts.push('العنوان: ' + h1.textContent.replace(/\s+/g, ' ').trim());
    var sec = document.querySelector('section');
    var txt = sec ? sec.innerText : '';
    txt = txt.replace(/\n{3,}/g, '\n\n').slice(0, 6000);
    parts.push('محتوى الصفحة:\n' + txt);
    return parts.join('\n\n');
  }

  function ui() {
    var box = document.createElement('section');
    box.className = 'grp';
    box.id = 'ai-gen';
    box.innerHTML =
      '<h3>مولّد بالـAI — Groq</h3>' +
      '<p class="q">المفتاح بيتخزن في المتصفح ده بس (localStorage) وبيتبعت لـGroq لوحده. مفيش سيرفر بيعدّي عليه.</p>' +
      '<div class="aigrid"><label>مفتاح Groq<input id="groq-key" type="password" placeholder="gsk_..." autocomplete="off"></label>' +
      '<label>الموديل<select id="groq-model"><option value="">— اختبر المفتاح الأول —</option></select></label></div>' +
      '<div class="aitools"><button class="fbtn" data-ai="save">احفظ المفتاح</button>' +
      '<button class="fbtn" data-ai="test">اختبر المفتاح</button>' +
      '<a class="fbtn" href="https://console.groq.com/keys" target="_blank" rel="noopener">اعمل مفتاح من console.groq.com/keys</a>' +
      '<span class="chip" id="groq-state">مفيش مفتاح</span></div>' +
      '<div class="aitools"><button class="fbtn" data-ai="pw">ولّد بروميت اختبار Playwright</button>' +
      '<button class="fbtn" data-ai="logic">راجع المنطق</button>' +
      '<span class="tag" id="ai-model-used"></span>' +
      '<a class="fbtn" href="ai-prompts.html">البروميتات المحفوظة</a></div>' +
      '<div class="note" id="ai-msg" hidden></div>' +
      '<pre id="ai-out" class="ptext" style="display:none;white-space:pre-wrap;font-size:13.5px;line-height:1.9;margin:8px 0 0"></pre>' +
      '<div class="aitools" id="ai-actions" style="display:none"><button class="fbtn" data-ai="copy">انسخ الناتج</button>' +
      '<button class="fbtn" data-ai="keep">احفظ في صفحة البروميتات</button></div>';
    var host = document.querySelector('section') || document.body;
    host.appendChild(box);
    var inp = box.querySelector('#groq-key');
    if (getKey()) { inp.value = getKey(); setState('المفتاح محفوظ في المتصفح', 'part'); }
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ai]'); if (!b) return;
      var a = b.getAttribute('data-ai');
      if (a === 'save') saveKey();
      if (a === 'test') testKey();
      if (a === 'pw') gen('playwright');
      if (a === 'logic') gen('logic');
      if (a === 'copy') copyOut(b);
      if (a === 'keep') keep();
    });
  }
  function setState(t, cls) {
    var el = document.getElementById('groq-state');
    if (el) { el.textContent = t; el.className = 'chip ' + (cls || ''); }
  }
  function msg(t, bad) {
    var el = document.getElementById('ai-msg');
    if (!el) return;
    el.hidden = !t; el.textContent = t || '';
    el.style.borderColor = bad ? '#ff5f56' : '#2f6fd0';
  }
  function saveKey() {
    var v = (document.getElementById('groq-key').value || '').trim();
    if (!v) { localStorage.removeItem(KKEY); setState('مفيش مفتاح', 'miss'); msg('مفيش مفتاح محفوظ.', true); return; }
    localStorage.setItem(KKEY, v); setState('المفتاح محفوظ في المتصفح', 'part'); msg('اتحفظ في المتصفح بس. دوس «اختبر المفتاح» عشان نتأكد إنه شغال.', false);
  }
  function call(path, opts) {
    var key = getKey();
    if (!key) return Promise.reject({ kind: 'nokey' });
    return fetch(API + path, Object.assign({
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }
    }, opts || {})).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw { kind: 'http', status: r.status, body: (j && j.error && j.error.message) || t.slice(0, 300) };
        return j;
      });
    }).catch(function (e) {
      if (e && e.kind) throw e;
      throw { kind: 'network', body: String(e && e.message || e) };
    });
  }
  function explain(e) {
    if (e.kind === 'nokey') return 'مفيش مفتاح Groq محفوظ. الصق المفتاح في الخانة فوق واضغط «احفظ المفتاح».';
    if (e.kind === 'http') {
      if (e.status === 401) return 'Groq رفض المفتاح (401). اتأكد إن المفتاح صح ومفيهوش مسافات، أو اعمل واحد جديد من console.groq.com/keys.';
      if (e.status === 403) return 'Groq رفض الطلب (403): ' + e.body;
      if (e.status === 429) return 'وصلت لحد الاستخدام (429). استنى شوية وجرب تاني.';
      return 'Groq رجّع خطأ ' + e.status + ': ' + e.body;
    }
    if (e.kind === 'network') return 'المتصفح مقدرش يوصل لـGroq من الصفحة دي (غالبًا CORS أو الشبكة): ' + e.body + '. لو ده اتكرر، يبقى لازم الطلب يعدّي من سيرفر صغير بدل المتصفح.';
    return 'حصل خطأ غير متوقع: ' + (e.body || e);
  }
  function testKey() {
    setState('بختبر…', 'na'); msg('بختبر المفتاح…', false);
    call('/models', { method: 'GET' }).then(function (j) {
      var ids = (j && j.data || []).map(function (m) { return m.id; });
      var sel = document.getElementById('groq-model');
      sel.innerHTML = ids.map(function (id) { return '<option>' + id + '</option>'; }).join('');
      if (ids.indexOf(getModel()) >= 0) sel.value = getModel(); else if (ids.length) sel.value = ids[0];
      sel.onchange = function () { localStorage.setItem(MKEY, sel.value); };
      setState('المفتاح شغال · ' + ids.length + ' موديل متاح', 'done');
      msg('المفتاح اتقبل من Groq. الموديلات اتحدثت — اختار الموديل اللي عايزه.', false);
    }).catch(function (e) {
      setState(e.kind === 'nokey' ? 'مفيش مفتاح' : 'المفتاح مرفوض', 'miss'); msg(explain(e), true);
    });
  }
  function sysPrompt(kind) {
    if (kind === 'playwright') {
      return 'أنت خبير QA وأتمتة اختبار. اكتب بروميت جاهز للنسخ لوكيل كود، بيطلب منه يكتب اختبار Playwright كامل للبند أو الحالة اللي هتوصلك. اكتب بالعربي مع الكود بالإنجليزي. لازم البروميت يشمل: السيناريو في سطرين، خطوات مرقّمة، المحددات اللي يستهدفها (نص الزر/الليبل/data-testid المحتمل)، الـassertions المتوقعة، بيانات الديمو والـbase URL، ومعايير النجاح والفشل. متكتبش كود الاختبار نفسه — اكتب البروميت اللي هيطلبه. مطلوب منك ترجع نص البروميت بس بدون أي مقدمات.';
    }
    return 'أنت مراجع متطلبات QA. هتوصلك نص بند من ملف المواصفات حرفيًا. قيّم منطق البند نفسه: هل هو منطقي ومتسق كما هو مكتوب؟ هل فيه فجوة أو تعارض أو حالة ناقصة؟ اشرح ليه في نقاط قصيرة، واقترح الصياغة الأصح لو محتاجة. اكتب بالعربي. متخترعش متطلبات مش موجودة.';
  }
  function gen(kind) {
    var key = getKey();
    if (!key) { setState('مفيش مفتاح', 'miss'); msg('مفيش مفتاح Groq محفوظ. الصق المفتاح واضغط «احفظ المفتاح» الأول.', true); return; }
    var model = (document.getElementById('groq-model') || {}).value || getModel();
    localStorage.setItem(MKEY, model);
    document.getElementById('ai-model-used').textContent = 'الموديل: ' + model;
    var id = itemId();
    var ctx = pageContext();
    var user = (kind === 'playwright'
      ? 'البند/الحالة: ' + id + '\n\n' + ctx + '\n\nاكتب بروميت اختبار Playwright جاهز للنسخ.\nبيانات الديمو: ' + BASE + ' · ' + DEMO
      : 'البند: ' + id + '\n\n' + ctx + '\n\nراجع منطق البند زي ما هو مكتوب.');
    var out = document.getElementById('ai-out');
    out.style.display = 'block'; out.textContent = 'بفكر…';
    msg('بستنى رد Groq…', false);
    call('/chat/completions', {
      method: 'POST',
      body: JSON.stringify({ model: model, temperature: 0.3, max_tokens: 2000, messages: [{ role: 'system', content: sysPrompt(kind) }, { role: 'user', content: user }] })
    }).then(function (j) {
      var text = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      out.textContent = text || 'Groq رجّع رد فاضي.';
      document.getElementById('ai-actions').style.display = 'flex';
      window.__aiLast = { id: id, kind: kind, model: model, text: text, ts: new Date().toISOString() };
      msg('تم · الموديل: ' + ((j && j.model) || model), false);
      setState('آخر رد: ' + ((j && j.model) || model), 'done');
    }).catch(function (e) {
      out.textContent = '';
      document.getElementById('ai-actions').style.display = 'none';
      msg(explain(e), true);
      setState('الطلب فشل', 'miss');
    });
  }
  function copyOut(b) {
    var t = (document.getElementById('ai-out').textContent || '').trim();
    if (window.__copyText) window.__copyText(b, t); else { navigator.clipboard.writeText(t); b.textContent = 'اتنسخ ✓'; }
  }
  function keep() {
    var last = window.__aiLast;
    if (!last) { msg('مفيش ناتج تحفظه.', true); return; }
    var all = [];
    try { all = JSON.parse(localStorage.getItem(GKEY) || '[]'); } catch (e) {}
    all.unshift(Object.assign({}, last));
    localStorage.setItem(GKEY, JSON.stringify(all.slice(0, 300)));
    msg('اتحفظ في صفحة البروميتات (' + all.length + ' محفوظ).', false);
  }
  if (/\/req-[^\/]+\.html$/.test(location.pathname) || /\/case-TC-\d+\.html$/.test(location.pathname)) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
  }
  window.__AI = { gen: gen, testKey: testKey, getKey: getKey };
})();
