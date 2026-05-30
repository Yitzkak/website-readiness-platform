/**
 * Internal Linking Audit
 *
 * Analyzes a site's internal link structure for SEO improvements:
 * - Orphan page detection
 * - Link depth measurement
 * - Anchor text quality
 * - Link equity distribution
 * - Content similarity for link suggestions
 */

export function runInternalLinkAudit(pages, linkGraph) {
  const results = [];

  // Build maps for efficient lookup
  const pageUrls = new Set(pages.map(p => p.url));
  const incomingLinks = buildIncomingLinkMap(linkGraph);

  // 1. ORPHAN PAGES
  results.push(checkOrphanPages(pages, incomingLinks, pageUrls));

  // 2. LINK DEPTH
  results.push(checkLinkDepth(pages, linkGraph));

  // 3. ANCHOR TEXT QUALITY
  results.push(checkAnchorTextQuality(linkGraph));

  // 4. LINK EQUITY DISTRIBUTION
  results.push(checkLinkDistribution(pages, incomingLinks));

  // 5. BROKEN INTERNAL LINKS
  results.push(checkBrokenInternalLinks(linkGraph, pageUrls));

  // 6. SUGGESTED LINK OPPORTUNITIES
  results.push(...findLinkOpportunities(pages, linkGraph));

  return results;
}

function buildIncomingLinkMap(linkGraph) {
  const map = {};
  for (const edge of linkGraph) {
    if (!map[edge.targetUrl]) map[edge.targetUrl] = [];
    map[edge.targetUrl].push(edge);
  }
  return map;
}

function checkOrphanPages(pages, incomingLinks, pageUrls) {
  const orphanPages = pages.filter(p => {
    const incoming = incomingLinks[p.url] || [];
    // A page is orphaned if no other page on the site links to it
    const internalIncoming = incoming.filter(e => e.sourceUrl !== p.url);
    return internalIncoming.length === 0;
  });

  let status, score, detail;

  if (orphanPages.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = 'No orphan pages detected — all pages have at least one internal link pointing to them.';
  } else {
    const orphanRatio = orphanPages.length / pages.length;
    if (orphanRatio < 0.2) {
      status = 'warn';
      score = 0.6;
      detail = `${orphanPages.length}/${pages.length} pages have no internal links to them. These may be hard for Google to find.`;
    } else {
      status = 'fail';
      score = 0.2;
      detail = `${orphanPages.length}/${pages.length} pages are orphaned (no internal links pointing to them). Google may not index these.`;
    }
  }

  return {
    checkName: 'orphan_pages',
    status,
    score,
    detail,
    evidence: {
      orphanCount: orphanPages.length,
      totalPages: pages.length,
      orphans: orphanPages.map(p => ({ url: p.url, title: p.title })),
    },
  };
}

function checkLinkDepth(pages, linkGraph) {
  // Simple BFS from first page (usually homepage) to measure depth
  if (pages.length === 0) {
    return {
      checkName: 'link_depth',
      status: 'info',
      score: 0.5,
      detail: 'Not enough pages to analyze link depth.',
      evidence: { avgDepth: null, deepPages: [] },
    };
  }

  const startUrl = pages[0].url;
  const adjList = {};
  for (const edge of linkGraph) {
    if (!adjList[edge.sourceUrl]) adjList[edge.sourceUrl] = new Set();
    adjList[edge.sourceUrl].add(edge.targetUrl);
  }

  // BFS
  const depths = {};
  const visited = new Set();
  const queue = [{ url: startUrl, depth: 0 }];

  while (queue.length > 0) {
    const { url, depth } = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);
    depths[url] = depth;

    const neighbors = adjList[url] || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        queue.push({ url: neighbor, depth: depth + 1 });
      }
    }
  }

  // Find deep pages (> 3 clicks from start)
  const deepPages = pages.filter(p => {
    const d = depths[p.url];
    return d !== undefined && d > 3;
  });

  const avgDepth = Object.values(depths).length > 0
    ? Object.values(depths).reduce((s, d) => s + d, 0) / Object.values(depths).length
    : 0;

  let status, score, detail;

  if (deepPages.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = `All pages are within 3 clicks of the homepage (avg depth: ${avgDepth.toFixed(1)}).`;
  } else {
    const deepRatio = deepPages.length / pages.length;
    if (deepRatio < 0.3) {
      status = 'warn';
      score = 0.6;
      detail = `${deepPages.length}/${pages.length} pages are deeper than 3 clicks from the homepage (avg depth: ${avgDepth.toFixed(1)}).`;
    } else {
      status = 'fail';
      score = 0.3;
      detail = `${deepPages.length}/${pages.length} pages are more than 3 clicks deep (avg: ${avgDepth.toFixed(1)}). This buries content from crawlers.`;
    }
  }

  return {
    checkName: 'link_depth',
    status,
    score,
    detail,
    evidence: {
      avgDepth: Math.round(avgDepth * 10) / 10,
      deepPages: deepPages.map(p => ({ url: p.url, depth: depths[p.url] })),
    },
  };
}

function checkAnchorTextQuality(linkGraph) {
  const genericAnchors = ['click here', 'here', 'read more', 'this', 'link', 'more', 'go', 'learn more'];
  const edges = linkGraph.filter(e => e.linkType === 'contextual' || !e.linkType);
  const contextualEdges = edges.filter(e => e.anchorText && e.anchorText.length > 0);

  const genericHits = contextualEdges.filter(e =>
    genericAnchors.includes(e.anchorText.toLowerCase().trim())
  );

  let status, score, detail;

  if (genericHits.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = 'Anchor text looks descriptive — no generic "click here" patterns found.';
  } else {
    const ratio = genericHits.length / contextualEdges.length;
    if (ratio < 0.1) {
      status = 'warn';
      score = 0.7;
      detail = `${genericHits.length} anchor(s) use generic text like "click here". Replace with descriptive phrases.`;
    } else {
      status = 'fail';
      score = 0.3;
      detail = `${genericHits.length} anchors (${(ratio * 100).toFixed(0)}%) use generic text. This wastes SEO value.`;
    }
  }

  return {
    checkName: 'anchor_text_quality',
    status,
    score,
    detail,
    evidence: {
      genericAnchors: genericHits.map(e => ({
        source: e.sourceUrl,
        text: e.anchorText,
        target: e.targetUrl,
      })),
    },
  };
}

