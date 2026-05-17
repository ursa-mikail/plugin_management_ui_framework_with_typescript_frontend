#!/usr/bin/env python3
"""
ITE Plugin: Link Crawler
Crawls a site, finds all internal links, checks HTTP status of each.
Outputs structured JSON for the SEO Auditor to consume.
"""
import os, sys, json, time, re
from urllib.request import urlopen, Request
from urllib.parse import urljoin, urlparse
from urllib.error import URLError, HTTPError
from html.parser import HTMLParser
from datetime import datetime

BASE_URL    = os.environ.get("ITE_BASE_URL", "").strip()
MAX_PAGES   = int(os.environ.get("ITE_MAX_PAGES", "30") or 30)
OUTPUT_FILE = os.environ.get("ITE_OUTPUT_FILE", "/tmp/crawl-results.json").strip()

if not BASE_URL:
    print("ERROR: base_url is required")
    sys.exit(1)

if not BASE_URL.startswith("http"):
    BASE_URL = "https://" + BASE_URL

parsed_base = urlparse(BASE_URL)
BASE_DOMAIN = parsed_base.netloc

HEADERS = {
    "User-Agent": "ITE-LinkCrawler/1.0 (Integrated Tool Environment)",
    "Accept": "text/html,application/xhtml+xml,*/*",
}

class LinkParser(HTMLParser):
    def __init__(self, base):
        super().__init__()
        self.base = base
        self.links = []
        self.title = ""
        self.description = ""
        self.h1 = ""
        self._in_title = False
        self._in_h1 = False
        self.meta = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a" and attrs.get("href"):
            href = attrs["href"].strip()
            if href and not href.startswith(("#", "mailto:", "tel:", "javascript:")):
                full = urljoin(self.base, href)
                if urlparse(full).netloc == BASE_DOMAIN:
                    clean = full.split("#")[0].rstrip("/") or full
                    self.links.append(clean)
        if tag == "title":
            self._in_title = True
        if tag == "h1":
            self._in_h1 = True
        if tag == "meta":
            name = (attrs.get("name") or attrs.get("property") or "").lower()
            content = attrs.get("content", "")
            if name in ("description", "og:description"):
                self.description = content
            if name in ("robots",):
                self.meta["robots"] = content

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag == "h1":
            self._in_h1 = False

    def handle_data(self, data):
        if self._in_title and not self.title:
            self.title = data.strip()
        if self._in_h1 and not self.h1:
            self.h1 = data.strip()

def fetch_url(url, timeout=10):
    start = time.time()
    try:
        req = Request(url, headers=HEADERS)
        resp = urlopen(req, timeout=timeout)
        elapsed = round((time.time() - start) * 1000)
        content = resp.read(50000).decode("utf-8", errors="replace")
        return resp.status, elapsed, content, None
    except HTTPError as e:
        elapsed = round((time.time() - start) * 1000)
        return e.code, elapsed, "", str(e)
    except URLError as e:
        elapsed = round((time.time() - start) * 1000)
        return 0, elapsed, "", str(e.reason)
    except Exception as e:
        elapsed = round((time.time() - start) * 1000)
        return 0, elapsed, "", str(e)

print(f"🕷  ITE Link Crawler")
print(f"   Target : {BASE_URL}")
print(f"   Max    : {MAX_PAGES} pages")
print(f"   Output : {OUTPUT_FILE}")
print()

to_visit  = [BASE_URL.rstrip("/")]
visited   = set()
results   = []
all_links = set()

while to_visit and len(visited) < MAX_PAGES:
    url = to_visit.pop(0)
    url = url.rstrip("/") or url
    if url in visited:
        continue
    visited.add(url)

    print(f"  [{len(visited):>3}/{MAX_PAGES}] Fetching {url}", flush=True)
    status, ms, html, err = fetch_url(url)

    page_data = {
        "url": url,
        "status": status,
        "response_ms": ms,
        "error": err,
        "title": "",
        "description": "",
        "h1": "",
        "links_found": 0,
        "is_broken": status == 0 or status >= 400,
        "is_redirect": 300 <= status < 400,
    }

    if html and status < 400:
        parser = LinkParser(url)
        try:
            parser.feed(html)
        except Exception:
            pass
        page_data["title"] = parser.title
        page_data["description"] = parser.description
        page_data["h1"] = parser.h1
        page_data["links_found"] = len(parser.links)

        for link in parser.links:
            if link not in visited and link not in all_links:
                all_links.add(link)
                to_visit.append(link)

    results.append(page_data)

# Also check any discovered links we didn't crawl
extra_links = [l for l in all_links if l not in visited]
print(f"\n  Checking {min(len(extra_links), 50)} additional discovered links...")
for url in extra_links[:50]:
    status, ms, _, err = fetch_url(url, timeout=8)
    results.append({
        "url": url,
        "status": status,
        "response_ms": ms,
        "error": err,
        "title": "",
        "description": "",
        "h1": "",
        "links_found": 0,
        "is_broken": status == 0 or status >= 400,
        "is_redirect": 300 <= status < 400,
        "not_crawled": True,
    })

broken   = [r for r in results if r["is_broken"]]
ok       = [r for r in results if not r["is_broken"] and not r.get("not_crawled")]
slow     = [r for r in results if r["response_ms"] > 2000 and not r["is_broken"]]
no_title = [r for r in ok if not r["title"]]
no_desc  = [r for r in ok if not r["description"]]

summary = {
    "crawled_at": datetime.utcnow().isoformat() + "Z",
    "base_url": BASE_URL,
    "total_urls": len(results),
    "pages_crawled": len(visited),
    "broken_count": len(broken),
    "slow_count": len(slow),
    "no_title_count": len(no_title),
    "no_description_count": len(no_desc),
    "avg_response_ms": round(sum(r["response_ms"] for r in results) / max(len(results), 1)),
}

output = {
    "summary": summary,
    "pages": results,
    "broken": broken,
    "slow_pages": slow,
    "seo_issues": {
        "missing_title": no_title,
        "missing_description": no_desc,
    }
}

os.makedirs(os.path.dirname(OUTPUT_FILE) if os.path.dirname(OUTPUT_FILE) else ".", exist_ok=True)
with open(OUTPUT_FILE, "w") as f:
    json.dump(output, f, indent=2)

print()
print(f"✅ Done!")
print(f"   Pages crawled : {len(visited)}")
print(f"   Total URLs    : {len(results)}")
print(f"   Broken links  : {len(broken)}")
print(f"   Slow pages    : {len(slow)}  (>2000ms)")
print(f"   Missing title : {len(no_title)}")
print(f"   Missing desc  : {len(no_desc)}")
print(f"   Avg response  : {summary['avg_response_ms']}ms")
print()
print(f"📄 Results saved to: {OUTPUT_FILE}")
print(f"   → Feed this file into the SEO Auditor (Plugin 2)")
