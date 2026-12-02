import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const PAGES_DIR = path.join(ROOT_DIR, 'public', 'images', 'pages');
const AMBIENCE_DIR = path.join(ROOT_DIR, 'public', 'images', 'ambience');
const MENU_DIR = path.join(ROOT_DIR, 'public', 'images', 'menu');
const LOCAL_MENU_PDF = path.join(ROOT_DIR, 'public', 'assets', 'aistudio', 'BUKU_MENU_LIB_BARU-4_fdaaac10.pdf');

const DRIVE_PAGES = [
  { page: 1, file: 'page-01.jpg', id: '17PykDXCV0vNpPRxxUvsIuRK-PnpwUZKh' },
  { page: 2, file: 'page-02.jpg', id: '1HojFfMGHI19f9rhk8TC9LP_BosuFpe2m' },
  { page: 3, file: 'page-03.jpg', id: '1H7VT3QjrsaZ8PW_66suaZf7gzDIi4UvA' },
  { page: 4, file: 'page-04.jpg', id: '1dFbJgVLm4v6NMm7mFpJ99H_OUkCrUwA2' },
  { page: 5, file: 'page-05.jpg', id: '1Ze-K8QA5E_MSTQFJ94TMaeq7knU-8jgq' },
  { page: 6, file: 'page-06.jpg', id: '1RAFZk7uC-YX56buJNkR-gCVyBRmMTdLS' },
  { page: 7, file: 'page-07.jpg', id: '1ScqdDkVg7agEVU8BRUTDGE9CGZefzGCl' },
  { page: 8, file: 'page-08.jpg', id: '1FuCfEDxoqoy4UZywUUM0bCRU_SbmmMhr' },
  { page: 9, file: 'page-09.jpg', id: '19eWJh8J6Mx9DrGXKEv3ojKmqw8Cv9pscK' },
  { page: 10, file: 'page-10.jpg', id: '1DktSd0Ya2cdhMgvCheBulCXfm8DOZvkl' },
  { page: 11, file: 'page-11.jpg', id: '1u8kx-hrU8BkSSAOJiweHs3Ok6XpyoLCU' },
  { page: 12, file: 'page-12.jpg', id: '1-Ni5joidFYURo5SU0nmd_kKjwwlUILDT' },
  { page: 13, file: 'page-13.jpg', id: '1JckqRDe8GFtTFOmb41K6y9lFPgC_QCng' },
  { page: 14, file: 'page-14.jpg', id: '12ZnnXyOGYp864EAlQkM4Xra5PWMr5g6F' },
  { page: 15, file: 'page-15.jpg', id: '19eWJh8J6Mx9DrGXKEv3ojKmqw8Cv9pscK' },
  { page: 16, file: 'page-16.jpg', id: '1nz_7tvxpMU6kGEutwv5IAGCqxcPnOF9M' },
  { page: 17, file: 'page-17.jpg', id: '1IWxWjWeXp_toC-SE-xy58QglTZl_hSD1' },
  { page: 18, file: 'page-18.jpg', id: '17QzdFBYLAaPBtIi38jYuvO86Aeq5AnOR' },
  { page: 19, file: 'page-19.jpg', id: '1odnjgTbXfF7qkfkh02nXqV3Box239bdg' },
];

const AMBIENCE_COPIES = [
  { from: 'page-01.jpg', to: 'hero-bar.jpg' },
  { from: 'page-02.jpg', to: 'dining-room.jpg' },
  { from: 'page-03.jpg', to: 'chopsticks-cobalt.jpg' },
  { from: 'page-04.jpg', to: 'ramen-flatlay.jpg' },
  { from: 'page-08.jpg', to: 'yakitori-grill.jpg' },
  { from: 'page-09.jpg', to: 'small-plates-bench.jpg' },
  { from: 'page-14.jpg', to: 'sushi-table.jpg' },
  { from: 'page-16.jpg', to: 'dessert-cobalt.jpg' },
  { from: 'page-17.jpg', to: 'drinks-table.jpg' },
];

