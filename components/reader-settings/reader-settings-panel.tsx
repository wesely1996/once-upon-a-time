"use client";

import { useId } from "react";

import {
  alignOptions,
  fontOptions,
  fontSizes,
  lineHeightOptions,
  marginOptions,
  themeOptions,
} from "@/lib/reader-settings/options";
import type { FontId, ReaderSettings } from "@/lib/reader-settings/schema";
import { resetReaderSettings, updateReaderSettings, useHydrated, useReaderSettings } from "@/lib/reader-settings/store";

const fontFamilies: Record<FontId, string> = {
  literata: "var(--font-literata)",
  "source-serif": "var(--font-source-serif)",
  "eb-garamond": "var(--font-eb-garamond)",
  atkinson: "var(--font-atkinson)",
};

interface ReaderSettingsPanelProps {
  /** Show a live sample paragraph (used on the full settings page). */
  showSample?: boolean;
}

export function ReaderSettingsPanel({ showSample = false }: ReaderSettingsPanelProps) {
  const settings = useReaderSettings();
  // Until hydration the controls show server defaults and can't respond, so a
  // click would be silently undone. Keep them disabled until they're live.
  const hydrated = useHydrated();
  // The panel can render twice on a page (header popover + /settings); scope
  // radio group names so the two never merge into one keyboard group.
  const group = useId();

  return (
    <fieldset disabled={!hydrated} data-hydrated={hydrated} className="min-w-0 space-y-6 disabled:opacity-60">
      <legend className="sr-only">Reading settings</legend>
      <Group legend="Theme">
        <div className="grid grid-cols-4 gap-2">
          {themeOptions.map((option) => (
            <Choice
              key={option.id}
              name={`${group}-theme`}
              checked={settings.theme === option.id}
              onChange={() => updateReaderSettings({ theme: option.id })}
            >
              <span className="flex flex-col items-center gap-1.5 py-1">
                {option.id === "system" ? (
                  <span aria-hidden className="flex h-6 w-6 overflow-hidden rounded-full border border-rule">
                    <span data-theme="paper" className="h-full w-1/2 bg-bg" />
                    <span data-theme="night" className="h-full w-1/2 bg-bg" />
                  </span>
                ) : (
                  <span
                    aria-hidden
                    data-theme={option.id}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-rule bg-bg font-display text-xs text-ink"
                  >
                    a
                  </span>
                )}
                <span className="text-sm">{option.label}</span>
              </span>
            </Choice>
          ))}
        </div>
      </Group>

      <Group legend="Typeface" note="For stories">
        <div className="grid grid-cols-2 gap-2">
          {fontOptions.map((option) => (
            <Choice
              key={option.id}
              name={`${group}-font`}
              checked={settings.fontId === option.id}
              onChange={() => updateReaderSettings({ fontId: option.id })}
            >
              <span className="block px-1 py-1 text-left">
                <span className="block text-lg leading-tight" style={{ fontFamily: fontFamilies[option.id] }}>
                  {option.label}
                </span>
                <span className="block text-xs text-muted">{option.note}</span>
              </span>
            </Choice>
          ))}
        </div>
      </Group>

      <Group legend="Text size">
        <div className="grid grid-cols-6 gap-1">
          {fontSizes.map((px, index) => {
            const step = (index + 1) as ReaderSettings["fontSize"];
            return (
              <Choice
                key={step}
                name={`${group}-size`}
                label={`${px} pixels`}
                checked={settings.fontSize === step}
                onChange={() => updateReaderSettings({ fontSize: step })}
              >
                <span aria-hidden className="flex h-9 items-end justify-center pb-1 font-display leading-none" style={{ fontSize: px * 0.85 }}>
                  A
                </span>
              </Choice>
            );
          })}
        </div>
      </Group>

      <Segmented
        legend="Line spacing"
        name={`${group}-leading`}
        options={lineHeightOptions}
        value={settings.lineHeight}
        onChange={(lineHeight) => updateReaderSettings({ lineHeight })}
      />
      <Segmented
        legend="Margins"
        name={`${group}-margins`}
        options={marginOptions}
        value={settings.margins}
        onChange={(margins) => updateReaderSettings({ margins })}
      />
      <Segmented
        legend="Alignment"
        name={`${group}-align`}
        options={alignOptions}
        value={settings.textAlign}
        onChange={(textAlign) => updateReaderSettings({ textAlign })}
      />

      {showSample && (
        <div className="border-t border-rule pt-6">
          <p className="mb-3 text-sm text-muted">Preview</p>
          <div className="story-body mx-auto max-w-[var(--reading-measure)]">
            <p>
              Every night for eleven hundred years, someone had lit the lamps of Varrow. Tonight, for the first time,
              Ilse Marrow was the only one left to do it.
            </p>
            <p>
              The Lamplighters&rsquo; Guild had gone to the Harbour Council at noon to argue about taxes. By dusk, the
              fog had come in off the Saltcrown sea, thick and yellow as old milk.
            </p>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={resetReaderSettings}
        className="text-sm text-muted underline underline-offset-4 hover:text-accent"
      >
        Reset to defaults
      </button>
    </fieldset>
  );
}

function Group({ legend, note, children }: { legend: string; note?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-baseline justify-between text-sm font-medium">
        {legend}
        {note && <span className="font-normal text-muted">{note}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function Choice({
  name,
  checked,
  onChange,
  label,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`relative block cursor-pointer rounded-md border px-1.5 py-1 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        checked ? "border-accent bg-surface text-ink" : "border-rule text-muted hover:border-muted hover:text-ink"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} aria-label={label} className="sr-only" />
      {children}
    </label>
  );
}

function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Group legend={legend}>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <Choice key={option.id} name={name} checked={value === option.id} onChange={() => onChange(option.id)}>
            <span className="block py-1 text-center text-sm">{option.label}</span>
          </Choice>
        ))}
      </div>
    </Group>
  );
}
