/* QA notes -> Supabase sync. The page can only INSERT (RLS: insert-only for anon);
   reads happen from the project dashboard with privileged access, never from here. */
(function () {
  var URL_BASE = 'https://fvvzrmsszhndcmvdknwd.supabase.co';
  var KEY = 'sb_publishable_mUpVFIF-Zew1VJaFTBpt2w_Pkj2FUev';
  var TABLE = URL_BASE + '/rest/v1/qa_notes';
  var QKEY = 'medcmms_notes_queue';

  function kindOf(id) {
    return (/^TC-/.test(id) || /\/case-TC-\d+\.html$/.test(location.pathname)) ? 'case' : 'requirement';
  }
  function queue() { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { return []; } }
  function setQueue(q) { localStorage.setItem(QKEY, JSON.stringify(q.slice(-200))); }
  function state(t, cls) {
    var el = document.getElementById('sync-state');
    if (!el) return;
    el.textContent = t;
    el.className = 'chip ' + (cls || '');
  }
  function rowFor(id, event, n) {
    return {
      item_id: id, item_kind: kindOf(id), event: event, author: 'user',
      agent_name: (n && n.agent) || null, note: (n && n.note) || null,
      reply: (n && n.reply) || null, state: (n && n.state) || null,
      client_ts: new Date().toISOString()
    };
  }
  function post(row) {
    return fetch(TABLE, {
      method: 'POST',
      headers: {
        'apikey': KEY, 'Authorization': 'Bearer ' + KEY,
        'Content-Type': 'application/json', 'Prefer': 'return=minimal'
      },
      body: JSON.stringify(row)
    }).then(function (r) {
      if (r.ok) return true;
      return r.text().then(function (t) { throw new Error(r.status + ' ' + t.slice(0, 160)); });
    });
  }
  function push(row) {
    var q = queue(); q.push(row); setQueue(q);
    return flush();
  }
  function flush() {
    var q = queue();
    if (!q.length) { state('تمت المزامنة', 'done'); return Promise.resolve(); }
    state('بزامن…', 'na');
    var row = q[0];
    return post(row).then(function () {
      var cur = queue(); cur.shift(); setQueue(cur);
      if (cur.length) return flush();
      state('تمت المزامنة', 'done');
      var m = document.getElementById('sync-msg'); if (m) m.hidden = true;
      return true;
    }).catch(function (e) {
      state('مش متزامن — بيعيد المحاولة', 'miss');
      var m = document.getElementById('sync-msg');
      if (m) { m.hidden = false; m.textContent = 'مش متزامن: ' + (e && e.message ? e.message : e) + ' — الملاحظة محفوظة في المتصفح وهتترفع لوحدها لما الاتصال يرجع.'; }
      throw e;
    });
  }
  function mountIndicator() {
    var bar = document.querySelector('.aitools') || document.querySelector('.aiblock .ailab');
    if (!bar || document.getElementById('sync-state')) return;
    var chip = document.createElement('span');
    chip.id = 'sync-state'; chip.className = 'chip'; chip.textContent = queue().length ? 'مش متزامن — بيعيد المحاولة' : 'تمت المزامنة';
    chip.title = 'مزامنة الملاحظات مع قاعدة البيانات (كتابة بس من الصفحة)';
    bar.appendChild(chip);
    var msg = document.createElement('div');
    msg.id = 'sync-msg'; msg.className = 'note'; msg.hidden = true; msg.style.marginTop = '6px';
    bar.parentNode.insertBefore(msg, bar.nextSibling);
  }
  function hook() {
    if (window.__syncHooked) return;
    if (typeof window.setNote !== 'function') return;
    window.__syncHooked = true;
    var origSet = window.setNote, origDel = window.delNote;
    window.setNote = function (id, f, v) {
      var r = origSet.apply(this, arguments);
      var n = null;
      try { n = window.getNote ? window.getNote(id) : null; } catch (e) {}
      push(rowFor(id, 'save', n)).catch(function () {});
      return r;
    };
    if (typeof origDel === 'function') {
      window.delNote = function (id) {
        push(rowFor(id, 'delete', null)).catch(function () {});
        return origDel.apply(this, arguments);
      };
    }
  }
  function start() {
    mountIndicator();
    hook();
    flush().catch(function () {});
    setInterval(function () { if (queue().length) flush().catch(function () {}); }, 20000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setTimeout(function () { mountIndicator(); hook(); }, 1500);
})();
