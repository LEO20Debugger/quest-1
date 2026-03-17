# Quest 1 - RPA PDF Crawler

Automated browser crawler that searches an address on Cook County Assessor's website and downloads PDF documents locally.

## Target Site
[Cook County Assessor - Address Search](https://www.cookcountyassessor.com/address-search)

## Setup

```bash
npm install
npm run install-browsers
```

## Run

```bash
npm run crawl
```

## What it does

1. Opens a visible browser window (Playwright Chromium)
2. Navigates to Cook County Assessor address search
3. Types the hardcoded address: `118 N Clark St, Chicago, IL`
4. Submits the search
5. Finds all PDF links on the results page
6. Downloads and saves them to `downloaded-pdfs/`
7. Reports total time taken

## Performance Target
- Goal: ≤ 16 seconds
- Stretch goal: ≤ 8 seconds

## Output
PDFs are saved in the `downloaded-pdfs/` folder.
