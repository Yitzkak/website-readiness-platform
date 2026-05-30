import { Router } from 'express';
import { getCrawl, getAuditResults, getPages } from '../crawler/store.js';
import { runAudit } from '../orchestrator.js';
import { query } from '../db/connection.js';

const router = Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '0.1.0' });
});

// POST /api/audit - Start a new audit
router.post('/audit', async (req, res) => {
  const { url, pageLimit = 20, fullAudit = false } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'url is required' });
  }

  try {
    new URL(url);

    const result = await runAudit(url, {
      pageLimit: Math.min(pageLimit, 100),
      skipInternalLinks: !fullAudit,
    });

    const adsensePasses = result.adsenseResults.filter(r => r.status === 'pass').length;
    const adsenseFails = result.adsenseResults.filter(r => r.status === 'fail').length;

    res.json({
      crawlId: result.crawlId,
      url,
      pagesCrawled: result.pages.length,
      adsense: {
        totalChecks: result.adsenseResults.length,
        passes: adsensePasses,
        fails: adsenseFails,
        results: result.adsenseResults,
      },
      internalLinks: result.internalLinkResults ? {
        totalChecks: result.internalLinkResults.length,
        results: result.internalLinkResults,
      } : null,
    });

  } catch (err) {
    if (err.message && err.message.includes('Invalid URL')) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }
    console.error('[api] Audit failed:', err);
    res.status(500).json({ error: err.message || 'Audit failed' });
  }
});

// GET /api/audit/:crawlId - Retrieve stored audit results
router.get('/audit/:crawlId', async (req, res) => {
  try {
    const crawl = await getCrawl(req.params.crawlId);
    if (!crawl) {
      return res.status(404).json({ error: 'Crawl not found' });
    }

    const auditResults = await getAuditResults(req.params.crawlId);
    const pages = await getPages(req.params.crawlId);

    res.json({ crawl, auditResults, pages });
  } catch (err) {
    console.error('[api] Get audit failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/crawls - List recent crawls
router.get('/crawls', async (req, res) => {
  try {
    const rows = await query(
      'SELECT id, target_url, status, pages_crawled, created_at, completed_at FROM crawls ORDER BY created_at DESC LIMIT 20'
    );
    res.json({ crawls: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export { router };
