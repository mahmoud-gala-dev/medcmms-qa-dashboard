/* ---- AI notes layer (localStorage, no server) ---- */
const NKEY='medcmms_ai_notes_v1';
const AGENTS=['Claude','Antigravity','أخرى'];
const STATES=['مفتوح','اترد عليه','متفق عليه','مش هنعمله'];
function allNotes(){try{return JSON.parse(localStorage.getItem(NKEY)||'{}')}catch(e){return {}}}
function saveAll(o){localStorage.setItem(NKEY,JSON.stringify(o));refreshCounts()}
function getNote(id){return allNotes()[id]||null}
function setNote(id,f,v){const o=allNotes();const n=o[id]||{agent:'Claude',state:'مفتوح',note:'',reply:'',updated:''};n[f]=v;n.updated=new Date().toISOString();o[id]=n;saveAll(o);paintState(id)}
function delNote(id){const o=allNotes();delete o[id];saveAll(o);renderNotes()}
function openCount(){const o=allNotes();return Object.values(o).filter(n=>(n.state||'مفتوح')==='مفتوح').length}
function totalCount(){return Object.keys(allNotes()).length}
function esc2(s){return (s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function threadText(id){const n=getNote(id);if(!n)return '';return 'ملاحظة الذكاء الاصطناعي — الوكيل: '+(n.agent||'')+' · الحالة: '+(n.state||'مفتوح')+'\nالملاحظة: '+(n.note||'')+'\nالرد: '+(n.reply||'')}
function noteHTML(id,always){
 const n=getNote(id)||{agent:'Claude',state:'مفتوح',note:'',reply:''};
 const has=!!getNote(id);
 const open=(always||has);
 const chipCls=(n.state==='مفتوح')?'part':(n.state==='اترد عليه'?'na':(n.state==='متفق عليه'?'done':'out'));
 let h='<div class="aiblock" data-id="'+id+'"><div class="ailab"><span>ملاحظات الذكاء الاصطناعي</span>'
  +'<span class="chip '+chipCls+'" id="st-'+id+'">'+esc2(n.state||'—')+'</span>'
  +'<button class="fbtn" onclick="toggleNote(this)">'+(open?'اقفل':'أضف ملاحظة')+'</button>'
  +(has?'<button class="fbtn" onclick="delNote(\''+id+'\');renderNotes()">امسح</button>':'')
  +'<button class="fbtn" onclick="copyWithThread(this,\''+id+'\')">انسخ البروميت + الملاحظات</button></div>';
 h+='<div class="aibody"'+(open?'':' hidden')+'>'
  +'<div class="aigrid"><label>الوكيل<select onchange="setNote(\''+id+'\',\'agent\',this.value)">'
  +AGENTS.map(a=>'<option'+(a===(n.agent||'Claude')?' selected':'')+'>'+a+'</option>').join('')+'</select></label>'
  +'<label>الحالة<select onchange="setNote(\''+id+'\',\'state\',this.value)">'
  +STATES.map(s=>'<option'+(s===(n.state||'مفتوح')?' selected':'')+'>'+s+'</option>').join('')+'</select></label></div>'
  +'<label class="ail">ملاحظة الوكيل على الخطأ<textarea rows="2" oninput="setNote(\''+id+'\',\'note\',this.value)" placeholder="اكتب هنا ملاحظة Claude أو Antigravity على البند ده">'+esc2(n.note||'')+'</textarea></label>'
  +'<label class="ail">ردّي<textarea rows="2" oninput="setNote(\''+id+'\',\'reply\',this.value)" placeholder="الرد على الملاحظة">'+esc2(n.reply||'')+'</textarea></label>'
  +'<div class="aimeta" id="meta-'+id+'">'+(n.updated?'آخر تحديث: '+n.updated.replace('T',' ').slice(0,16):'')+'</div></div></div>';
 return h;
}
function toggleNote(b){const body=b.closest('.aiblock').querySelector('.aibody');body.hidden=!body.hidden;b.textContent=body.hidden?'أضف ملاحظة':'اقفل'}
function paintState(id){const n=getNote(id);const el=document.getElementById('st-'+id);if(el&&n){el.textContent=n.state||'—';el.className='chip '+((n.state==='مفتوح')?'part':(n.state==='اترد عليه'?'na':(n.state==='متفق عليه'?'done':'out')))}
 const m=document.getElementById('meta-'+id);if(m&&n&&n.updated)m.textContent='آخر تحديث: '+n.updated.replace('T',' ').slice(0,16);refreshCounts()}
function mountNotes(root){const nodes=(root||document).querySelectorAll('.notehost');nodes.forEach(h=>{const id=h.dataset.id;h.innerHTML=noteHTML(id,h.dataset.always==='1')})}
function refreshCounts(){document.querySelectorAll('.ncount').forEach(e=>e.textContent=openCount()+' مفتوحة من '+totalCount())}
function notesDump(){const o=allNotes();return JSON.stringify({exported_at:new Date().toISOString(),source:'MED CMMS QA dashboard',notes:o},null,1)}
function notesTxt(){const o=allNotes();const ids=Object.keys(o).sort();if(!ids.length)return 'مفيش ملاحظات.';return ids.map(id=>'== '+id+' ==\n'+threadText(id)).join('\n\n')}
function dl(name,text,type){const b=new Blob([text],{type:type||'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
function exportJSON(){dl('medcmms-ai-notes.json',notesDump(),'application/json')}
function exportTXT(){dl('medcmms-ai-notes.txt',notesTxt(),'text/plain')}
function importJSON(text){let d;try{d=JSON.parse(text)}catch(e){alert('الملف مش JSON صالح');return 0}
 const inc=d.notes||d;if(!inc||typeof inc!=='object'){alert('مفيش ملاحظات في الملف');return 0}
 const o=allNotes();let n=0;Object.keys(inc).forEach(id=>{const v=inc[id];if(v&&typeof v==='object'){o[id]=Object.assign({agent:'Claude',state:'مفتوح',note:'',reply:''},v);n++}});saveAll(o);renderNotes();return n}
function importFile(inp){const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const n=importJSON(String(r.result));alert('اتحمّلت '+n+' ملاحظة')};r.readAsText(f)}
function copyWithThread(b,id){const base=(window.PROMPT_OF&&window.PROMPT_OF(id))||'';const t=threadText(id);const txt=base?base+(t?'\n\n'+t:''):t;navigator.clipboard.writeText(txt).then(()=>{b.textContent='اتنسخ ✓';setTimeout(()=>{b.textContent='انسخ البروميت + الملاحظات'},1600)})}
function renderNotes(){if(window.__render)window.__render();mountNotes(document)}