async function tryDownloadDriveFile(fileId) {
  const initialUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
  const res = await fetch(initialUrl, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LIBMenuFetcher/1.0)' },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const contentType = res.headers.get('content-type') || '';
  let buffer = Buffer.from(await res.arrayBuffer());

  if (contentType.includes('text/html') || buffer.subarray(0, 15).toString('utf8').includes('<html')) {
    const html = buffer.toString('utf8');
    if (res.url.includes('accounts.google.com') || html.includes('accounts.google.com/ServiceLogin')) {
      throw new Error('Google Drive file requires sign-in (not publicly shared)');
    }
    const actionMatch = html.match(/action="([^"]+)"/);
    const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/);
    const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/);
    if (confirmMatch) {
      const base = actionMatch
        ? actionMatch[1].replace(/&amp;/g, '&')
        : 'https://drive.usercontent.google.com/download';
      const sep = base.includes('?') ? '&' : '?';
      const confirmUrl = `${base}${sep}id=${fileId}&export=download&confirm=${encodeURIComponent(confirmMatch[1])}${uuidMatch ? `&uuid=${encodeURIComponent(uuidMatch[1])}` : ''}`;
      const res2 = await fetch(confirmUrl, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LIBMenuFetcher/1.0)' },
      });
      if (!res2.ok) throw new Error(`HTTP ${res2.status}`);
      buffer = Buffer.from(await res2.arrayBuffer());
    } else {
      throw new Error('HTML response instead of image');
    }
  }

  const img = sharp(buffer);
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error('Invalid image');
  return { buffer, meta };
}

/**
 * Pure Node.js JPEG stream extractor from the attached PDF (no pdftoppm/Ghostscript).
 */
