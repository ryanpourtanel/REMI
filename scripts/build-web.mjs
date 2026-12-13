// Build de la version web (PWA) : export Expo puis ajout des balises d'installation dans index.html.
// Usage : node scripts/build-web.mjs   (sortie : dist/)
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

// Sous-chemin d'hébergement (GitHub Pages : REMI_BASE_PATH=/REMI), lu aussi par app.config.js.
const base = (process.env.REMI_BASE_PATH || '').replace(/\/+$/, '');

execSync('npx expo export --platform web --output-dir dist', { stdio: 'inherit' });

const file = 'dist/index.html';
let html = readFileSync(file, 'utf8');

const head = `
    <meta name="description" content="Juste nous deux." />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="referrer" content="no-referrer" />
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Rémi" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="theme-color" content="#FAF5EE" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#120C0D" media="(prefers-color-scheme: dark)" />
    <style>
      html, body { background-color: #FAF5EE; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
      @media (prefers-color-scheme: dark) { html, body { background-color: #120C0D; } }
      input, textarea { font-size: 16px; }
    </style>
`;

html = html
  .replace('<html lang="en">', '<html lang="fr">')
  .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
  .replace('</head>', `${head}</head>`);

if (!html.includes('manifest.webmanifest')) throw new Error('Injection PWA échouée');
writeFileSync(file, html);
// GitHub Pages n'a pas de réécriture d'URL : sa page 404 sert l'app, qui affiche ensuite le bon écran.
copyFileSync(file, 'dist/404.html');
// Pas de traitement Jekyll : sinon le dossier _expo (qui commence par _) serait ignoré.
writeFileSync('dist/.nojekyll', '');
console.log('✓ PWA prête dans dist/');
