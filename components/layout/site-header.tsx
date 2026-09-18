import Link from "next/link";
import { ReaderSettingsPopover } from "@/components/reader-settings/reader-settings-popover";
import { siteConfig } from "@/lib/site";
import { NavLinks } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="border-b border-rule">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 sm:px-6"
      >
        <Link href="/" className="group flex items-baseline gap-3">
          <span className="font-display text-2xl font-medium tracking-tight group-hover:text-accent">
            {siteConfig.name}
          </span>
          <span className="hidden font-display italic text-muted sm:inline">tales of {siteConfig.world}</span>
        </Link>
        <div className="flex items-center gap-5 sm:gap-7">
          <NavLinks />
          <ReaderSettingsPopover />
        </div>
      </nav>
    </header>
  );
}