async function buildLocalPdfPageExtractor() {
  const buf = await fs.readFile(LOCAL_MENU_PDF);
  const str = buf.toString('latin1');
  const objRegex = /(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g;
  const objs = new Map();
  let m;
  while ((m = objRegex.exec(str)) !== null) {
    objs.set(Number(m[1]), { body: m[2], start: m.index });
  }

  const pagesTree = [...objs.values()].find(
    (o) => /\/Type\s*\/Pages\b/.test(o.body) && /\/Kids\s*\[/.test(o.body)
  );
  const kidsBody = pagesTree.body.match(/\/Kids\s*\[([^\]]+)\]/)[1];
  const pageIds = [...kidsBody.matchAll(/(\d+)\s+0\s+R/g)].map((x) => Number(x[1]));

  return async function extractPageJpeg(pageNumber) {
    const pid = pageIds[pageNumber - 1];
    const pObj = objs.get(pid);
    const resId = Number(pObj.body.match(/\/Resources\s+(\d+)\s+0\s+R/)[1]);
    const resObj = objs.get(resId);
    const refs = [...resObj.body.matchAll(/(\d+)\s+0\s+R/g)].map((x) => Number(x[1]));

    // Pick the primary full-page DCTDecode JPEG XObject (highest pixel area)
    let bestJpg = null;
    let bestArea = 0;
    for (const refId of refs) {
      const obj = objs.get(refId);
      if (!obj || !/\/DCTDecode/.test(obj.body)) continue;
      const w = Number(obj.body.match(/\/Width\s+(\d+)/)?.[1] || 0);
      const h = Number(obj.body.match(/\/Height\s+(\d+)/)?.[1] || 0);
      const streamOffset = obj.body.indexOf('stream');
      if (streamOffset === -1) continue;
      const absStart = obj.start + obj.body.indexOf(obj.body) + streamOffset;
      const soi = buf.indexOf(Buffer.from([0xff, 0xd8, 0xff]), absStart);
      const endstream = buf.indexOf(Buffer.from('endstream'), soi);
      if (soi === -1 || endstream === -1) continue;
      const chunk = buf.subarray(soi, endstream);
      const eoi = chunk.lastIndexOf(Buffer.from([0xff, 0xd9]));
      if (eoi === -1) continue;
      const jpgBuf = chunk.subarray(0, eoi + 2);
      if (w * h > bestArea) {
        bestArea = w * h;
        bestJpg = jpgBuf;
      }
    }
    if (!bestJpg) throw new Error(`No embedded JPEG stream found for page ${pageNumber}`);
    const meta = await sharp(bestJpg).metadata();
    return { buffer: bestJpg, meta };
  };
}

async function cropRegion(pageFile, outputSlugFile, box) {
  const srcPath = path.join(PAGES_DIR, pageFile);
  const destPath = path.join(MENU_DIR, outputSlugFile);
  const meta = await sharp(srcPath).metadata();
  const w = meta.width;
  const h = meta.height;

  const left = Math.max(0, Math.round(box.x * w));
  const top = Math.max(0, Math.round(box.y * h));
  const width = Math.min(w - left, Math.max(10, Math.round(box.w * w)));
  const height = Math.min(h - top, Math.max(10, Math.round(box.h * h)));

  await sharp(srcPath)
    .extract({ left, top, width, height })
    .jpeg({ quality: 90 })
    .toFile(destPath);
}

// Calibrated normalized coordinates measured directly from the 1767x2500 page JPEGs
const CROP_MAP = [
  // page-05.jpg: BROTH NOODLE (2x2 grid)
  { page: 'page-05.jpg', out: 'lib-creamy-miso-mian.jpg', box: { x: 0.055, y: 0.320, w: 0.425, h: 0.193 } },
  { page: 'page-05.jpg', out: 'lib-spicy-tang-mian.jpg', box: { x: 0.515, y: 0.320, w: 0.425, h: 0.193 } },
  { page: 'page-05.jpg', out: 'lib-curry-noodle.jpg', box: { x: 0.055, y: 0.630, w: 0.425, h: 0.184 } },
  { page: 'page-05.jpg', out: 'lib-creamy-noodle.jpg', box: { x: 0.515, y: 0.630, w: 0.425, h: 0.184 } },

  // page-06.jpg: DRY NOODLE (3 bowls across middle row)
  { page: 'page-06.jpg', out: 'lib-rou-mian.jpg', box: { x: 0.015, y: 0.365, w: 0.315, h: 0.188 } },
  { page: 'page-06.jpg', out: 'lib-sweet-spicy-ba-mian.jpg', box: { x: 0.335, y: 0.365, w: 0.325, h: 0.185 } },
  { page: 'page-06.jpg', out: 'lib-spicy-ba-mian.jpg', box: { x: 0.67, y: 0.365, w: 0.315, h: 0.185 } },

  // page-07.jpg: DON SERIES (2x2 grid)
  { page: 'page-07.jpg', out: 'enerugi-don.jpg', box: { x: 0.04, y: 0.304, w: 0.40, h: 0.178 } },
  { page: 'page-07.jpg', out: 'supasu-tori-don.jpg', box: { x: 0.52, y: 0.304, w: 0.425, h: 0.178 } },
  { page: 'page-07.jpg', out: 'karai-don.jpg', box: { x: 0.045, y: 0.620, w: 0.425, h: 0.190 } },
  { page: 'page-07.jpg', out: 'hikarunara-don.jpg', box: { x: 0.52, y: 0.620, w: 0.43, h: 0.190 } },

  // page-08.jpg: YAKITORI skewers (strictly inside photo area, zero margin text)
  { page: 'page-08.jpg', out: 'yakitori-skin.jpg', box: { x: 0.525, y: 0.255, w: 0.33, h: 0.195 } },
  { page: 'page-08.jpg', out: 'yakitori-thigh.jpg', box: { x: 0.14, y: 0.315, w: 0.43, h: 0.215 } },
  { page: 'page-08.jpg', out: 'yakitori-keel.jpg', box: { x: 0.16, y: 0.355, w: 0.43, h: 0.22 } },
  { page: 'page-08.jpg', out: 'yakitori-meatball.jpg', box: { x: 0.20, y: 0.415, w: 0.46, h: 0.205 } },
  { page: 'page-08.jpg', out: 'yakitori-wing.jpg', box: { x: 0.12, y: 0.29, w: 0.72, h: 0.33 } },

  // page-10.jpg: SMALL PLATES 1 (2x2 grid)
  { page: 'page-10.jpg', out: 'creamy-jiaozi.jpg', box: { x: 0.04, y: 0.33, w: 0.44, h: 0.163 } },
  { page: 'page-10.jpg', out: 'super-jiaozi.jpg', box: { x: 0.515, y: 0.33, w: 0.44, h: 0.163 } },
  { page: 'page-10.jpg', out: 'karaage.jpg', box: { x: 0.04, y: 0.630, w: 0.44, h: 0.195 } },
  { page: 'page-10.jpg', out: 'fried-nori.jpg', box: { x: 0.515, y: 0.630, w: 0.44, h: 0.195 } },

  // page-11.jpg: SMALL PLATES 2 (3x2 grid)
  { page: 'page-11.jpg', out: 'ebi-furai.jpg', box: { x: 0.025, y: 0.338, w: 0.31, h: 0.165 } },
  { page: 'page-11.jpg', out: 'ebi-tempura.jpg', box: { x: 0.34, y: 0.338, w: 0.315, h: 0.165 } },
  { page: 'page-11.jpg', out: 'cheese-ball.jpg', box: { x: 0.655, y: 0.355, w: 0.33, h: 0.148 } },
  { page: 'page-11.jpg', out: 'miso-soup.jpg', box: { x: 0.03, y: 0.648, w: 0.30, h: 0.172 } },
  { page: 'page-11.jpg', out: 'onion-ring.jpg', box: { x: 0.345, y: 0.648, w: 0.305, h: 0.172 } },
  { page: 'page-11.jpg', out: 'nori-goreng.jpg', box: { x: 0.66, y: 0.648, w: 0.31, h: 0.172 } },

  // page-12.jpg: JAPANESE PLATES 1 (2x2 grid)
  { page: 'page-12.jpg', out: 'chicken-nanban.jpg', box: { x: 0.065, y: 0.315, w: 0.415, h: 0.195 } },
  { page: 'page-12.jpg', out: 'katsu-mentai.jpg', box: { x: 0.52, y: 0.315, w: 0.435, h: 0.195 } },
  { page: 'page-12.jpg', out: 'katsu-curry.jpg', box: { x: 0.065, y: 0.620, w: 0.415, h: 0.195 } },
  { page: 'page-12.jpg', out: 'tonkatsu.jpg', box: { x: 0.52, y: 0.620, w: 0.435, h: 0.195 } },

  // page-13.jpg: JAPANESE PLATES 2 (2x2 grid)
  { page: 'page-13.jpg', out: 'beef-teriyaki.jpg', box: { x: 0.055, y: 0.312, w: 0.425, h: 0.178 } },
  { page: 'page-13.jpg', out: 'beef-yakiniku.jpg', box: { x: 0.52, y: 0.312, w: 0.435, h: 0.178 } },
  { page: 'page-13.jpg', out: 'beef-curry.jpg', box: { x: 0.055, y: 0.620, w: 0.425, h: 0.188 } },
  { page: 'page-13.jpg', out: 'gohan.jpg', box: { x: 0.53, y: 0.620, w: 0.40, h: 0.188 } },

  // page-15.jpg: SUSHI (3 top + 2 bottom)
  { page: 'page-15.jpg', out: 'salmon-mayo-roll.jpg', box: { x: 0.07, y: 0.225, w: 0.27, h: 0.208 } },
  { page: 'page-15.jpg', out: 'kani-mentai-roll.jpg', box: { x: 0.37, y: 0.225, w: 0.27, h: 0.208 } },
  { page: 'page-15.jpg', out: 'spicy-tori-roll.jpg', box: { x: 0.67, y: 0.225, w: 0.27, h: 0.208 } },
  { page: 'page-15.jpg', out: 'spicy-kani-maki.jpg', box: { x: 0.21, y: 0.59, w: 0.285, h: 0.185 } },
  { page: 'page-15.jpg', out: 'salmon-maki.jpg', box: { x: 0.525, y: 0.59, w: 0.285, h: 0.185 } },

  // page-16.jpg: SWEET THINGS (cobalt photo)
  { page: 'page-16.jpg', out: 'lib-milk-pudding.jpg', box: { x: 0.32, y: 0.22, w: 0.66, h: 0.48 } },
  { page: 'page-16.jpg', out: 'es-krim-popsicle.jpg', box: { x: 0.02, y: 0.34, w: 0.64, h: 0.47 } },

  // page-17.jpg: DRINKS (table cutout framed for 4:3 cards)
  { page: 'page-17.jpg', out: 'ocha-tea.jpg', box: { x: 0.60, y: 0.64, w: 0.28, h: 0.23 } },
  { page: 'page-17.jpg', out: 'schweppes.jpg', box: { x: 0.595, y: 0.60, w: 0.24, h: 0.22 } },
  { page: 'page-17.jpg', out: 'milo-og.jpg', box: { x: 0.67, y: 0.60, w: 0.24, h: 0.22 } },
  { page: 'page-17.jpg', out: 'coca-cola.jpg', box: { x: 0.72, y: 0.60, w: 0.23, h: 0.22 } },
  { page: 'page-17.jpg', out: 'yuzu-pilsner.jpg', box: { x: 0.595, y: 0.62, w: 0.355, h: 0.27 } },
  { page: 'page-17.jpg', out: 'motekar.jpg', box: { x: 0.595, y: 0.62, w: 0.355, h: 0.27 } },
];

async function main() {
  await fs.mkdir(PAGES_DIR, { recursive: true });
  await fs.mkdir(AMBIENCE_DIR, { recursive: true });
  await fs.mkdir(MENU_DIR, { recursive: true });

  const onlyCrop = process.argv.includes('--crop-only');
  let extractLocalPage = null;

  if (!onlyCrop) {
    console.log('Fetching 19 menu pages...');
    let driveBlocked = false;
    for (const item of DRIVE_PAGES) {
      const dest = path.join(PAGES_DIR, item.file);
      let result = null;

      if (!driveBlocked) {
        try {
          result = await tryDownloadDriveFile(item.id);
          console.log(`  [Drive] Saved ${item.file} (${result.meta.width}x${result.meta.height})`);
        } catch (err) {
          console.warn(`  [Drive] ${item.file} failed (${err.message}); falling back to embedded JPEG stream in local PDF.`);
          driveBlocked = true;
        }
      }

      if (!result) {
        if (!extractLocalPage) {
          extractLocalPage = await buildLocalPdfPageExtractor();
        }
        result = await extractLocalPage(item.page);
        console.log(`  [Local Stream] Extracted ${item.file} (${result.meta.width}x${result.meta.height})`);
      }

      await sharp(result.buffer).jpeg({ quality: 90 }).toFile(dest);
    }
  }

  console.log('Copying full ambience pages...');
  for (const copy of AMBIENCE_COPIES) {
    await fs.copyFile(path.join(PAGES_DIR, copy.from), path.join(AMBIENCE_DIR, copy.to));
    console.log(`  Copied ${copy.from} -> ambience/${copy.to}`);
  }

  console.log('Cropping individual menu photos...');
  for (const job of CROP_MAP) {
    await cropRegion(job.page, job.out, job.box);
    console.log(`  Cropped ${job.page} -> menu/${job.out}`);
  }

  console.log('Done.');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
