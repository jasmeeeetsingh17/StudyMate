import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
    ...next,
    ...typescript,
    {
        rules: {
            '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
            // Logging in or out loads a fresh page on purpose, so nothing of the previous student stays in memory.
            '@next/next/no-location-assign-relative-destination': 'off',
        },
    },
    { ignores: ['.next/**', 'next-env.d.ts'] },
];
export default config;
