import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const CANDIDATE_ICONS = [
  'public/app_icon.png',
  'public/app_icon.webp',
  'public/app_icon.jpg',
  'src/assets/app_icon.png',
  'src/assets/app_icon.webp',
];

const srcIcon = CANDIDATE_ICONS.find((p) => fs.existsSync(p));
if (!srcIcon) {
  console.log('[icon] 새 아이콘 파일 미발견 — 기본 Capacitor 아이콘 유지');
  process.exit(0);
}

console.log(`[icon] 새 아이콘 발견: ${srcIcon} → Android mipmap 일괄 생성 시작`);

const DENSITIES = [
  { dir: 'mipmap-mdpi', launcher: 48, foreground: 108 },
  { dir: 'mipmap-hdpi', launcher: 72, foreground: 162 },
  { dir: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
  { dir: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
  { dir: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
];

const resRoot = path.join('android', 'app', 'src', 'main', 'res');

for (const d of DENSITIES) {
  const outDir = path.join(resRoot, d.dir);
  fs.mkdirSync(outDir, { recursive: true });

  // Remove any conflicting .webp launcher icons if present
  for (const webpName of ['ic_launcher.webp', 'ic_launcher_round.webp']) {
    const wp = path.join(outDir, webpName);
    if (fs.existsSync(wp)) fs.unlinkSync(wp);
  }

  // 1) Legacy square launcher icon (ic_launcher.png)
  await sharp(srcIcon)
    .trim()
    .resize(d.launcher, d.launcher, { fit: 'cover' })
    .png()
    .toFile(path.join(outDir, 'ic_launcher.png'));

  // 2) Circular launcher icon (ic_launcher_round.png)
  const circleMask = Buffer.from(
    `<svg width="${d.launcher}" height="${d.launcher}"><circle cx="${d.launcher / 2}" cy="${d.launcher / 2}" r="${d.launcher / 2}" fill="#fff"/></svg>`,
  );
  await sharp(srcIcon)
    .trim()
    .resize(d.launcher, d.launcher, { fit: 'cover' })
    .composite([{ input: circleMask, blend: 'dest-in' }])
    .png()
    .toFile(path.join(outDir, 'ic_launcher_round.png'));

  // 3) Android 8+ Adaptive Icon foreground (placed cleanly inside 72% safe zone)
  const innerSize = Math.round(d.foreground * 0.72);
  const pad = Math.floor((d.foreground - innerSize) / 2);
  const innerBuf = await sharp(srcIcon)
    .trim()
    .resize(innerSize, innerSize, { fit: 'cover' })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: d.foreground,
      height: d.foreground,
      channels: 4,
      background: { r: 18, g: 21, b: 30, alpha: 0 },
    },
  })
    .composite([{ input: innerBuf, left: pad, top: pad }])
    .png()
    .toFile(path.join(outDir, 'ic_launcher_foreground.png'));
}

// 4) Unify Adaptive Icon background to #12151E dark canvas
const valuesDir = path.join(resRoot, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#12151E</color>\n</resources>\n`,
  'utf8',
);

console.log('[icon] Android 모든 해상도 런처 아이콘 교체 완료');
