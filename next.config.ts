import type { NextConfig } from 'next';

const config: NextConfig = {
    poweredByHeader: false,
    serverExternalPackages: ['@libsql/client'],
    // The project folder, so a lockfile further up the disk is never picked up.
    turbopack: { root: import.meta.dirname },
    headers: async () => [{
        source: '/(.*)',
        headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
            { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        ],
    }],
};

export default config;
