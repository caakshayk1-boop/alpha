import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const env = { ...process.env, RENEWLY_WEB_BASE_PATH: '/app', EXPO_NO_TELEMETRY: '1', NEXT_TELEMETRY_DISABLED: '1' };
// Public review is local-only, even on a machine with cloud credentials configured.
for (const key of Object.keys(env)) if (key.startsWith('EXPO_PUBLIC_')) delete env[key];
env.EXPO_NO_DOTENV = '1';
for (const command of ['build:web', 'build:mobile-web']) execFileSync('npm', ['run', command], { stdio: 'inherit', env });
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('apps/web/out', 'dist', { recursive: true });
cpSync('apps/mobile/dist', 'dist/app', { recursive: true });
writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log('Review build assembled: landing + Expo notebook at /app/.');

for (const size of [192, 512, 180]) cpSync(`apps/mobile/assets/icon-${size}.png`, `dist/app/icon-${size}.png`);
writeFileSync('dist/app/manifest.webmanifest', JSON.stringify({ name: 'Renewly', short_name: 'Renewly', id: '/app/', start_url: '/app/', scope: '/app/', display: 'standalone', background_color: '#F5F3EB', theme_color: '#246045', icons: [192, 512].map(size => ({ src: `/app/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })) }));
const html = readFileSync('dist/app/index.html', 'utf8').replace('</head>', '<meta name="theme-color" content="#246045"><link rel="manifest" href="/app/manifest.webmanifest"><link rel="apple-touch-icon" href="/app/icon-180.png"><style>:focus-visible{outline:3px solid #246045;outline-offset:3px}body{background:#F5F3EB}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}}</style></head>').replace(/<title>.*?<\/title>/, '<title>Renewly — your notebook</title>');
writeFileSync('dist/app/index.html', html);
