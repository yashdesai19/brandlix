// Tailwind runs only where a stylesheet imports it (the admin portal). The public site's CSS has no
// Tailwind directives and passes through unchanged (checked by `npm run parity`).
const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;
