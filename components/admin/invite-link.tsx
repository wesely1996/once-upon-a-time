"use client";

import { useState, useTransition } from "react";
import { newInviteLink } from "@/app/admin/writers/actions";

/**
 * The admin's invite link for new writers: shown, copied, and replaced in
 * place. Replacing it makes the old link stop working at once.
 */
export function InviteLink({ initialUrl }: { initialUrl: string }) {
  const [url, setUrl] = useState(initialUrl);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          readOnly
          value={url}
          aria-label="Invite link for new writers"
          onFocus={(event) => event.currentTarget.select()}
          className="min-w-0 flex-1 rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
        />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setMessage("Invite link copied.");
          }}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg hover:opacity-90"
        >
          Copy link
        </button>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const path = await newInviteLink();
            setUrl(new URL(path, window.location.origin).toString());
            setMessage("Here’s a new invite link. The old one no longer works.");
          })
        }
        className="mt-3 text-sm text-muted underline underline-offset-4 hover:text-rubric disabled:opacity-60"
      >
        {pending ? "Making a new link…" : "Make a new link (the old one stops working)"}
      </button>
      {/* A polite live region, not role="status": the page's own status message stays the only one. */}
      <p aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm text-accent">
        {message}
      </p>
    </div>
  );
}
