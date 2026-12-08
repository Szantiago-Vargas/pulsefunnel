/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Treating every client as an HTML-limited bot keeps the full metadata
  // block in the <head> instead of letting Next.js stream it into the body,
  // which simple social scrapers and link unfurlers cannot read. These pages
  // already await their database queries before rendering, so streaming
  // buys no meaningful latency here.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
