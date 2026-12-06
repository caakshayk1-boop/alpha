import type { NextConfig } from 'next';
const config: NextConfig = { output: 'export', trailingSlash: true, transpilePackages: ['@renewly/domain'], poweredByHeader: false };
export default config;
