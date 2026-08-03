import { PDFParse } from "pdf-parse";

/** Minimum extracted-text length below which a PDF is treated as scanned (no native text layer). */
export const MIN_NATIVE_TEXT_LENGTH = 40;

export type ExtractionResult = {
  text: string;
  numPages: number;
  /** True when the extracted text is too short to be a real text layer — likely a scanned PDF. */
  looksScanned: boolean;
};

/**
 * Extracts native text from a PDF buffer (no OCR — see docs/budget-tracking,
 * module 5, for scanned-PDF handling). Throws if the file isn't a valid PDF.
 */
export async function extractNativeText(buffer: Buffer): Promise<ExtractionResult> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const text = result.text
      .split(/\r?\n/)
      .filter((line) => !/^--\s*\d+\s*of\s*\d+\s*--$/i.test(line.trim()))
      .join("\n")
      .trim();

    return {
      text,
      numPages: result.pages?.length ?? 1,
      looksScanned: text.length < MIN_NATIVE_TEXT_LENGTH,
    };
  } finally {
    await parser.destroy();
  }
}
