
(function(){
const D = window.QUIZ, box = document.getElementById('quiz'), KEY = 'bgd-' + D.id;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num = v => { const x = parseFloat(String(v).trim().replace(',', '.')); return isNaN(x) ? null : x; };
const fmt = v => String(+(+v).toFixed(6)).replace('.', ',');
let state = null;
try { state = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
function fresh() {
  const qs = shuffle(D.pool.map((_, i) => i)).slice(0, D.count).map(i => ({i, ord: shuffle([...Array((D.pool[i].o || D.pool[i].p || []).length).keys()])}));
  const s = {qs, done: false};
  if (D.data) s.v = Math.floor(Math.random() * D.data.length);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
function qhtml(q, k, ord) {
  let h = `<div class="q" data-k="${k}"><div class="qn">Питання ${k + 1}</div><div class="qt">${esc(q.t)}</div>`;
  if (q.y === 'mc') h += ord.map(j => `<label class="opt"><input type="radio" name="q${k}" value="${j}"> ${esc(q.o[j])}</label>`).join('');
  else if (q.y === 'tf') h += ['Правильно', 'Неправильно'].map((o, j) => `<label class="opt"><input type="radio" name="q${k}" value="${j}"> ${o}</label>`).join('');
  else if (q.y === 'num') h += `<input class="numin" name="q${k}" inputmode="decimal" placeholder="число, роздільник – крапка або кома">`;
  else if (q.y === 'match') { const rights = shuffle(q.p.map(x => x[1])); h += '<table class="mt">' + q.p.map((x, j) => `<tr><td>${esc(x[0])}</td><td><select name="q${k}_${j}"><option value="">Оберіть…</option>${rights.map(r => `<option>${esc(r)}</option>`).join('')}</select></td></tr>`).join('') + '</table>'; }
  if (D.mode === 'immediate') h += `<button class="btn chk" type="button">Перевірити</button>`;
  return h + `<div class="fb"></div></div>`;
}
function grade(q, k) {
  const el = box.querySelector(`.q[data-k="${k}"]`); let ok = false, right = '';
  if (q.y === 'mc') { const v = el.querySelector('input:checked'); ok = !!v && +v.value === 0; right = q.o[0]; }
  else if (q.y === 'tf') { const v = el.querySelector('input:checked'); ok = !!v && (+v.value === 0) === q.a; right = q.a ? 'Правильно' : 'Неправильно'; }
  else if (q.y === 'num') { const v = num(el.querySelector('input').value); ok = v !== null && Math.abs(v - q.a) <= q.tol + 1e-9; right = fmt(q.a); }
  else if (q.y === 'match') { ok = q.p.every((x, j) => el.querySelector(`select[name="q${k}_${j}"]`).value === x[1]); right = q.p.map(x => x[0] + ' → ' + x[1]).join('; '); }
  const fb = el.querySelector('.fb'); fb.className = 'fb ' + (ok ? 'ok' : 'bad');
  fb.innerHTML = ok ? 'Правильно.' : 'Неправильно. Правильна відповідь: ' + esc(right);
  return ok;
}
function gradeData() {
  const el = box.querySelector('.q.data'); let pts = 0; const a = D.data[state.v].a;
  el.querySelectorAll('input.cz').forEach((inp, j) => { const v = num(inp.value), ok = v !== null && Math.abs(v - a[j][0]) <= a[j][1] + 1e-9; if (ok) pts++;
    inp.classList.add(ok ? 'okin' : 'badin'); inp.insertAdjacentHTML('afterend', ok ? ' <span class="okt">✓</span>' : ` <span class="badt">✗ правильно: ${fmt(a[j][0])}</span>`); });
  const f = pts / a.length * D.dataWeight;
  el.querySelector('.fb').className = 'fb ' + (pts === a.length ? 'ok' : 'bad');
  el.querySelector('.fb').innerHTML = `Завдання з даними: ${pts} з ${a.length} правильних відповідей (${fmt(f)} з ${D.dataWeight} балів).`;
  return f;
}
function render() {
  if (!state || !state.qs || state.qs.length !== D.count || (D.data && state.v === undefined)) state = fresh();
  let h = state.qs.map((x, k) => qhtml(D.pool[x.i], k, x.ord)).join('');
  if (D.data) h += `<div class="q data"><div class="qn">Питання ${D.count + 1} · Завдання з даними (варіант ${state.v + 1})</div><div class="qt">${D.data[state.v].h.replace(/\{IN\}/g, '<input class="numin cz" inputmode="decimal">')}</div><div class="fb"></div></div>`;
  h += D.mode === 'immediate' ? `<div class="qend"><span id="score"></span> <button class="btn" type="button" id="again">Нова спроба (інші питання)</button></div>`
                              : `<div class="qend"><button class="btn solid" type="button" id="finish">Завершити спробу і перевірити</button> <button class="btn" type="button" id="again">Нова спроба</button><div id="score"></div></div>`;
  box.innerHTML = h;
  const checked = new Set();
  box.querySelectorAll('.chk').forEach(b => b.onclick = () => { const k = +b.closest('.q').dataset.k; const ok = grade(D.pool[state.qs[k].i], k); if (ok) checked.add(k); else checked.delete(k);
    document.getElementById('score').textContent = `Правильно: ${checked.size} з ${D.count}`; });
  const fin = document.getElementById('finish');
  if (fin) fin.onclick = () => { if (!confirm('Завершити спробу? Після перевірки відповіді змінити не можна.')) return;
    let s = 0; state.qs.forEach((x, k) => { if (grade(D.pool[x.i], k)) s += 1; });
    if (D.data) s += gradeData();
    box.querySelectorAll('input,select').forEach(e => e.disabled = true); fin.disabled = true;
    document.getElementById('score').innerHTML = `<strong>Результат: ${fmt(s)} з ${D.count + (D.data ? D.dataWeight : 0)} балів.</strong> Для нової спроби натисніть «Нова спроба» – варіант даних може змінитися.`; };
  document.getElementById('again').onclick = () => { if (D.data && !confirm('Почати нову спробу? Питання і варіант даних можуть змінитися.')) return; state = fresh(); render(); window.scrollTo(0, box.offsetTop - 80); };
}
render();
})();
