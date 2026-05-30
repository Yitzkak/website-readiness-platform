/**
 * AdSense Readiness Audit
 *
 * Checks a crawled site against Google's AdSense eligibility requirements:
 * - Content volume and quality
 * - Essential pages (Privacy, About, Contact, Terms)
 * - Navigation quality
 * - Mobile readiness
 * - Policy compliance signals
 * - Site ownership verification tags
 */

const ESSENTIAL_PAGES = [
  { keywords: ['privacy', 'privacy policy', 'privacy notice', 'gdpr'], label: 'Privacy Policy' },
  { keywords: ['about', 'about us', 'about me', 'company'], label: 'About Page' },
  { keywords: ['contact', 'contact us', 'get in touch', 'support'], label: 'Contact Page' },
  { keywords: ['terms', 'terms of service', 'terms and conditions', 'tos'], label: 'Terms of Service' },
  { keywords: ['dmca', 'copyright'], label: 'DMCA / Copyright Policy' },
];

// Keywords that suggest prohibited content
const PROHIBITED_SIGNALS = [
  'copyright', 'dmca takedown',
  'get rich quick', 'make money fast',
  'casino', 'gambling', 'crack', 'serial',
];

export function runAdSenseAudit(pages, linkGraph) {
  const results = [];

  // 1. CONTENT VOLUME CHECK
  results.push(checkContentVolume(pages));

  // 2. ESSENTIAL PAGES
  results.push(...checkEssentialPages(pages));

  // 3. NAVIGATION QUALITY
  results.push(checkNavigation(pages));

  // 4. MOBILE READINESS
  results.push(checkMobileReadiness(pages));

  // 5. PROHIBITED CONTENT SIGNALS
  results.push(checkProhibitedContent(pages));

  // 6. SITE OWNERSHIP TAGS
  results.push(checkSiteVerificationTags(pages));

  // 7. LINK HEALTH
  results.push(checkBrokenLinks(pages, linkGraph));

  return results;
}

function checkContentVolume(pages) {
  const contentPages = pages.filter(p => p.wordCount > 300);
  const totalPages = pages.length;
  const avgWords = totalPages > 0
    ? Math.round(pages.reduce((s, p) => s + (p.wordCount || 0), 0) / totalPages)
    : 0;

  let status, score, detail;

  if (totalPages >= 15 && avgWords >= 800) {
    status = 'pass';
    score = 1.0;
    detail = `Good content foundation: ${totalPages} pages with avg ${avgWords} words.`;
  } else if (totalPages >= 10 && avgWords >= 500) {
    status = 'warn';
    score = 0.6;
    detail = `Decent but could improve: ${totalPages} pages, avg ${avgWords} words. Google recommends 15-20+ pages with substantial content.`;
  } else {
    status = 'fail';
    score = 0.2;
    detail = `Too thin: ${totalPages} pages, avg ${avgWords} words. Aim for 15+ pages with 800+ words each, especially your core content.`;
  }

  return {
    checkName: 'content_volume',
    status,
    score,
    detail,
    evidence: { totalPages, contentPages: contentPages.length, avgWords },
  };
}

function checkEssentialPages(pages) {
  const results = [];
  const urls = pages.map(p => p.url.toLowerCase());
  const bodyTexts = pages.map(p => (p.bodyText || '').toLowerCase()).join('\n');

  for (const essential of ESSENTIAL_PAGES) {
    // Check URL patterns first
    const urlMatch = urls.some(url =>
      essential.keywords.some(kw => url.includes(kw.replace(/\s+/g, '-')))
    );

    // Check body text for mentions
    const bodyMatch = essential.keywords.some(kw => bodyTexts.includes(kw));

    const found = urlMatch || bodyMatch;

    results.push({
      checkName: `essential_${essential.label.toLowerCase().replace(/\s+/g, '_')}`,
      status: found ? 'pass' : 'fail',
      score: found ? 1.0 : 0.0,
      detail: found
        ? `${essential.label} detected on the site.`
        : `No ${essential.label} found. This is required for AdSense approval.`,
      evidence: { found, keywordHits: essential.keywords },
    });
  }

  return results;
}

