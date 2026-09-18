import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Keep the storage backend swappable: app code goes through @/lib/content,
  // never an adapter or the filesystem directly.
  {
    files: ["app/**", "components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "fs", message: "Read content through @/lib/content." },
            { name: "node:fs", message: "Read content through @/lib/content." },
            { name: "fs/promises", message: "Read content through @/lib/content." },
            { name: "node:fs/promises", message: "Read content through @/lib/content." },
          ],
          patterns: [
            { group: ["@/lib/content/adapters/*"], message: "Import from @/lib/content instead." },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
