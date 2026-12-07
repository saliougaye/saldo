// Spec 2026-12-07-brand-s-pari.html §04: draws every icon PNG of the phone, the web app and the site
// from `packages/ui/src/brand.ts`. Run `pnpm --filter site brand:assets`, then commit the PNGs.
// Node imports the TypeScript file directly (type stripping), so it stays free of TS-only syntax.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { brandMark } from '../../../packages/ui/src/brand.ts';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const { light, dark } = brandMark.icon;
const WHITE = '#FFFFFF';

/**
 * One square PNG. `mark` is the share of the canvas that the 64-unit mark box takes; `background`
 * is a fill or `null` for a transparent canvas. The cut follows the mark's drawn size in px, except
 * for a favicon: the browser shrinks it to 16 px, so it always takes the small cut.
 */
const assets = [
  // The phone. iOS and Android round the full-bleed square themselves.
  {
    file: 'apps/mobile/assets/icon.png',
    size: 1024,
    mark: 0.58,
    color: light.mark,
    background: light.background,
  },
  {
    file: 'apps/mobile/assets/ios-icon-dark.png',
    size: 1024,
    mark: 0.58,
    color: dark.mark,
    background: null,
  },
  {
    file: 'apps/mobile/assets/ios-icon-tinted.png',
    size: 1024,
    mark: 0.58,
    color: WHITE,
    background: null,
  },
  // Android crops the adaptive foreground to its own shape: keep the mark inside the 66/108 zone.
  {
    file: 'apps/mobile/assets/android-icon-foreground.png',
    size: 1024,
    mark: 0.44,
    color: light.mark,
    background: null,
  },
  {
    file: 'apps/mobile/assets/android-icon-background.png',
    size: 1024,
    mark: 0,
    color: light.mark,
    background: light.background,
  },
  {
    file: 'apps/mobile/assets/android-icon-monochrome.png',
    size: 1024,
    mark: 0.44,
    color: WHITE,
    background: null,
  },
  // The splash paints `page` behind these, so each theme needs its own ink.
  {
    file: 'apps/mobile/assets/splash-icon.png',
    size: 1024,
    mark: 0.7,
    color: light.mark,
    background: null,
  },
  {
    file: 'apps/mobile/assets/splash-icon-dark.png',
    size: 1024,
    mark: 0.7,
    color: dark.mark,
    background: null,
  },
  {
    file: 'apps/mobile/assets/favicon.png',
    size: 48,
    mark: 0.7,
    color: light.mark,
    background: light.background,
    cut: 'small',
  },
  // The web app.
  {
    file: 'apps/web/app/icon.png',
    size: 96,
    mark: 0.62,
    color: light.mark,
    background: light.background,
    cut: 'small',
  },
  {
    file: 'apps/web/app/apple-icon.png',
    size: 180,
    mark: 0.58,
    color: light.mark,
    background: light.background,
  },
  {
    file: 'apps/web/public/icons/icon-192.png',
    size: 192,
    mark: 0.58,
    color: light.mark,
    background: light.background,
  },
  {
    file: 'apps/web/public/icons/icon-512.png',
    size: 512,
    mark: 0.58,
    color: light.mark,
    background: light.background,
  },
  {
    file: 'apps/web/public/icons/icon-maskable-512.png',
    size: 512,
    mark: 0.44,
    color: light.mark,
    background: light.background,
  },
  // The site.
  {
    file: 'apps/site/public/favicon.png',
    size: 96,
    mark: 0.62,
    color: light.mark,
    background: light.background,
    cut: 'small',
  },
  {
    file: 'apps/site/public/apple-touch-icon.png',
    size: 180,
    mark: 0.58,
    color: light.mark,
    background: light.background,
  },
];

function svg({ size, mark, color, background, cut }) {
  const box = Math.round(size * mark);
  const offset = (size - box) / 2;
  const fill =
    background === null ? '' : `<rect width="${size}" height="${size}" fill="${background}"/>`;
  const path =
    box === 0
      ? ''
      : `<svg x="${offset}" y="${offset}" width="${box}" height="${box}" viewBox="${brandMark.viewBox}"><path fill="${color}" d="${brandMark.paths[cut ?? brandMark.cutFor(box)]}"/></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${fill}${path}</svg>`;
}

/**
 * PNG from raw RGBA. A canvas with a background is written as RGB, because iOS rejects an alpha
 * channel in the light app icon; a transparent one keeps RGBA.
 */
function png(size, rgba, opaque) {
  const channels = opaque ? 3 : 4;
  const rows = Buffer.alloc(size * (size * channels + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * channels + 1);
    for (let x = 0; x < size; x++) {
      for (let c = 0; c < channels; c++)
        rows[row + 1 + x * channels + c] = rgba[(y * size + x) * 4 + c];
    }
  }
  const chunk = (type, data) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, opaque ? 2 : 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const asset of assets) {
  // Chromium rasterises the SVG into a canvas; the pixels come back as plain numbers.
  const rgba = await page.evaluate(
    async ({ markup, size }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (context === null) throw new Error('No 2D context');
      context.drawImage(image, 0, 0, size, size);
      return Array.from(context.getImageData(0, 0, size, size).data);
    },
    { markup: svg(asset), size: asset.size },
  );
  writeFileSync(`${repo}${asset.file}`, png(asset.size, rgba, asset.background !== null));
  console.log(asset.file);
}
await browser.close();