function checkNavigation(pages) {
  // At least a few pages should have <nav> element or navigation role
  const pagesWithNav = pages.filter(p => p.hasNav);
  const ratio = pages.length > 0 ? pagesWithNav.length / pages.length : 0;

  let status, score, detail;

  if (ratio >= 0.7) {
    status = 'pass';
    score = 1.0;
    detail = 'Navigation structure looks good.';
  } else if (ratio >= 0.3) {
    status = 'warn';
    score = 0.5;
    detail = `Only ${pagesWithNav.length}/${pages.length} pages have detectable navigation. Consider a consistent nav bar.`;
  } else {
    status = 'fail';
    score = 0.1;
    detail = 'Most pages lack proper navigation (<nav> element). This hurts both UX and AdSense approval.';
  }

  return {
    checkName: 'navigation_quality',
    status,
    score,
    detail,
    evidence: { pagesWithNav: pagesWithNav.length, totalPages: pages.length },
  };
}

function checkMobileReadiness(pages) {
  const withViewport = pages.filter(p => p.hasViewport);
  const ratio = pages.length > 0 ? withViewport.length / pages.length : 0;

  let status, score, detail;

  if (ratio >= 0.9) {
    status = 'pass';
    score = 1.0;
    detail = 'Viewport meta tag present on most pages — good mobile baseline.';
  } else if (ratio >= 0.5) {
    status = 'warn';
    score = 0.5;
    detail = `Only ${withViewport.length}/${pages.length} pages have viewport meta. Add <meta name="viewport"> site-wide.`;
  } else {
    status = 'fail';
    score = 0.1;
    detail = 'Missing viewport meta tag on most pages. Mobile responsiveness is critical for AdSense.';
  }

  return {
    checkName: 'mobile_readiness_viewport',
    status,
    score,
    detail,
    evidence: { pagesWithViewport: withViewport.length, totalPages: pages.length },
  };
}

function checkProhibitedContent(pages) {
  const bodyText = pages.map(p => (p.bodyText || '').toLowerCase()).join('\n');
  const hits = PROHIBITED_SIGNALS.filter(sig => bodyText.includes(sig));
  const titles = pages.map(p => (p.title || '').toLowerCase()).join(' ');
  const titleHits = PROHIBITED_SIGNALS.filter(sig => titles.includes(sig));

  const allHits = [...new Set([...hits, ...titleHits])];

  let status, score, detail;

  if (allHits.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = 'No obvious prohibited content signals detected.';
  } else {
    status = 'warn';
    score = 0.5;
    detail = `Possible policy-relevant terms found: ${allHits.join(', ')}. Review against Google Publisher Policies.`;
  }

  return {
    checkName: 'prohibited_content_scan',
    status,
    score,
    detail,
    evidence: { signalsFound: allHits },
  };
}

function checkSiteVerificationTags(pages) {
  const bodyText = pages.map(p => (p.bodyText || '').toLowerCase()).join('\n');

  const hasAdsense = bodyText.includes('google-adsense') || bodyText.includes('ca-pub-');
  const hasGsc = bodyText.includes('google-site-verification');

  let status, score, detail;
  const found = [];

  if (hasAdsense) found.push('AdSense');
  if (hasGsc) found.push('Google Search Console');

  if (hasAdsense || hasGsc) {
    status = 'pass';
    score = 1.0;
    detail = `Verification tag(s) found: ${found.join(', ')}.`;
  } else {
    status = 'warn';
    score = 0.4;
    detail = 'No Google site verification tags detected (AdSense or Search Console). Add them to demonstrate ownership.';
  }

  return {
    checkName: 'site_verification_tags',
    status,
    score,
    detail,
    evidence: { verificationFound: found },
  };
}

function checkBrokenLinks(pages, linkGraph) {
  // Count internal links that point to pages we crawled but returned errors
  const erroredUrls = new Set(
    pages.filter(p => p.statusCode >= 400).map(p => p.url)
  );

  const brokenEdges = linkGraph.filter(e => erroredUrls.has(e.targetUrl));

  let status, score, detail;

  if (brokenEdges.length === 0) {
    status = 'pass';
    score = 1.0;
    detail = 'No broken internal links detected.';
  } else {
    status = 'warn';
    score = 0.5;
    detail = `${brokenEdges.length} internal link(s) point to error pages. Fix these before AdSense review.`;
  }

  return {
    checkName: 'broken_links',
    status,
    score,
    detail,
    evidence: { brokenCount: brokenEdges.length },
  };
}
