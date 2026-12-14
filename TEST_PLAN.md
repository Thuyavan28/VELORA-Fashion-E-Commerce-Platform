# VELORA verification plan

13 December 2026 · [Cases](TEST_CASES.md) · [Results](TEST_REPORT.md) · [Release gates](SUBMISSION_CHECKLIST.md)

## Scope and evidence

Run the 115 numbered requirements once per ID for scoring. Record the final outcome after fixes. Supplement with browser journeys, security, visual, timing, source-control and deployment checks. These additional checks remain separate release gates. A passing sample covers the stated surface only. Require external evidence for native push, public callbacks and deployed availability. Keep local and provider outcomes separate.

- Backend regression uses Jest, Supertest, Socket.IO and a disposable replica set with simulated providers. Frontend Jest checks storage, themes, cart state, inbox and payment adapters.
- Integration runs start backend/server.js on loopback. Each run checks the Atlas SRV host, generates a random database name, refuses populated databases, seeds 108 items in nine categories and creates dedicated example.com shoppers. The editor role applies only to test accounts. No local preview. Keep the synthetic databases for review. Each rerun creates another database and replaces its local evidence file.
- Playwright drives Chromium against Expo web exports, with separate storage and cookies per context. Test guest preview through a product URL, login merge and abort, two active sessions, independent shoppers, session restoration, outages and rollback.
- Inspect Atlas, HTTP and socket output. Age controlled reminder rows by 48 hours and invoke the job twice without changing its schedule. Use historical fixtures for filters, transitions, invoices and repricing. Use real hosted Test Mode for checkout, decline and dismissal. Never use live payment credentials.
- Sample both color modes at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. Check the route, canvas, text and horizontal overflow. Save representative viewports and inspect selected images manually.
- Use 12 sequential HTTP requests per endpoint against isolated data, plus separate paired cart races. Report elapsed milliseconds, median, mean, nearest-rank p95 and errors. No production load test or official latency threshold.

## Reproduction from repository root

Use Node 24, the committed lockfiles, the [setup guide](docs/SETUP.md), Atlas access with permission to create isolated databases, Razorpay Test Mode for payment suites, Playwright with Chromium and Python with pypdf, pypdfium2 and Pillow. The QA runner reads backend/.env and generates per-run server secrets. Keep credentials outside version control. Use an isolated checkout for reruns to preserve evidence.

```powershell
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix frontend run typecheck
$env:MONGOMS_VERSION='8.2.6'
npm --prefix backend test
npm --prefix frontend test
npm install --no-save --package-lock=false playwright
npx playwright install chromium
python -m pip install pypdf pypdfium2 Pillow
foreach ($port in 5316,5318) {
  $env:EXPO_PUBLIC_API_URL="http://localhost:$port/api/v1"
  $env:EXPO_PUBLIC_SOCKET_URL="http://localhost:$port"
  $folder=if ($port -eq 5316) {'qa-run'} else {'qa-visual'}
  npm --prefix frontend run build:web -- --output-dir "dist/$folder" --max-workers 2
  if ($LASTEXITCODE) { throw 'Export failed' }
}
foreach ($suite in 'api','guards','performance','browser','extra','callbacks','visual','cancel','decline','payment','journey') {
  node qa/harness.cjs $suite
  if ($LASTEXITCODE) { throw "Check $suite evidence" }
}
python qa/invoice.py
node qa/inspect.cjs
```

Ports 4316 and 4318 serve the web builds. Port 5317 is used by the API suite. QA_CHROME can point to an installed Chromium executable. In this run Playwright and Python packages came from the local tool runtime. Hosted test flows require the provider's Netbanking demo bank UI. A change in hosted controls requires manual review. The [case renderer](qa/report.cjs) describes this dated evidence snapshot. Review current logs, manual observations and blockers before using it on another run.

The callbacks suite creates a Razorpay Test Mode order and submits locally signed payment fixtures to loopback Express. These simulated events affect only the generated QA database. No external callback is asserted.

## Exit criteria

Every mandatory case must have supporting evidence. No unresolved critical or high defect, unverified native delivery, missing callback evidence, inaccessible deployment or source mismatch may remain at submission. Only the owner submits.
