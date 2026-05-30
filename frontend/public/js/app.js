/**
 * Website Readiness Platform — Frontend App
 *
 * Talks to /api/audit (POST) and /api/audit/:id (GET).
 * No build step. Served as static files from Express.
 */

const API = '/api';

// ─── State ───────────────────────────────────────────────
let state = {
  url: '',
  loading: false,
  error: null,
  result: null,
};

// ─── DOM refs ────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const form = $('#audit-form');
const urlInput = $('#url-input');
const fullAuditCheckbox = $('#full-audit');
const submitBtn = $('#submit-btn');
const loadingEl = $('#loading');
const resultsEl = $('#results');
const errorEl = $('#error');
const emptyEl = $('#empty-state');

// ─── Render ──────────────────────────────────────────────
function render() {
  if (state.error) {
    errorEl.textContent = state.error;
    errorEl.classList.add('active');
  } else {
    errorEl.classList.remove('active');
  }

  submitBtn.disabled = state.loading;
  loadingEl.classList.toggle('active', state.loading);

  if (state.result) {
    emptyEl.style.display = 'none';
    resultsEl.style.display = 'block';
    renderResults(state.result);
  } else if (!state.loading) {
    emptyEl.style.display = 'block';
    resultsEl.style.display = 'none';
  }
}

function renderResults(data) {
  const adsense = data.adsense;
  const internal = data.internalLinks;

  // Score
  const passCount = adsense.passes;
  const totalCount = adsense.totalChecks;
  const score = totalCount > 0 ? Math.round((passCount / totalCount) * 100) : 0;
  const grade = score >= 80 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : score >= 20 ? 'D' : 'F';
  const gradeColor = score >= 60 ? 'var(--green)' : score >= 40 ? 'var(--amber)' : 'var(--red)';

  const summaryHtml = `
    <div class="summary-score">
      <div class="score-circle" style="border-color: ${gradeColor}; color: ${gradeColor}">
        ${score}%
      </div>
      <div class="score-grade" style="color: ${gradeColor}">${grade}</div>
      <div class="score-label">AdSense Readiness Score</div>
    </div>
    <div class="stats-row">
      <div class="stat-card stat-pass">
        <div class="stat-number">${adsense.passes}</div>
        <div class="stat-label">Passed</div>
      </div>
      <div class="stat-card stat-fail">
        <div class="stat-number">${adsense.fails}</div>
        <div class="stat-label">Failed</div>
      </div>
      <div class="stat-card">
        <div class="stat-number">${data.pagesCrawled}</div>
        <div class="stat-label">Pages Crawled</div>
      </div>
      <div class="stat-card">
        <div class="stat-number">${data.url}</div>
        <div class="stat-label">Site</div>
      </div>
    </div>
    <div class="page-info">
      <strong>Crawl ID:</strong> ${data.crawlId}
    </div>
  `;

  // AdSense checks
  let adsenseHtml = '';
  for (const r of adsense.results) {
    adsenseHtml += renderCheckCard(r, 'AdSense');
  }

  // Internal link checks
  let internalHtml = '';
  if (internal) {
    for (const r of internal.results) {
      internalHtml += renderCheckCard(r, 'Internal Links');
    }
  }

  resultsEl.innerHTML = `
    ${summaryHtml}

    <div class="results-section">
      <div class="section-title">📋 AdSense Readiness — ${adsense.totalChecks} Checks</div>
      ${adsenseHtml}
    </div>

    ${internal ? `
    <div class="results-section">
      <div class="section-title">🔗 Internal Linking — ${internal.totalChecks} Checks</div>
      ${internalHtml}
    </div>
    ` : ''}
  `;

  // Attach toggle handlers for evidence boxes
  document.querySelectorAll('.details-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const box = btn.nextElementSibling;
      if (box && box.classList.contains('evidence-box')) {
        box.classList.toggle('open');
        btn.textContent = box.classList.contains('open') ? 'Hide details ▲' : 'Show details ▼';
      }
    });
  });
}

function renderCheckCard(r, module) {
  const icon = r.status === 'pass' ? '✅'
    : r.status === 'fail' ? '❌'
    : r.status === 'warn' ? '⚠️'
    : 'ℹ️';

  const evidenceStr = r.evidence ? JSON.stringify(r.evidence, null, 2) : '';

  return `
    <div class="check-card check-${r.status}">
      <div class="check-icon">${icon}</div>
      <div class="check-content">
        <div class="check-name">${r.checkName.replace(/_/g, ' ')}</div>
        <div class="check-detail">${escapeHtml(r.detail)}</div>
        ${evidenceStr ? `
          <button class="details-toggle">Show details ▼</button>
          <div class="evidence-box">${escapeHtml(evidenceStr)}</div>
        ` : ''}
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ─── Actions ─────────────────────────────────────────────
async function runAudit(url, fullAudit) {
  state.loading = true;
  state.error = null;
  state.result = null;
  render();

  try {
    const res = await fetch(`${API}/audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, fullAudit, pageLimit: 20 }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || `Server error (${res.status})`);
    }

    state.result = data;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function lookupCrawl(crawlId) {
  if (!crawlId) {
    state.error = 'Enter a crawl ID';
    render();
    return;
  }

  state.loading = true;
  state.error = null;
  state.result = null;
  render();

  try {
    const res = await fetch(`${API}/audit/${encodeURIComponent(crawlId)}`);
    if (!res.ok) {
      throw new Error(res.status === 404 ? 'Crawl not found' : `Server error (${res.status})`);
    }
    const data = await res.json();
    // Transform stored format back to display format
    state.result = {
      crawlId: data.crawl.id,
      url: data.crawl.target_url,
      pagesCrawled: data.crawl.pages_crawled,
      adsense: {
        totalChecks: data.auditResults.filter(r => r.module === 'adsense').length,
        passes: data.auditResults.filter(r => r.module === 'adsense' && r.status === 'pass').length,
        fails: data.auditResults.filter(r => r.module === 'adsense' && r.status === 'fail').length,
        results: data.auditResults.filter(r => r.module === 'adsense').map(r => ({
          ...r,
          evidence: typeof r.evidence === 'string' ? JSON.parse(r.evidence) : r.evidence,
        })),
      },
      internalLinks: {
        totalChecks: data.auditResults.filter(r => r.module === 'internallinks').length,
        results: data.auditResults.filter(r => r.module === 'internallinks').map(r => ({
          ...r,
          evidence: typeof r.evidence === 'string' ? JSON.parse(r.evidence) : r.evidence,
        })),
      },
    };
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loading = false;
    render();
  }
}

// ─── Events ──────────────────────────────────────────────
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  if (!url) {
    state.error = 'Please enter a URL';
    render();
    return;
  }
  // Add https:// if missing
  const finalUrl = url.startsWith('http') ? url : `https://${url}`;
  runAudit(finalUrl, fullAuditCheckbox.checked);
});

// ─── Lookup button ───────────────────────────────────────
document.getElementById('lookup-btn').addEventListener('click', () => {
  lookupCrawl(document.getElementById('crawl-id-input').value.trim());
});

// ─── Init ────────────────────────────────────────────────
render();
