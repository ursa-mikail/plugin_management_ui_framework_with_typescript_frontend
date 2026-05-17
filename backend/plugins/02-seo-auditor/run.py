#!/usr/bin/env python3
"""
ITE Plugin: SEO Auditor
Reads crawler output JSON and produces a scored, graded SEO audit.
"""
import os, sys, json
from datetime import datetime
from collections import Counter

CRAWL_FILE  = os.environ.get("ITE_CRAWL_FILE", "").strip()
OUTPUT_FILE = os.environ.get("ITE_OUTPUT_FILE", "/tmp/seo-audit.json").strip()
STRICT      = (os.environ.get("ITE_STRICT_MODE", "strict") or "strict").strip().lower() == "strict"

if not CRAWL_FILE:
    print("ERROR: crawl_file is required"); sys.exit(1)
if not os.path.exists(CRAWL_FILE):
    print(f"ERROR: file not found: {CRAWL_FILE}"); sys.exit(1)

with open(CRAWL_FILE) as f:
    data = json.load(f)

pages   = data.get("pages", [])
summary = data.get("summary", {})
live    = [p for p in pages if not p.get("is_broken") and not p.get("not_crawled")]

print(f"🔍  ITE SEO Auditor")
print(f"    Input  : {CRAWL_FILE}")
print(f"    Pages  : {len(live)} live  |  {len(pages)} total")
print(f"    Mode   : {'strict' if STRICT else 'relaxed'}")
print()

issues = []
page_scores = []

def flag(url, severity, rule, detail):
    issues.append({"url": url, "severity": severity, "rule": rule, "detail": detail})

titles_seen = Counter()
for p in live:
    if p.get("title"):
        titles_seen[p["title"].strip().lower()] += 1

for p in live:
    url   = p["url"]
    title = (p.get("title") or "").strip()
    desc  = (p.get("description") or "").strip()
    h1    = (p.get("h1") or "").strip()
    ms    = p.get("response_ms", 0)
    score = 100

    if not title:
        flag(url, "critical", "missing-title", "Page has no <title> tag"); score -= 25
    elif len(title) < 10:
        flag(url, "warning", "title-too-short", f"Title only {len(title)} chars: '{title}'"); score -= 10
    elif len(title) > 60:
        flag(url, "warning", "title-too-long", f"Title is {len(title)} chars (ideal ≤60)"); score -= 8 if STRICT else 4
    if title and titles_seen.get(title.lower(), 0) > 1:
        flag(url, "critical", "duplicate-title", f"Title '{title[:40]}' used on multiple pages"); score -= 15

    if not desc:
        flag(url, "critical", "missing-description", "No meta description"); score -= 20
    elif len(desc) < 50:
        flag(url, "warning", "description-too-short", f"Meta description only {len(desc)} chars"); score -= 8 if STRICT else 3
    elif len(desc) > 160:
        flag(url, "warning", "description-too-long", f"Meta description {len(desc)} chars (ideal ≤160)"); score -= 5 if STRICT else 0

    if not h1:
        flag(url, "warning", "missing-h1", "Page has no H1 tag"); score -= 10 if STRICT else 5

    if ms > 3000:
        flag(url, "critical", "very-slow", f"Page took {ms}ms (>3s is critical)"); score -= 20
    elif ms > 2000:
        flag(url, "warning", "slow-page", f"Page took {ms}ms (>2s is slow)"); score -= 10 if STRICT else 5
    elif ms > 1000:
        flag(url, "info", "moderate-speed", f"Page took {ms}ms (>1s, could improve)"); score -= 3 if STRICT else 0

    page_scores.append({"url": url, "score": max(0, score), "title": title, "ms": ms})

# Site-wide checks
broken_pages = [p for p in pages if p.get("is_broken")]
for p in broken_pages:
    flag(p["url"], "critical", "broken-page", f"HTTP {p['status']}: {p.get('error','')}")

avg_score = round(sum(s["score"] for s in page_scores) / max(len(page_scores),1))
critical  = [i for i in issues if i["severity"] == "critical"]
warnings  = [i for i in issues if i["severity"] == "warning"]
infos     = [i for i in issues if i["severity"] == "info"]

if   avg_score >= 90: grade = "A"
elif avg_score >= 75: grade = "B"
elif avg_score >= 60: grade = "C"
elif avg_score >= 40: grade = "D"
else:                  grade = "F"

worst = sorted(page_scores, key=lambda x: x["score"])[:5]
best  = sorted(page_scores, key=lambda x: x["score"], reverse=True)[:5]

rules_hit = Counter(i["rule"] for i in issues)
top_rules = [{"rule": r, "count": c} for r, c in rules_hit.most_common(10)]

output = {
    "audited_at": datetime.utcnow().isoformat() + "Z",
    "source_file": CRAWL_FILE,
    "base_url": summary.get("base_url", ""),
    "mode": "strict" if STRICT else "relaxed",
    "overall": {
        "score": avg_score,
        "grade": grade,
        "pages_audited": len(live),
        "broken_pages": len(broken_pages),
        "total_issues": len(issues),
        "critical_count": len(critical),
        "warning_count": len(warnings),
        "info_count": len(infos),
        "avg_response_ms": summary.get("avg_response_ms", 0),
    },
    "top_issues": top_rules,
    "worst_pages": worst,
    "best_pages": best,
    "all_issues": issues,
    "page_scores": page_scores,
}

os.makedirs(os.path.dirname(OUTPUT_FILE) if os.path.dirname(OUTPUT_FILE) else ".", exist_ok=True)
with open(OUTPUT_FILE, "w") as f:
    json.dump(output, f, indent=2)

print(f"  Grade         : {grade}  (score {avg_score}/100)")
print(f"  Pages audited : {len(live)}")
print(f"  Critical      : {len(critical)}")
print(f"  Warnings      : {len(warnings)}")
print(f"  Broken pages  : {len(broken_pages)}")
print()
print(f"  Top issues:")
for r in top_rules[:5]:
    print(f"    {r['count']:>3}x  {r['rule']}")
print()
print(f"📄 Audit saved to: {OUTPUT_FILE}")
print(f"   → Feed this into the Report Builder (Plugin 3)")
