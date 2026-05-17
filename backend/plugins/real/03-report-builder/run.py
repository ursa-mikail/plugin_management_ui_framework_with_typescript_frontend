#!/usr/bin/env python3
"""
ITE Plugin: Report Builder
Turns SEO audit JSON into a clean, shareable Markdown report.
"""
import os, sys, json
from datetime import datetime

AUDIT_FILE  = os.environ.get("ITE_AUDIT_FILE", "").strip()
REPORT_FILE = os.environ.get("ITE_REPORT_FILE", "/tmp/seo-report.md").strip()
SITE_NAME   = os.environ.get("ITE_SITE_NAME", "").strip()

if not AUDIT_FILE:
    print("ERROR: audit_file is required"); sys.exit(1)
if not os.path.exists(AUDIT_FILE):
    print(f"ERROR: file not found: {AUDIT_FILE}"); sys.exit(1)

with open(AUDIT_FILE) as f:
    data = json.load(f)

ov      = data.get("overall", {})
base    = data.get("base_url", "unknown")
name    = SITE_NAME or base
grade   = ov.get("grade", "?")
score   = ov.get("score", 0)
audited = data.get("audited_at", datetime.utcnow().isoformat()+"Z")[:10]
issues  = data.get("all_issues", [])
worst   = data.get("worst_pages", [])
best    = data.get("best_pages", [])
top_rules = data.get("top_issues", [])
page_scores = data.get("page_scores", [])

critical = [i for i in issues if i["severity"] == "critical"]
warnings = [i for i in issues if i["severity"] == "warning"]

