#!/usr/bin/env node
/**
 * CSS design-token ratchet guard.
 *
 * FRONTEND_STANDARDS.md (§ Visual & Tokens) says page CSS must use the global
 * tokens from src/shared/styles/tokens.css instead of raw values. This script
 * counts violations in every *.css file under src/ + app/ (tokens.css and
 * globals.css excluded) and fails if any count exceeds its baseline, so the
 * numbers can only go down.
 *
 * When you clean violations up, LOWER the matching BASELINE entry. Never raise.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["src", "app"];
const SKIP_DIRS = new Set(["node_modules", ".next", "out"]);
const SKIP_FILES = new Set(["tokens.css", "globals.css"]);

const RULES = {
  // Token names that must only be declared in tokens.css.
  tokenRedeclaration: {
    baseline: 0,
    re: /^\s*--(?:red(?:-deep|-soft(?:-2)?)?|ink(?:-(?:80|70|60|50|40|20|10|05))?|paper(?:-raised)?|serif|zh-serif|mono|ui-sans|control-border(?:-hover)?)\s*:/gm,
    hint: "Do not redeclare global tokens in a page module; use var(--token).",
  },
  // Fixed px font sizes (use var(--fs-*)). clamp() display sizes are allowed.
  rawFontSize: {
    baseline: 109, // 15/20/24/26/30px etc. not yet on the scale — decide, then lower.
    re: /font-size:\s*\d+(?:\.\d+)?px/g,
    hint: "Use a type-scale token, e.g. font-size: var(--fs-md).",
  },
  rawMonospace: {
    baseline: 0,
    re: /font-family:\s*(?:ui-monospace|monospace)/g,
    hint: "Use font-family: var(--mono).",
  },
};

function* cssFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* cssFiles(join(dir, entry.name));
    } else if (entry.name.endsWith(".css") && !SKIP_FILES.has(entry.name)) {
      yield join(dir, entry.name);
    }
  }
}

const counts = Object.fromEntries(Object.keys(RULES).map((name) => [name, 0]));
for (const dir of DIRS) {
  try {
    for (const file of cssFiles(join(ROOT, dir))) {
      const text = readFileSync(file, "utf8");
      for (const [name, rule] of Object.entries(RULES)) {
        counts[name] += (text.match(rule.re) ?? []).length;
      }
    }
  } catch {
    // directory may not exist in some configurations — ignore
  }
}

let failed = false;
for (const [name, rule] of Object.entries(RULES)) {
  if (counts[name] > rule.baseline) {
    failed = true;
    console.error(
      `✗ CSS token ratchet [${name}]: ${counts[name]} found, baseline ${rule.baseline}. ${rule.hint}`,
    );
  }
}
if (failed) {
  console.error(
    "  If you intentionally removed violations, lower BASELINE in scripts/check-css-tokens.mjs.",
  );
  process.exit(1);
}
console.log(
  `✓ CSS token ratchet: ${Object.entries(counts)
    .map(([name, count]) => `${name} ${count}/${RULES[name].baseline}`)
    .join(", ")}.`,
);
