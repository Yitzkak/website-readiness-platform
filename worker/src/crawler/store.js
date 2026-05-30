import { getDb, query } from '../db/connection.js';
import { v4 as uuid } from 'uuid';

export async function createCrawl(targetUrl, { pageLimit = 50 } = {}) {
  const id = uuid();
  const db = getDb();
  await db.query(
    'INSERT INTO crawls (id, target_url, page_limit, status) VALUES ($1, $2, $3, $4)',
    [id, targetUrl, pageLimit, 'queued']
  );
  return id;
}

export async function startCrawl(id) {
  const db = getDb();
  await db.query(`UPDATE crawls SET status = 'running' WHERE id = $1`, [id]);
}

export async function completeCrawl(id, pagesCrawled) {
  const db = getDb();
  await db.query(
    `UPDATE crawls SET status = 'done', completed_at = NOW(), pages_crawled = $1 WHERE id = $2`,
    [pagesCrawled, id]
  );
}

export async function failCrawl(id, error) {
  const db = getDb();
  await db.query(
    `UPDATE crawls SET status = 'failed', completed_at = NOW(), error = $1 WHERE id = $2`,
    [error, id]
  );
}

export async function insertPages(crawlId, pages) {
  const db = getDb();
  let count = 0;

  for (const p of pages) {
    // Check for duplicate
    const existing = await db.query(
      'SELECT id FROM pages WHERE crawl_id = $1 AND url = $2',
      [crawlId, p.url]
    );
    if (existing.rows.length > 0) continue;

    await db.query(
      `INSERT INTO pages
        (crawl_id, url, status_code, title, meta_description, word_count,
         headings, links_out, images, has_nav, has_breadcrumb, has_viewport, body_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        crawlId, p.url, p.statusCode || 200,
        p.title || null, p.metaDescription || null,
        p.wordCount || 0,
        JSON.stringify(p.headings || []),
        JSON.stringify(p.linksOut || []),
        JSON.stringify(p.images || []),
        p.hasNav || false, p.hasBreadcrumb || false, p.hasViewport || false,
        p.bodyText || null,
      ]
    );
    count++;
  }

  return count;
}

export async function insertLinkGraph(crawlId, edges) {
  const db = getDb();
  let count = 0;

  for (const e of edges) {
    await db.query(
      `INSERT INTO link_graph (crawl_id, source_url, target_url, anchor_text, is_dofollow)
       VALUES ($1, $2, $3, $4, $5)`,
      [crawlId, e.sourceUrl, e.targetUrl, e.anchorText, e.isDofollow || false]
    );
    count++;
  }

  return count;
}

export async function insertAuditResults(crawlId, module, results) {
  const db = getDb();
  let count = 0;

  for (const r of results) {
    await db.query(
      `INSERT INTO audit_results (crawl_id, module, check_name, status, score, detail, evidence)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        crawlId, module, r.checkName, r.status,
        r.score ?? null, r.detail,
        r.evidence ? JSON.stringify(r.evidence) : null,
      ]
    );
    count++;
  }

  return count;
}

export async function getCrawl(id) {
  const db = getDb();
  const res = await db.query('SELECT * FROM crawls WHERE id = $1', [id]);
  return res.rows[0] || null;
}

export async function getAuditResults(crawlId, module) {
  const db = getDb();
  const sql = module
    ? 'SELECT * FROM audit_results WHERE crawl_id = $1 AND module = $2 ORDER BY check_name'
    : 'SELECT * FROM audit_results WHERE crawl_id = $1 ORDER BY module, check_name';
  const params = module ? [crawlId, module] : [crawlId];
  const res = await db.query(sql, params);
  return res.rows;
}

export async function getPages(crawlId) {
  const db = getDb();
  const res = await db.query(
    'SELECT url, title, word_count, has_nav, has_breadcrumb, has_viewport FROM pages WHERE crawl_id = $1',
    [crawlId]
  );
  return res.rows;
}
