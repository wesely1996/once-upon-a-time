import Link from "next/link";
import { Suspense } from "react";
import { ReaderSettingsPopover } from "@/components/reader-settings/reader-settings-popover";
import { siteConfig } from "@/lib/site";
import { AccountMenu } from "./account-menu";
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
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:gap-x-7">
          <NavLinks />
          <ReaderSettingsPopover />
          {/* Only this part depends on who is signed in. */}
          <Suspense fallback={<span className="inline-block w-14" aria-hidden />}>
            <AccountMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
