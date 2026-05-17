# 📁 ITE Plugin Folder

This is the folder the backend watches. Drop a plugin folder here and it appears in the UI within 2 seconds.

## Structure

```
plugins/
├── your-plugin/          ← each plugin is a folder
│   ├── plugin.json       ← REQUIRED: manifest file
│   └── run.sh            ← your script (any language)
│
├── examples/             ← demo plugins (basic)
│   ├── hello-go/
│   ├── csv-analyzer/
│   ├── text-transformer/
│   ├── json-formatter/
│   ├── base64-tool/
│   ├── file-stats/
│   └── url-fetcher/
│
└── real/                 ← real useful pipeline plugins
    ├── 01-link-crawler/  ← STEP 1: crawl a site, find broken links
    ├── 02-seo-auditor/   ← STEP 2: score SEO quality from crawl data
    └── 03-report-builder/← STEP 3: generate a Markdown report
```

## ⚠️ Important: watcher depth

The backend watcher looks ONE level deep. So this works:

  plugins/my-tool/plugin.json   ✅

But this does NOT work:

  plugins/category/my-tool/plugin.json   ❌

To use the real/ or examples/ sub-plugins, COPY them up one level:

  cp -r real/01-link-crawler ./
  cp -r examples/csv-analyzer ./

Or just create your own directly in plugins/.

## Quick start with the Web Audit pipeline

```bash
# Copy the 3-step pipeline plugins
cp -r real/01-link-crawler ./
cp -r real/02-seo-auditor ./
cp -r real/03-report-builder ./
```

Then in the ITE UI:
1. Run 🕷 Link Crawler → set base_url + output_file (e.g. /tmp/crawl.json)
2. Run 🔍 SEO Auditor  → set crawl_file = /tmp/crawl.json, output_file = /tmp/audit.json
3. Run 📄 Report Builder → set audit_file = /tmp/audit.json, report_file = /tmp/report.md
4. Open /tmp/report.md in VS Code or any Markdown viewer
