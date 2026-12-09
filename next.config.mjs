// CSP disusun dari host yang benar-benar dimuat browser (hasil grep kode):
// Google Fonts (app/layout.tsx), Supabase REST/Auth + realtime (klien browser
// di lib/supabase/client.ts). graph.facebook.com hanya dipanggil dari server
// (meta-sync, CAPI), jadi tidak masuk connect-src. 'unsafe-inline' di
// script-src dibutuhkan bootstrap inline Next 14; tanpa nonce, sengaja.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: csp },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  // Untuk deploy di VPS: menghasilkan .next/standalone berisi server minimal
  // beserta hanya dependensi yang benar-benar dipakai, jadi host tujuan tidak
  // perlu node_modules lengkap. VPS Hermes sudah build dengan opsi ini —
  // menaruhnya di sini supaya repo dan host tidak lagi berbeda diam-diam.
  //
  // Vercel tidak memerlukannya dan mengabaikannya; build di sana tetap jalan
  // (diverifikasi dengan `npm run build` setelah perubahan ini).
  output: "standalone",
};

export default nextConfig;
