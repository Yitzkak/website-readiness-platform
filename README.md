# Website Readiness Platform

Automated website audit tool for AdSense approval readiness and internal linking optimization.

## Architecture

```
src/
├── index.js              # Express server entry point
├── orchestrator.js       # Crawl → Store → Analyze pipeline
├── crawler/
│   ├── engine.js          # Playwright-based headless crawler
│   └── store.js           # DB persistence layer
├── audit/
│   ├── adsense/
│   │   └── checker.js     # 11-point AdSense readiness audit
│   └── internallinks/
│       └── checker.js     # Internal link structure analysis
├── api/
│   └── routes.js          # REST API endpoints
└── db/
    ├── schema.sql         # SQLite schema
    └── connection.js      # sql.js wrapper with helpers
tests/
public/
data/                      # SQLite database (gitignored)
```

## Quick Start

```bash
npm install
npm start
```

Server runs on `http://localhost:3117`

## API

### POST /api/audit
Run a website audit.

```json
{ "url": "https://example.com", "pageLimit": 20, "fullAudit": false }
```

Returns crawl results with AdSense readiness checks. Set `fullAudit: true` to also run the internal linking audit.

### GET /api/audit/:crawlId
Retrieve previously stored audit results.

### GET /api/health
Health check.

## AdSense Readiness Checks (11 checks)

| # | Check | What it tests |
|---|-------|--------------|
| 1 | content_volume | Page count ≥ 15? Average words ≥ 800? |
| 2-6 | essential_* | Privacy Policy, About, Contact, Terms, DMCA |
| 7 | navigation_quality | Proper `<nav>` elements |
| 8 | mobile_readiness_viewport | Viewport meta tag |
| 9 | prohibited_content_scan | Policy-violating signals |
| 10 | site_verification_tags | AdSense / GSC tags |
| 11 | broken_links | Internal links to error pages |

## Internal Linking Checks (6+)

- Orphan page detection
- Link depth (how many clicks from homepage)
- Anchor text quality (generic vs descriptive)
- Link equity distribution
- Broken internal links
- Content similarity link suggestions

## Tech Stack

- **Runtime:** Node.js
- **Crawler:** Playwright (headless Chrome) + Cheerio
- **Database:** SQLite via sql.js (no native compilation needed)
- **Server:** Express 5
