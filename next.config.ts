import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3', 'pdfkit', 'xlsx'],
  poweredByHeader: false,
};

export default nextConfig;
