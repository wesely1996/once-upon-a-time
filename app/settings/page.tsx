import type { Metadata } from "next";
import { ReaderSettingsPanel } from "@/components/reader-settings/reader-settings-panel";

export const metadata: Metadata = {
  title: "Reading settings",
  description: "Choose the theme, typeface, size and spacing you read in.",
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl font-medium">Reading settings</h1>
      <p className="mt-3 max-w-prose text-muted">
        Set up the page the way you like to read. Changes apply straight away and are saved on this device.
      </p>
      <div className="mt-10">
        <ReaderSettingsPanel showSample />
      </div>
    </div>
  );
}
