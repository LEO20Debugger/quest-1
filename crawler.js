const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SEARCH_QUERY = 'machine learning';
const OUTPUT_DIR = path.join(__dirname, 'downloaded-pdfs');
const MAX_PDFS = 3;

async function crawl() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const startTime = Date.now();
  console.log('🚀 Starting RPA crawler...');
  console.log(`🔍 Search query: "${SEARCH_QUERY}"`);
  console.log(`📥 Will download up to ${MAX_PDFS} PDFs\n`);

  const browser = await chromium.launch({
    headless: false,
    slowMo: 80,
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
  });

  const context = await browser.newContext({
    acceptDownloads: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  });

  const page = await context.newPage();

  try {
    // Step 1: Open arxiv — date filter to 2023 papers, all fully processed and available
    console.log('🌐 Opening arxiv.org search results...');
    await page.goto(
      `https://arxiv.org/search/?searchtype=all&query=${encodeURIComponent(SEARCH_QUERY)}&start=0&order=-announced_date_first&dateRange=custom&start_date=2023-01-01&end_date=2023-12-31`,
      { waitUntil: 'networkidle', timeout: 30000 }
    );

    // Step 2: Wait for results
    console.log('📄 Waiting for results...');
    await page.waitForSelector('.arxiv-result', { timeout: 20000 });

    // Step 3: Collect candidates — grab 15 to have plenty of fallbacks
    console.log('🔗 Collecting PDF links...');
    const pdfLinks = await page.$$eval('.arxiv-result', (results, max) => {
      return results.slice(0, max).map((result) => {
        const titleEl = result.querySelector('.title');
        const pdfLink = result.querySelector('a[href*="/pdf/"]');
        return {
          href: pdfLink ? pdfLink.href : null,
          text: titleEl ? titleEl.innerText.trim().substring(0, 50) : 'paper',
        };
      }).filter((r) => r.href !== null);
    }, 15);

    console.log(`✅ Found ${pdfLinks.length} candidates\n`);

    // Step 4: Download PDFs in parallel — skip 404s and large files
    let downloaded = 0;

    for (const { href, text } of pdfLinks) {
      if (downloaded >= MAX_PDFS) break;

      const pdfUrl = href.endsWith('.pdf') ? href : href + '.pdf';
      console.log(`⬇️  [${downloaded + 1}/${MAX_PDFS}] ${text}`);

      const response = await page.request.get(pdfUrl, { timeout: 8000 }).catch(() => null);

      if (!response || !response.ok()) {
        console.log(`⚠️  Skipped (not available) — trying next...`);
        continue;
      }

      const buffer = await response.body();

      // Check it's actually a PDF (starts with %PDF magic bytes)
      if (buffer.length < 4 || buffer.slice(0, 4).toString() !== '%PDF') {
        console.log(`⚠️  Skipped (not a valid PDF) — trying next...`);
        continue;
      }

      if (buffer.length > 3 * 1024 * 1024) {
        console.log(`⚠️  Skipped (too large: ${(buffer.length / 1024 / 1024).toFixed(1)} MB) — trying next...`);
        continue;
      }

      const filename = `paper-${downloaded + 1}-${text.replace(/[^a-z0-9]/gi, '_').substring(0, 40)}.pdf`;
      const outputPath = path.join(OUTPUT_DIR, filename);
      fs.writeFileSync(outputPath, buffer);
      console.log(`💾 Saved: ${filename} (${(buffer.length / 1024).toFixed(1)} KB)`);
      downloaded++;
    }

    // Open the output folder visually so downloads are visible
    const { exec } = require('child_process');
    exec(`explorer "${OUTPUT_DIR}"`);

    console.log(`\n✅ Downloaded ${downloaded}/${MAX_PDFS} PDFs`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    try {
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'error-screenshot.png'), timeout: 5000 });
      console.log('📸 Error screenshot saved.');
    } catch (_) {}
  } finally {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`⏱️  Total time: ${elapsed}s`);
    console.log(`📁 PDFs saved in: ${OUTPUT_DIR}`);
    await browser.close();
  }
}

crawl();
