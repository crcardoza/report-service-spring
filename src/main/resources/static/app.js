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
