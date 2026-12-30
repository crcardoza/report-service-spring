'use strict';

const form = document.querySelector('#report-form');
const rowsContainer = document.querySelector('#rows');
const titleInput = document.querySelector('#report-title');
const message = document.querySelector('#message');
const submitButton = document.querySelector('#submit-button');
const addButton = document.querySelector('#add-row');
const jobsContainer = document.querySelector('#jobs');
const { t } = window.i18n;
let messageArgs;
let recentJobs;
let refreshing = false;
let lastJobs = '';

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function showMessage(text, error = false, title = '') {
  messageArgs = [text, error, title];
  const label = t(text);
  message.textContent = title ? `${label} ${title}. ${t('Its status will appear below.')}`
    : error && i18n.es && label === text ? 'Revisa los datos del informe y vuelve a intentarlo.' : label;
  message.classList.toggle('error', error);
}

function updateRowCount() {
  const count = rowsContainer.children.length;
  document.querySelector('#row-count').textContent = `${count} ${t('of')} 500`;
  addButton.disabled = count >= 500;
}

function labelRow(row) {
  const labels = ['Date', 'Category', 'Amount (USD)', 'Description'];
  row.querySelectorAll('label').forEach((label, i) => { label.firstChild.data = t(labels[i]); });
  row.querySelector('[data-field="category"]').placeholder = t('Food');
  row.querySelector('[data-field="note"]').placeholder = t('Optional note');
  row.querySelector('button').setAttribute('aria-label', t('Remove expense row'));
}

function addRow(data = {}) {
  if (rowsContainer.children.length >= 500) return;
  const row = document.createElement('div');
  row.className = 'entry-row';
  row.innerHTML = `<label class="field">Date<input data-field="date" type="date" required></label>
    <label class="field">Category<input data-field="category" required maxlength="60" placeholder="Food"></label>
    <label class="field">Amount (USD)<input data-field="amount" type="number" required min="0.01" max="9999999999.99" step="0.01" placeholder="0.00"></label>
    <label class="field">Description<input data-field="note" maxlength="200" placeholder="Optional note"></label>
    <button type="button" class="remove-row" aria-label="Remove expense row">×</button>`;
  for (const name of ['date', 'category', 'amount', 'note']) {
    const input = row.querySelector(`[data-field="${name}"]`);
    if (data[name] && ['category', 'note'].includes(name)) input.dataset.sample = data[name];
    input.value = data[name] ? t(data[name]) : (name === 'date' ? today() : '');
  }
  row.querySelector('.remove-row').addEventListener('click', () => {
    row.remove();
    updateRowCount();
  });
  labelRow(row);
  rowsContainer.append(row);
  updateRowCount();
}

function sampleData() {
  titleInput.value = t('Sample expense report');
  titleInput.dataset.sample = 'Sample expense report';
  rowsContainer.replaceChildren();
  addRow({ date: today(), category: 'Food', amount: '25.10', note: 'Synthetic lunch expense' });
  addRow({ date: today(), category: 'Transport', amount: '10.20', note: 'Synthetic bus fare' });
  addRow({ date: today(), category: 'Office', amount: '34.50', note: 'Synthetic stationery' });
  showMessage('Sample rows loaded. Select Generate PDF to create the report.');
}

function readRequest() {
  const rows = [...rowsContainer.children].map(row => ({
    date: row.querySelector('[data-field="date"]').value,
    category: row.querySelector('[data-field="category"]').value.trim(),
    amount: Number(row.querySelector('[data-field="amount"]').value),
    note: row.querySelector('[data-field="note"]').value.trim()
  }));
  if (rows.length === 0) throw new Error('Add at least one expense row.');
  return { language: document.documentElement.lang, title: titleInput.value.trim(), rows };
}

async function responseJson(response) {
  const body = await response.json();
  if (!response.ok) throw new Error(response.status === 429 ? 'Too many requests. Try again later.' :
    body.detail || 'Check the report fields and try again.');
  return body;
}

async function submitReport(event) {
  event.preventDefault();
  if (!form.reportValidity()) return;
  submitButton.disabled = true;
  showMessage('Sending your report to the queue…');
  try {
    const request = readRequest();
    const response = await fetch('/api/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request)
    });
    const job = await responseJson(response);
    showMessage('Report accepted:', false, job.title);
  } catch (error) {
    showMessage(error.message || 'Unable to submit the report.', true);
  } finally {
    submitButton.disabled = false;
    await refreshJobs();
  }
}

function money(value) {
  return new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'USD' }).format(value);
}

