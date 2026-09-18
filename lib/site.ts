export const siteConfig = {
  name: "Once Upon a Time",
  world: "Vermunt",
  description: "Short linked tales from the world of Vermunt.",
} as const;

/**
 * The site's public address, for sitemaps, feeds and social links:
 * NEXT_PUBLIC_SITE_URL if set (e.g. a custom domain), else the Vercel
 * production address, else localhost.
 */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
