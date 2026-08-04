import path from "node:path";
import { createWorker } from "tesseract.js";
import { PDFParse } from "pdf-parse";
import type { Screenshot } from "pdf-parse";

// French only for now: tesseract.js resolves traineddata from a single
// local directory per language (see docs/budget-tracking §12), and the
// npm-published data packages (@tesseract.js-data/<lang>) each unpack to
// their own directory — combining fra+eng would need a build step copying
// both into one shared folder. Village by CA's invoices are French, so
// this is a scoping choice, not an oversight; see the analysis doc for
// how to extend it.
const LANG = "fra";
const LANG_PATH = path.join(process.cwd(), "node_modules/@tesseract.js-data", LANG, "4.0.0");

// Caps worst-case latency on a large multi-page scan — OCR runs ~1-3s/page.
const MAX_OCR_PAGES = 5;

export type OcrResult = {
  text: string;
  /** Tesseract's own mean word confidence (0-1), independent of the regex parser's confidence. */
  confidence: number;
  pagesProcessed: number;
  totalPages: number;
};

/**
 * Renders the first pages of a (presumably scanned) PDF to images and runs
 * local OCR (tesseract.js, no network access, no cloud service) on each.
 * See docs/budget-tracking §11 for the accuracy trade-off versus a paid
 * cloud OCR provider.
 */
export async function recognizeScannedPdf(buffer: Buffer): Promise<OcrResult> {
  const parser = new PDFParse({ data: buffer });
  let pages: Screenshot[];
  let totalPages: number;
  try {
    const info = await parser.getInfo();
    totalPages = info.total ?? 1;
    const shot = await parser.getScreenshot({ first: Math.min(MAX_OCR_PAGES, totalPages) });
    pages = shot.pages;
  } finally {
    await parser.destroy();
  }

  if (pages.length === 0) {
    return { text: "", confidence: 0, pagesProcessed: 0, totalPages };
  }

  // cacheMethod "none": langPath already reads straight from the local npm
  // package on every call, so there's nothing worth caching — and Tesseract's
  // default cache would otherwise write a decompressed `fra.traineddata`
  // (~14MB) into the current working directory (the repo root in `next dev`).
  const worker = await createWorker(LANG, 1, { langPath: LANG_PATH, cacheMethod: "none" });
  try {
    const texts: string[] = [];
    const confidences: number[] = [];
    for (const page of pages) {
      const result = await worker.recognize(Buffer.from(page.data));
      texts.push(result.data.text);
      confidences.push(result.data.confidence);
    }
    return {
      text: texts.join("\n\n"),
      confidence: confidences.reduce((a, b) => a + b, 0) / confidences.length / 100,
      pagesProcessed: pages.length,
      totalPages,
    };
  } finally {
    await worker.terminate();
  }
}