function renderJobs(jobs) {
  recentJobs = jobs;
  const signature = i18n.locale + JSON.stringify(jobs);
  if (signature === lastJobs) return;
  lastJobs = signature;
  jobsContainer.replaceChildren();
  if (jobs.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = t('Your first report starts here. Add rows above or try the sample data.');
    jobsContainer.append(empty);
    return;
  }
  for (const job of jobs) {
    const card = document.createElement('article');
    card.className = 'job';
    card.innerHTML = '<div><h3></h3><span class="job-meta"></span><p class="job-error"></p></div><span class="status"></span><div class="job-action"></div>';
    card.querySelector('h3').textContent = job.title;
    card.querySelector('.job-meta').textContent = `${job.rowCount} ${t(job.rowCount === 1 ? 'row' : 'rows')} · ${money(job.total)} · ${new Date(job.createdAt).toLocaleString(i18n.locale)}`;
    const badge = card.querySelector('.status');
    badge.textContent = t(job.status);
    const status = ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'].includes(job.status) ? job.status.toLowerCase() : 'failed';
    badge.classList.add(`status-${status}`);
    const error = card.querySelector('.job-error');
    error.textContent = t(job.error || '');
    error.hidden = !job.error;
    const action = card.querySelector('.job-action');
    if (job.status === 'COMPLETED') {
      const link = document.createElement('a');
      link.className = 'button download';
      link.href = `/api/reports/${encodeURIComponent(job.id)}/file`;
      link.textContent = t('Download PDF ↓');
      action.append(link);
    } else {
      action.className = 'waiting';
      action.textContent = job.status === 'FAILED' ? t('Submit again above') : t('Processing…');
    }
    jobsContainer.append(card);
  }
}

async function refreshJobs() {
  if (refreshing) return;
  refreshing = true;
  try {
    const jobs = await responseJson(await fetch('/api/reports', { cache: 'no-store' }));
    renderJobs(jobs);
  } catch (error) {
    showMessage('Cannot refresh report history. Check that the local server is running.', true);
  } finally {
    refreshing = false;
  }
}

form.addEventListener('submit', submitReport);
addButton.addEventListener('click', () => addRow());
document.querySelector('#sample-button').addEventListener('click', sampleData);
document.querySelector('#refresh-button').addEventListener('click', refreshJobs);
addRow();
refreshJobs();
const refreshTimer = setInterval(refreshJobs, 1800);
window.addEventListener('pagehide', () => clearInterval(refreshTimer));

form.addEventListener('input', event => { delete event.target.dataset.sample; });
window.addEventListener('languagechangeapp', () => {
  for (const row of rowsContainer.children) labelRow(row);
  for (const input of form.querySelectorAll('[data-sample]')) input.value = t(input.dataset.sample);
  updateRowCount();
  if (recentJobs) renderJobs(recentJobs);
  if (messageArgs) showMessage(...messageArgs);
});