grade_bar = {"A": "🟢", "B": "🟡", "C": "🟠", "D": "🔴", "F": "💀"}.get(grade, "❓")
score_visual = "█" * (score // 10) + "░" * (10 - score // 10)

FIX_ADVICE = {
    "missing-title": "Add a unique <title> tag to every page. Keep it 10–60 chars, include the primary keyword.",
    "title-too-long": "Trim page titles to under 60 characters. Google truncates longer titles in SERPs.",
    "title-too-short": "Expand titles to at least 10–30 chars. Vague titles hurt click-through rates.",
    "duplicate-title": "Every page needs a unique title. Duplicate titles confuse search engines about which page to rank.",
    "missing-description": "Add a meta description (50–160 chars) to every page. It directly affects click-through rate from search results.",
    "description-too-short": "Expand meta descriptions to 50–160 chars. Short descriptions waste valuable SERP real estate.",
    "description-too-long": "Trim meta descriptions to under 160 chars to prevent Google truncating them.",
    "missing-h1": "Add exactly one H1 heading per page. It's a key on-page SEO signal and helps users understand the page topic.",
    "very-slow": "Pages over 3s are critically slow. Compress images, enable caching, and consider a CDN.",
    "slow-page": "Pages over 2s lose users. Minify JS/CSS, defer non-critical scripts, optimize images.",
    "moderate-speed": "Pages over 1s should be faster. Core Web Vitals affect Google ranking.",
    "broken-page": "Fix or remove broken links immediately. They damage user trust and waste crawl budget.",
}

lines = []
a = lines.append

a(f"# 🔎 SEO Audit Report: {name}")
a(f"")
a(f"> **Generated:** {audited}  |  **URL:** {base}  |  **Mode:** {data.get('mode','strict')}")
a(f"")
a(f"---")
a(f"")
a(f"## {grade_bar} Overall Grade: **{grade}** — Score {score}/100")
a(f"")
a(f"```")
a(f"Score  [{score_visual}] {score}/100")
a(f"Grade  {grade}  {'Excellent' if grade=='A' else 'Good' if grade=='B' else 'Needs Work' if grade=='C' else 'Poor' if grade=='D' else 'Critical'}")
a(f"```")
a(f"")
a(f"### At a Glance")
a(f"")
a(f"| Metric | Value |")
a(f"|--------|-------|")
a(f"| Pages audited | {ov.get('pages_audited', 0)} |")
a(f"| Broken pages | {ov.get('broken_pages', 0)} |")
a(f"| Critical issues | {ov.get('critical_count', 0)} |")
a(f"| Warnings | {ov.get('warning_count', 0)} |")
a(f"| Avg response time | {ov.get('avg_response_ms', 0)}ms |")
a(f"| Total issues found | {ov.get('total_issues', 0)} |")
a(f"")
a(f"---")
a(f"")

# Executive summary
a(f"## 📋 Executive Summary")
a(f"")
if grade == "A":
    a(f"This site is in excellent SEO health. Minor improvements may still yield gains.")
elif grade == "B":
    a(f"This site is in good shape with some fixable issues that could push it to an A.")
elif grade == "C":
    a(f"This site has meaningful SEO problems. Fixing the critical issues below should be a priority.")
elif grade == "D":
    a(f"This site has serious SEO problems affecting discoverability. Immediate action is recommended.")
else:
    a(f"This site has critical SEO failures. Organic search performance will be severely limited without urgent fixes.")

if ov.get('broken_pages', 0) > 0:
    a(f"")
    a(f"⚠️ **{ov['broken_pages']} broken page(s) detected.** These waste crawl budget and damage user experience.")
if ov.get('avg_response_ms', 0) > 2000:
    a(f"")
    a(f"⚠️ **Average response time is {ov['avg_response_ms']}ms** — well above the 2s threshold.")
a(f"")
a(f"---")
a(f"")

# Top issues
a(f"## 🚨 Most Common Issues")
a(f"")
a(f"| Issue | Occurrences | Severity |")
a(f"|-------|-------------|----------|")
for r in top_rules[:8]:
    sev_map = {
        "missing-title": "🔴 Critical", "duplicate-title": "🔴 Critical",
        "missing-description": "🔴 Critical", "broken-page": "🔴 Critical",
        "very-slow": "🔴 Critical",
        "title-too-long": "🟡 Warning", "title-too-short": "🟡 Warning",
        "description-too-short": "🟡 Warning", "description-too-long": "🟡 Warning",
        "missing-h1": "🟡 Warning", "slow-page": "🟡 Warning",
        "moderate-speed": "🔵 Info",
    }
    sev = sev_map.get(r["rule"], "🔵 Info")
    a(f"| `{r['rule']}` | {r['count']} | {sev} |")
a(f"")
a(f"---")
a(f"")

# Fix recommendations
a(f"## 🔧 How to Fix Each Issue")
a(f"")
for r in top_rules:
    advice = FIX_ADVICE.get(r["rule"], "Review and fix occurrences of this issue.")
    a(f"### `{r['rule']}` ({r['count']} page{'s' if r['count']!=1 else ''})")
    a(f"{advice}")
    affected = [i["url"] for i in issues if i["rule"] == r["rule"]][:5]
    if affected:
        a(f"")
        a(f"**Affected URLs:**")
        for u in affected:
            a(f"- {u}")
        if len([i for i in issues if i["rule"]==r["rule"]]) > 5:
            a(f"- *(and {len([i for i in issues if i['rule']==r['rule']])-5} more...)*")
    a(f"")
a(f"---")
a(f"")

# Worst pages
if worst:
    a(f"## 📉 Pages Needing Most Attention")
    a(f"")
    a(f"| Score | URL | Response |")
    a(f"|-------|-----|----------|")
    for p in worst:
        bar = "█" * (p["score"]//20) + "░" * (5 - p["score"]//20)
        a(f"| {p['score']:>3}/100 [{bar}] | {p['url']} | {p['ms']}ms |")
    a(f"")
    a(f"---")
    a(f"")

# Best pages
if best:
    a(f"## ✅ Best Performing Pages")
    a(f"")
    a(f"| Score | URL | Title |")
    a(f"|-------|-----|-------|")
    for p in best:
        title = p.get("title","(no title)")[:40]
        a(f"| {p['score']:>3}/100 | {p['url']} | {title} |")
    a(f"")
    a(f"---")
    a(f"")

# Broken pages
broken_issues = [i for i in issues if i["rule"] == "broken-page"]
if broken_issues:
    a(f"## 💔 Broken Pages ({len(broken_issues)})")
    a(f"")
    a(f"| URL | Error |")
    a(f"|-----|-------|")
    for i in broken_issues:
        a(f"| {i['url']} | {i['detail'][:80]} |")
    a(f"")
    a(f"---")
    a(f"")

# All page scores table
if page_scores:
    a(f"## 📊 All Page Scores")
    a(f"")
    a(f"| Score | Response | URL |")
    a(f"|-------|----------|-----|")
    for p in sorted(page_scores, key=lambda x: x["score"]):
        a(f"| {p['score']:>3}/100 | {p['ms']}ms | {p['url']} |")
    a(f"")
    a(f"---")
    a(f"")

a(f"## 📌 Recommended Fix Priority")
a(f"")
a(f"1. **Fix all broken pages** — immediate crawl budget and UX impact")
a(f"2. **Add missing titles and descriptions** — biggest ranking signal improvement")
a(f"3. **Deduplicate titles** — prevents cannibalisation between pages")
a(f"4. **Add H1 to pages missing it** — on-page signal for keyword relevance")
a(f"5. **Fix slow pages** — Core Web Vitals affect Google ranking directly")
a(f"")
a(f"---")
a(f"")
a(f"*Report generated by ITE Framework — SEO Audit Pipeline*  ")
a(f"*Crawler → SEO Auditor → Report Builder*")

report_text = "\n".join(lines)
os.makedirs(os.path.dirname(REPORT_FILE) if os.path.dirname(REPORT_FILE) else ".", exist_ok=True)
with open(REPORT_FILE, "w") as f:
    f.write(report_text)

print(f"📄  ITE Report Builder")
print(f"    Grade   : {grade_bar} {grade} ({score}/100)")
print(f"    Issues  : {len(critical)} critical, {len(warnings)} warnings")
print(f"    Pages   : {len(page_scores)}")
print()
print(f"✅ Report saved to: {REPORT_FILE}")
print(f"   Open in VS Code, Obsidian, or any Markdown viewer.")
print()
print("--- PREVIEW (first 30 lines) ---")
for line in lines[:30]:
    print(line)
