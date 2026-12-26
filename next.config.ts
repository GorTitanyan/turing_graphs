import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serves Firebase's login page from our own domain. Browsers block the storage
  // that Google sign-in by redirect needs when that page is on another domain.
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: "https://turinggraphs.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
};

export default nextConfig;