/* Bilingual form controls */
;(() => {
'use strict';
const tr=(en,es)=>document.documentElement.lang.startsWith('es')?es:en;
function node(tag,cls='',text=''){
  const result=document.createElement(tag);
  result.className=cls;
  result.textContent=text;
  return result;
}
function commit(field,value){
  if(field.value===value)return;
  field.value=value;
  for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}));
}
function button(text,label,click){
  const btn=node('button','',text);
  btn.type='button';
  if(label)btn.setAttribute('aria-label',label);
  btn.onclick=click;
  return btn;
}
// Use the existing form field for validation, submission and manual keyboard entry.
const dateField = 'input:is([type=date],[type=datetime-local])';
const pad = value => String(value).padStart(2, '0');
const iso = d => [String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-');
function moveMonth(d, step) {
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth()+step);
  d.setDate(Math.min(day, new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
}
function clock(panel, date, apply, save) {
  const box = node('div','cc-clock');
  const hour = numberField(tr('Hours','Horas'),0,23,date.getHours());
  const minute = numberField(tr('Minutes','Minutos'),0,59,date.getMinutes());
  box.append(node('span','',tr('Time · 24 h','Hora · 24 h')),hour,':',minute);
  panel.append(box);
  apply.onclick = () => {
    if(hour.reportValidity() && minute.reportValidity()) {
      date.setHours(hour.valueAsNumber,minute.valueAsNumber,0,0);
      save();
    }
  };
}
function numberField(label, min, max, value) {
  const input = node('input','cc-number');
  Object.assign(input,{type:'number',inputMode:'numeric',min,max,value:pad(value),required:true});
  input.setAttribute('aria-label',label);
  input.onfocus=()=>input.select();
  input.onchange=()=>{if(input.validity.valid)input.value=pad(input.valueAsNumber)};
  return input;
}
function calendar(field) {
  const timed=field.type==='datetime-local', today=new Date();
  const selected=field.value?new Date(field.value+(timed?'':'T12:00:00')):new Date();
  if(timed&&!field.value)selected.setMinutes(60,0,0);
  const locale=tr('en-US','es-ES'), weekStart=tr(0,1);
  const panel=node('dialog','cc-calendar');
  const label=timed?tr('Date and time','Fecha y hora'):tr('Choose date','Elegir fecha');
  panel.setAttribute('aria-label',label);
  const top=node('div','cc-top'), title=node('strong','',label);
  const close=button('×',tr('Cancel','Cancelar'),()=>panel.close());
  top.append(title,close);
  const bar=node('div','cc-bar'), month=node('strong');
  month.setAttribute('aria-live','polite');
  const year=numberField(tr('Year','Año'),1000,9999,selected.getFullYear());
  year.onchange=()=>{
    if(!year.validity.valid){year.value=selected.getFullYear();return}
    moveMonth(selected,(year.valueAsNumber-selected.getFullYear())*12);
    render();
  };
  function change(step) {
    moveMonth(selected,step);
    render();
  }
  const prev=button('‹',tr('Previous month','Mes anterior'),()=>change(-1));
  const next=button('›',tr('Next month','Mes siguiente'),()=>change(1));
  bar.append(prev,month,year,next);
  const grid=node('div','cc-grid');
  const week=node('div','cc-week');
  const names=tr(['Su','Mo','Tu','We','Th','Fr','Sa'],['Lu','Ma','Mi','Ju','Vi','Sá','Do']);
  names.forEach(name=>week.append(node('span','',name)));
  panel.append(top,bar,week,grid);
  const actions=node('div','cc-actions');
  const apply=button(tr('Apply','Aplicar'));
  const current=button(tr('Today','Hoy'),null,()=>{
    selected.setTime(today.getTime());
    if(timed)render(); else save();
  });
  actions.append(current);
  if(!field.required)actions.append(button(tr('Clear','Borrar'),null,()=>finish('')));
  if(timed){clock(panel,selected,apply,save);actions.append(apply)}
  panel.append(actions);
  function choose(day) {
    selected.setDate(day);
    if(!timed)save();
    else {render();focusDay()}
  }
  function focusDay(){grid.querySelector('[tabindex="0"]').focus({preventScroll:true})}
  function render() {
    const y=selected.getFullYear(),m=selected.getMonth();
    month.textContent=selected.toLocaleString(locale,{month:'long'});
    year.value=y;
    prev.disabled=y<=1000 && m===0;
    next.disabled=y>=9999 && m===11;
    grid.replaceChildren();
    const offset=(new Date(y,m,1).getDay()+7-weekStart)%7;
    const last=new Date(y,m+1,0).getDate();
    for(let i=1;i<=last;i++){
      const day=new Date(y,m,i,12);
      const item=button(i,day.toLocaleDateString(locale,{dateStyle:'full'}),()=>choose(i));
      if(i===1)item.style.gridColumnStart=offset+1;
      item.dataset.day=i;
      if(iso(day)===iso(today))item.setAttribute('aria-current','date');
      item.setAttribute('aria-pressed',i===selected.getDate());
      item.tabIndex=i===selected.getDate()?0:-1;
      grid.append(item);
    }
  }
  grid.onkeydown=e=>{
    const shifts={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
    const copy=new Date(selected);
    if(Object.hasOwn(shifts,e.key))copy.setDate(copy.getDate()+shifts[e.key]);
    else if(e.key==='PageUp'||e.key==='PageDown')moveMonth(copy,e.key==='PageUp'?-1:1);
    else return;
    e.preventDefault();
    if(copy.getFullYear()<1000||copy.getFullYear()>9999)return;
    selected.setTime(copy.getTime());render();focusDay();
  };
  function save() {
    finish(iso(selected)+(timed?'T'+pad(selected.getHours())+':'+pad(selected.getMinutes()):''));
  }
  function finish(value) {
    panel.close();
    commit(field,value);
  }
  panel.onclose=()=>{
    panel.remove();
    field.focus({preventScroll:true});
  };
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
  };
  render();
  document.body.append(panel);
  panel.showModal();focusDay();
}
function openDate(event) {
  const field=event.target;
  if(!field.matches(dateField)||field.disabled||field.readOnly)return;
  if(event.type==='keydown' && !['Enter',' ','F4'].includes(event.key) && !(event.altKey&&event.key==='ArrowDown'))return;
  event.preventDefault();
  calendar(field);
}
if(typeof HTMLDialogElement!=='undefined' && HTMLDialogElement.prototype.showModal){
  document.documentElement.classList.add('cc-dates');
  document.addEventListener('click',openDate,true);
  document.addEventListener('keydown',openDate,true);
}

})();
