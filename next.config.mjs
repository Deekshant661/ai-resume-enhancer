/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== "production";

// CSP ships as Report-Only first (violations are logged in the browser console,
// nothing is blocked). 'unsafe-inline' for script is needed until nonces are
// added (nonces would make every page dynamic); style needs it because Sonner,
// Radix and dnd-kit set inline style attributes. Tighten after a clean run.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];

const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Keep server-only parsing/export libs out of the bundle; they rely on Node
  // APIs and dynamic requires that break when bundled.
  serverExternalPackages: ["pdfjs-dist", "mammoth", "docx", "pdf-lib"],
  // pdfjs sets up a "fake worker" by dynamically importing pdf.worker.mjs at
  // runtime. File tracing can't see that dynamic import, so the file is missing
  // from the serverless bundle on Vercel ("Cannot find module … pdf.worker.mjs").
  // Force it into the /api/parse function.
  outputFileTracingIncludes: {
    "/api/parse": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
  },
};

export default nextConfig;
