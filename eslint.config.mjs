import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Deliberate: site pages link with plain <a> (full page loads), as the approved HTML site did.
      // Each page ships only its own approved stylesheet (they share class names like .hero and .h2),
      // and the ink page transition is designed to run across page loads (lib/transition.ts).
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "parity-report/**", "smoke-report/**"] },
];

export default config;
