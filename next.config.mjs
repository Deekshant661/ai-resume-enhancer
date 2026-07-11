/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Keep server-only parsing/export libs out of the webpack bundle; they
    // rely on Node APIs and dynamic requires that break when bundled.
    serverComponentsExternalPackages: ["pdfjs-dist", "mammoth", "docx", "pdf-lib"],
    // pdfjs sets up a "fake worker" by dynamically importing pdf.worker.mjs at
    // runtime. Next's file tracing can't see that dynamic import, so the file
    // is missing from the serverless bundle on Vercel ("Cannot find module …
    // pdf.worker.mjs"). Force it into the /api/parse function.
    outputFileTracingIncludes: {
      "/api/parse": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
    },
  },
};

export default nextConfig;
