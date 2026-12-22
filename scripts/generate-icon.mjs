import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 512;
const outDir = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, r) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  const cx = x < rx + r ? rx + r : x > rx + rw - r ? rx + rw - r : x;
  const cy = y < ry + r ? ry + r : y > ry + rh - r ? ry + rh - r : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function blend(dst, r, g, b, a) {
  const inv = 1 - a;
  dst[0] = r * a + dst[0] * inv;
  dst[1] = g * a + dst[1] * inv;
  dst[2] = b * a + dst[2] * inv;
  dst[3] = Math.min(255, dst[3] + a * (255 - dst[3]));
}

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));

for (let y = 0; y < SIZE; y++) {
  const rowOffset = y * (SIZE * 4 + 1);
  raw[rowOffset] = 0; // filter type None
  for (let x = 0; x < SIZE; x++) {
    const px = [0, 0, 0, 0];

    // Background rounded square (dark studio slate)
    if (insideRoundedRect(x, y, 16, 16, 480, 480, 108)) {
      const t = (x + y) / (SIZE * 2);
      const r = 18 + t * 14;
      const g = 22 + t * 16;
      const b = 34 + t * 24;
      px[0] = r; px[1] = g; px[2] = b; px[3] = 255;

      // Subtle inner border glow
      if (!insideRoundedRect(x, y, 24, 24, 464, 464, 102)) {
        blend(px, 245, 180, 75, 0.35);
      }

      // Clapperboard body
      if (insideRoundedRect(x, y, 96, 194, 320, 212, 24)) {
        blend(px, 28, 34, 52, 0.98);
        // Amber border
        if (!insideRoundedRect(x, y, 104, 202, 304, 196, 18)) {
          blend(px, 245, 180, 75, 0.95);
        }
        // Script / book lines inside board
        if (y >= 246 && y <= 258 && x >= 142 && x <= 320) blend(px, 232, 236, 245, 0.85);
        if (y >= 282 && y <= 294 && x >= 142 && x <= 370) blend(px, 160, 174, 198, 0.7);
        if (y >= 318 && y <= 330 && x >= 142 && x <= 290) blend(px, 245, 180, 75, 0.9);
        if (y >= 354 && y <= 366 && x >= 142 && x <= 345) blend(px, 160, 174, 198, 0.55);
      }

      // Tilted clapper top bar
      const dx = x - 96;
      const dy = y - 166;
      const angle = -0.14;
      const rx = dx * Math.cos(angle) - dy * Math.sin(angle);
      const ry = dx * Math.sin(angle) + dy * Math.cos(angle);
      if (rx >= -4 && rx <= 316 && ry >= -26 && ry <= 22) {
        const stripe = Math.floor((rx + ry * 0.9 + 400) / 38) % 2 === 0;
        if (stripe) {
          blend(px, 245, 180, 75, 0.98);
        } else {
          blend(px, 26, 31, 46, 0.98);
        }
      }

      // Small cinema spotlight circle accent
      const dist = Math.hypot(x - 376, y - 340);
      if (dist <= 30) {
        blend(px, 245, 180, 75, 0.95);
        if (dist <= 16) blend(px, 18, 22, 34, 1);
      }
      // Play triangle inside circle
      if (x >= 371 && x <= 387 && Math.abs(y - 340) <= (387 - x) * 0.6) {
        blend(px, 245, 180, 75, 1);
      }
    }

    const i = rowOffset + 1 + x * 4;
    raw[i] = Math.round(px[0]);
    raw[i + 1] = Math.round(px[1]);
    raw[i + 2] = Math.round(px[2]);
    raw[i + 3] = Math.round(px[3]);
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 6;  // RGBA
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const idat = zlib.deflateSync(raw, { level: 9 });
const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const png = Buffer.concat([
  sig,
  pngChunk('IHDR', ihdr),
  pngChunk('IDAT', idat),
  pngChunk('IEND', Buffer.alloc(0)),
]);

const outPath = path.join(outDir, 'icon.png');
fs.writeFileSync(outPath, png);
console.log(`Generated ${outPath} (${png.length} bytes)`);
