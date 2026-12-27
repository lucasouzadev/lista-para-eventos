import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        // O link é a chave da lista: não deve vazar para outros sites.
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
    { source: "/l/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
  ],
};
export default config;
