'use strict';

const form = document.querySelector('#report-form');
const rowsContainer = document.querySelector('#rows');
const titleInput = document.querySelector('#report-title');
const message = document.querySelector('#message');
const submitButton = document.querySelector('#submit-button');
const addButton = document.querySelector('#add-row');
const jobsContainer = document.querySelector('#jobs');
let refreshing = false;
let lastJobs = '';

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function showMessage(text, error = false) {
  message.textContent = text;
  message.classList.toggle('error', error);
}

function updateRowCount() {
  const count = rowsContainer.children.length;
  document.querySelector('#row-count').textContent = `${count} of 500`;
  addButton.disabled = count >= 500;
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
    row.querySelector(`[data-field="${name}"]`).value = data[name] ?? (name === 'date' ? today() : '');
  }
  row.querySelector('.remove-row').addEventListener('click', () => {
    row.remove();
    updateRowCount();
  });
  rowsContainer.append(row);
  updateRowCount();
}

function sampleData() {
  titleInput.value = 'Sample expense report';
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
  return { title: titleInput.value.trim(), rows };
}

async function responseJson(response) {
  const body = await response.json();
  if (!response.ok) throw new Error(body.detail || `The request failed (${response.status}).`);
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
    showMessage(`Report accepted: ${job.title}. Its status will appear below.`);
  } catch (error) {
    showMessage(error.message || 'Unable to submit the report.', true);
  } finally {
    submitButton.disabled = false;
    await refreshJobs();
  }
}

function money(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function renderJobs(jobs) {
  const signature = JSON.stringify(jobs);
  if (signature === lastJobs) return;
  lastJobs = signature;
  jobsContainer.replaceChildren();
  if (jobs.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Your first report starts here. Add rows above or try the sample data.';
    jobsContainer.append(empty);
    return;
  }
  for (const job of jobs) {
    const card = document.createElement('article');
    card.className = 'job';
    card.innerHTML = '<div><h3></h3><span class="job-meta"></span><p class="job-error"></p></div><span class="status"></span><div class="job-action"></div>';
    card.querySelector('h3').textContent = job.title;
    card.querySelector('.job-meta').textContent = `${job.rowCount} rows · ${money(job.total)} · ${new Date(job.createdAt).toLocaleString()}`;
    const badge = card.querySelector('.status');
    badge.textContent = job.status;
    const status = ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'].includes(job.status) ? job.status.toLowerCase() : 'failed';
    badge.classList.add(`status-${status}`);
    const error = card.querySelector('.job-error');
    error.textContent = job.error || '';
    error.hidden = !job.error;
    const action = card.querySelector('.job-action');
    if (job.status === 'COMPLETED') {
      const link = document.createElement('a');
      link.className = 'button download';
      link.href = `/api/reports/${encodeURIComponent(job.id)}/file`;
      link.textContent = 'Download PDF ↓';
      action.append(link);
    } else {
      action.className = 'waiting';
      action.textContent = job.status === 'FAILED' ? 'Submit again above' : 'Processing…';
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
