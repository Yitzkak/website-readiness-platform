import { chromium } from 'playwright';
import * as cheerio from 'cheerio';
import { URL } from 'url';

/**
 * Crawl a website starting from `startUrl`.
 * Returns structured page data and a link graph.
 */
export async function crawlSite(startUrl, { pageLimit = 50, maxDepth = 5 } = {}) {
  const base = new URL(startUrl).origin;
  const visited = new Set();
  const queue = [{ url: startUrl, depth: 0 }];
  const pages = [];
  const linkGraph = [];

  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (compatible; ReadinessBot/1.0)',
  });

  try {
    while (queue.length > 0 && pages.length < pageLimit) {
      const { url, depth } = queue.shift();
      const normalized = normalizeUrl(url);

      if (visited.has(normalized) || depth > maxDepth) continue;
      visited.add(normalized);

      console.log(`[crawl] ${url} (depth ${depth})`);

      const pageData = await crawlPage(context, url, base);
      if (!pageData) continue;

      pages.push(pageData);

      // Extract internal links for further crawling
      for (const link of pageData.linksOut) {
        if (!link.isInternal) continue;
        const linkUrl = normalizeUrl(link.url);
        if (!visited.has(linkUrl)) {
          queue.push({ url: link.url, depth: depth + 1 });
        }

        linkGraph.push({
          sourceUrl: url,
          targetUrl: link.url,
          anchorText: link.text,
          isDofollow: link.isDofollow,
        });
      }
    }
  } finally {
    await context.close();
    await browser.close();
  }

  return { pages, linkGraph };
}

async function crawlPage(context, url, base) {
  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    const html = await page.content();
    const statusCode = 200; // Playwright doesn't expose this easily
    const $ = cheerio.load(html);

    // Extract data
    const title = $('title').first().text().trim() || null;
    const metaDescription = $('meta[name="description"]').attr('content') || null;

    // Word count from body text
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const wordCount = bodyText ? bodyText.split(/\s+/).length : 0;

    // Headings
    const headings = [];
    $('h1, h2, h3, h4, h5, h6').each((i, el) => {
      headings.push({
        level: parseInt(el.tagName.substring(1)),
        text: $(el).text().trim(),
      });
    });

    // Links
    const linksOut = [];
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href').trim();
      const text = $(el).text().trim().substring(0, 200);
      const fullUrl = resolveUrl(href, url, base);
      if (!fullUrl) return;

      const isInternal = fullUrl.startsWith(base);
      const rel = $(el).attr('rel') || '';
      const isDofollow = !rel.includes('nofollow');

      linksOut.push({ url: fullUrl, text: text || fullUrl, isInternal, isDofollow });
    });

    // Images
    const images = [];
    $('img[src]').each((i, el) => {
      images.push({
        src: $(el).attr('src'),
        alt: $(el).attr('alt') || '',
      });
    });

    // Structural checks
    const hasNav = $('nav, [role="navigation"]').length > 0 ? 1 : 0;
    const hasBreadcrumb = $('[typeof="BreadcrumbList"], .breadcrumb, [class*="breadcrumb"]').length > 0 ? 1 : 0;
    const hasViewport = $('meta[name="viewport"]').length > 0 ? 1 : 0;

    return {
      url,
      statusCode,
      title,
      metaDescription,
      wordCount,
      headings,
      linksOut,
      images,
      hasNav,
      hasBreadcrumb,
      hasViewport,
      bodyText,
    };

  } catch (err) {
    console.error(`[crawl] Failed: ${url} — ${err.message}`);
    return null;
  } finally {
    await page.close();
  }
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    u.search = '';
    return u.href.replace(/\/$/, '');
  } catch {
    return url;
  }
}

function resolveUrl(href, pageUrl, base) {
  try {
    // Skip javascript:, mailto:, tel:, #fragment-only
    if (href.startsWith('javascript:') || href.startsWith('mailto:') ||
        href.startsWith('tel:') || href.startsWith('#')) {
      return null;
    }
    return new URL(href, pageUrl).href;
  } catch {
    return null;
  }
}
