import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // PDF invoices are uploaded one at a time as a Server Action call
    // (src/app/budget/import/actions.ts) — bump past the 1MB default.
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  // pdf-parse resolves its pdf.js worker file relative to node_modules at
  // runtime — bundling it breaks that lookup, so it needs plain `require`.
  // tesseract.js (OCR, module 5) has the same kind of Node-native worker/wasm
  // loading and needs the same treatment.
  serverExternalPackages: ["pdf-parse", "tesseract.js", "tesseract.js-core"],
};

export default nextConfig;