// Check if it has a homepage (first page by convention)
function checkLinkDistribution(pages, incomingLinks) {
  const pageIncomingCounts = pages.map(p => ({
    url: p.url,
    title: p.title,
    incomingCount: (incomingLinks[p.url] || []).length,
  }));

  pageIncomingCounts.sort((a, b) => a.incomingCount - b.incomingCount);

  const zeroLinkPages = pageIncomingCounts.filter(p => p.incomingCount === 0);
  const avgIncoming = pageIncomingCounts.length > 0
    ? pageIncomingCounts.reduce((s, p) => s + p.incomingCount, 0) / pageIncomingCounts.length
    : 0;

  let status, score, detail;

  if (zeroLinkPages.length === 0 && avgIncoming >= 2) {
    status = 'pass';
    score = 1.0;
    detail = `Good link distribution. Average ${avgIncoming.toFixed(1)} incoming links per page.`;
  } else if (zeroLinkPages.length <= Math.ceil(pages.length * 0.15)) {
    status = 'warn';
    score = 0.5;
    detail = `${zeroLinkPages.length} page(s) receive zero internal links. Inbound links are unevenly distributed (avg: ${avgIncoming.toFixed(1)}).`;
  } else {
    status = 'fail';
    score = 0.2;
    detail = `${zeroLinkPages.length} page(s) get no internal links. Spread internal links more evenly (avg: ${avgIncoming.toFixed(1)}).`;
  }

  return {
    checkName: 'link_equity_distribution',
    status,
    score,
    detail,
    evidence: { avgIncoming: Math.round(avgIncoming * 10) / 10, zeroLinkPages: zeroLinkPages.length },
  };
}

function checkBrokenInternalLinks(linkGraph, pageUrls) {
  // Check if any internal links point to URLs not in our crawled pages set
  const brokenLinks = linkGraph.filter(e => {
    if (!e.isDofollow) return false;
    const normalized = e.targetUrl.replace(/\/$/, '');
    // Check if target exists in our pages (exclude external)
    const isMissing = ![...pageUrls].some(pu =>
      pu.replace(/\/$/, '') === normalized
    );
    return isMissing;
  });

  let status, score, detail;

  if (brokenLinks.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = 'No broken internal links detected within crawled pages.';
  } else {
    status = 'warn';
    score = 0.5;
    detail = `${brokenLinks.length} internal link(s) point to pages not found in the crawl. These may be broken or unlinked.`;
  }

  return {
    checkName: 'broken_internal_links',
    status,
    score,
    detail,
    evidence: { brokenCount: brokenLinks.length },
  };
}

function findLinkOpportunities(pages, linkGraph) {
  // Simple content similarity: pages that share keywords/topics
  // but don't link to each other
  const existingLinks = new Set();
  for (const edge of linkGraph) {
    existingLinks.add(`${edge.sourceUrl}::${edge.targetUrl}`);
  }

  // Extract significant words from each page
  const pageKeywords = pages.map(p => ({
    url: p.url,
    title: p.title || '',
    keywords: extractKeywords(p.title || '', p.bodyText || ''),
  }));

  const suggestions = [];

  for (let i = 0; i < pageKeywords.length; i++) {
    for (let j = 0; j < pageKeywords.length; j++) {
      if (i === j) continue;

      const a = pageKeywords[i];
      const b = pageKeywords[j];
      const linkKey = `${a.url}::${b.url}`;

      // Skip if already linked
      if (existingLinks.has(linkKey)) continue;

      // Calculate keyword overlap
      const overlap = a.keywords.filter(kw => b.keywords.includes(kw));
      if (overlap.length >= 3) {
        suggestions.push({
          checkName: `link_suggestion_${i}_${j}`,
          status: 'info',
          score: 0.5,
          detail: `"${truncate(a.title, 40)}" could link to "${truncate(b.title, 40)}" — they share topics: ${overlap.slice(0, 5).join(', ')}.`,
          evidence: {
            sourceUrl: a.url,
            targetUrl: b.url,
            overlapKeywords: overlap.slice(0, 10),
          },
        });
      }
    }
  }

  // Limit to 10 suggestions max
  return suggestions.slice(0, 10);
}

function extractKeywords(title, bodyText) {
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
    'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'can', 'could', 'shall', 'should', 'may', 'might', 'this', 'that',
    'these', 'those', 'it', 'its', 'they', 'them', 'their', 'we', 'our',
    'you', 'your', 'about', 'how', 'what', 'why', 'all', 'more', 'some',
    'each', 'every', 'not', 'just', 'also', 'very', 'too', 'get',
  ]);

  const text = `${title} ${title} ${bodyText}`.toLowerCase();
  const words = text.match(/[a-z]+(?:-[a-z]+)?/g) || [];
  const freq = {};

  for (const word of words) {
    if (word.length < 4 || stopWords.has(word)) continue;
    freq[word] = (freq[word] || 0) + 1;
  }

  // Return top keywords by frequency
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(e => e[0]);
}

function truncate(str, max) {
  return str && str.length > max ? str.substring(0, max) + '...' : str;
}
