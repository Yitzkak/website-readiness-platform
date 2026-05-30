-- PostgreSQL Schema for Website Readiness Platform

CREATE TABLE IF NOT EXISTS crawls (
  id UUID PRIMARY KEY,
  target_url TEXT NOT NULL,
  page_limit INT DEFAULT 20,
  status TEXT DEFAULT 'queued',
  pages_crawled INT,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pages (
  id SERIAL PRIMARY KEY,
  crawl_id UUID REFERENCES crawls(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  status_code INT,
  title TEXT,
  meta_description TEXT,
  word_count INT DEFAULT 0,
  headings JSONB,
  links_out JSONB,
  images JSONB,
  has_nav BOOLEAN DEFAULT FALSE,
  has_breadcrumb BOOLEAN DEFAULT FALSE,
  has_viewport BOOLEAN DEFAULT FALSE,
  body_text TEXT,
  UNIQUE(crawl_id, url)
);

CREATE TABLE IF NOT EXISTS link_graph (
  id SERIAL PRIMARY KEY,
  crawl_id UUID REFERENCES crawls(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  target_url TEXT NOT NULL,
  anchor_text TEXT,
  is_dofollow BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS content_similarity (
  id SERIAL PRIMARY KEY,
  crawl_id UUID REFERENCES crawls(id) ON DELETE CASCADE,
  page_a_url TEXT NOT NULL,
  page_b_url TEXT NOT NULL,
  similarity_score REAL,
  overlap_keywords TEXT[]
);

CREATE TABLE IF NOT EXISTS audit_results (
  id SERIAL PRIMARY KEY,
  crawl_id UUID REFERENCES crawls(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  check_name TEXT NOT NULL,
  status TEXT NOT NULL,
  score NUMERIC,
  detail TEXT,
  evidence JSONB
);

CREATE INDEX IF NOT EXISTS idx_pages_crawl_id ON pages(crawl_id);
CREATE INDEX IF NOT EXISTS idx_link_graph_crawl_id ON link_graph(crawl_id);
CREATE INDEX IF NOT EXISTS idx_audit_crawl_id ON audit_results(crawl_id);
