/**
 * Single Prettier config for the whole monorepo (no nested configs).
 * Web / mobile / packages: double quotes, 100 columns.
 * Backend keeps its historical single quotes / 80 columns (override below),
 * which the backend ESLint `prettier/prettier` rule also enforces.
 *
 * @type {import("prettier").Config}
 */
const config = {
  arrowParens: "always",
  printWidth: 100,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  overrides: [
    {
      files: "apps/backend/**",
      options: {
        printWidth: 80,
        singleQuote: true,
      },
    },
  ],
};

export default config;
