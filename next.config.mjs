/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Keep server-only parsing/export libs out of the webpack bundle; they
    // rely on Node APIs and dynamic requires that break when bundled.
    serverComponentsExternalPackages: ["pdfjs-dist", "mammoth", "docx", "pdf-lib"],
  },
};

export default nextConfig;
