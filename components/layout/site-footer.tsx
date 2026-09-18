import Link from "next/link";
import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-sm text-muted sm:flex-row sm:items-baseline sm:justify-between sm:px-6">
        <p>
          <span className="font-display text-base text-ink">{siteConfig.name}</span>
          <span className="ml-2">{siteConfig.description}</span>
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <Link href="/stories" className="hover:text-accent">
              Library
            </Link>
          </li>
          <li>
            <Link href="/map" className="hover:text-accent">
              Map
            </Link>
          </li>
          <li>
            <Link href="/timeline" className="hover:text-accent">
              Timeline
            </Link>
          </li>
          <li>
            <Link href="/settings" className="hover:text-accent">
              Reading settings
            </Link>
          </li>
          <li>
            <a href="/feed.xml" className="hover:text-accent">
              RSS feed
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
