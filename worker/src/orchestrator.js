import { crawlSite } from './crawler/engine.js';
import {
  createCrawl, startCrawl, completeCrawl, failCrawl,
  insertPages, insertLinkGraph, insertAuditResults,
} from './crawler/store.js';
import { runAdSenseAudit } from './audit/adsense/checker.js';
import { runInternalLinkAudit } from './audit/internallinks/checker.js';

/**
 * Run a full audit pipeline: crawl → store → analyze → score
 */
export async function runAudit(targetUrl, { pageLimit = 50, skipInternalLinks = true } = {}) {
  const crawlId = await createCrawl(targetUrl, { pageLimit });
  console.log(`[audit] Created crawl ${crawlId} for ${targetUrl}`);

  await startCrawl(crawlId);
  console.log(`[audit] Crawling ${targetUrl} (limit: ${pageLimit})...`);

  let crawlResult;
  try {
    crawlResult = await crawlSite(targetUrl, { pageLimit });
  } catch (err) {
    await failCrawl(crawlId, err.message);
    throw err;
  }

  const { pages, linkGraph } = crawlResult;

  if (pages.length === 0) {
    await failCrawl(crawlId, 'No pages crawled.');
    throw new Error('No pages could be crawled. Check the URL and try again.');
  }

  await insertPages(crawlId, pages);
  await insertLinkGraph(crawlId, linkGraph);
  console.log(`[audit] Stored ${pages.length} pages, ${linkGraph.length} link edges`);

  // AdSense audit
  console.log(`[audit] Running AdSense readiness audit...`);
  const adsenseResults = runAdSenseAudit(pages, linkGraph);
  await insertAuditResults(crawlId, 'adsense', adsenseResults);
  console.log(`[audit] AdSense audit: ${adsenseResults.length} checks`);

  // Internal link audit
  let internalLinkResults = null;
  if (!skipInternalLinks) {
    console.log(`[audit] Running internal link audit...`);
    internalLinkResults = runInternalLinkAudit(pages, linkGraph);
    await insertAuditResults(crawlId, 'internallinks', internalLinkResults);
    console.log(`[audit] Internal link audit: ${internalLinkResults.length} checks`);
  }

  await completeCrawl(crawlId, pages.length);
  console.log(`[audit] Complete. Crawl ${crawlId}`);

  return { crawlId, adsenseResults, internalLinkResults, pages, linkGraph };
}
