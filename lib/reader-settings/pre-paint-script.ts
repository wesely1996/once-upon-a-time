import { allowedReaderValues } from "./dom";
import { READER_SETTINGS_STORAGE_KEY } from "./options";
import { defaultReaderSettings } from "./schema";

/**
 * Inline script for <head>. Runs before first paint and mirrors
 * sanitizeReaderSettings + applyReaderSettings (dom.ts) so the right theme
 * and type settings are on <html> before anything renders: no flash, and
 * pages stay fully static. Covered by pre-paint-script.test.ts.
 */
export const prePaintScript = `(function(){try{
var d=document.documentElement,s={};
try{s=JSON.parse(localStorage.getItem(${JSON.stringify(READER_SETTINGS_STORAGE_KEY)})||"{}")||{}}catch(e){}
var A=${JSON.stringify(allowedReaderValues)},D=${JSON.stringify(defaultReaderSettings)};
function p(k){return A[k].indexOf(s[k])>-1?s[k]:D[k]}
var t=p("theme");if(t==="system"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"night":"paper"}
d.dataset.theme=t;d.dataset.font=p("fontId");d.dataset.size=String(p("fontSize"));
d.dataset.leading=p("lineHeight");d.dataset.margins=p("margins");d.dataset.align=p("textAlign");
d.style.colorScheme=t==="night"?"dark":"light";
}catch(e){}})();`;
