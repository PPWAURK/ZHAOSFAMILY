/** @type {import('next').NextConfig} */
// Browser source maps are only emitted when CI asks for them (WEB_SOURCEMAPS=1):
// deploy-web.yml uploads them to Sentry and deletes them before the SFTP step,
// so they are never served from the public site.
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: process.env.WEB_SOURCEMAPS === "1",
  output: "export",
  trailingSlash: true,
  transpilePackages: ["@zhao/api", "@zhao/auth", "@zhao/types", "@zhao/utils"],
};

module.exports = nextConfig;
