# ITE Output Folder

Files written to `/output/` inside the Docker container appear HERE, in this folder, on your machine — instantly.

## The golden rule

  Use /output/filename for every file path in ITE plugins.
  Never use /tmp/ — those files stay inside the container and you cannot see them.

## Web Audit Pipeline — exact paths to use

  Step 1 - Link Crawler:
    output_file  →  /output/crawl-results.json    (pre-filled)

  Step 2 - SEO Auditor:
    crawl_file   →  /output/crawl-results.json    (pre-filled)
    output_file  →  /output/seo-audit.json        (pre-filled)

  Step 3 - Report Builder:
    audit_file   →  /output/seo-audit.json        (pre-filled)
    report_file  →  /output/seo-report.md         (pre-filled)

After Step 3, open seo-report.md (this folder) in VS Code or any Markdown viewer.

## All defaults are pre-filled in the UI

Just click Run → Execute on each step in order.
After each run the file appears in this folder and in the Output Files panel in the UI.
