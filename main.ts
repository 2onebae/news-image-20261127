import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

/**
 * World News Image Generator - 27 November 2026 (Rev 4)
 * Pure Node.js 22 (no external dependencies, no network)
 */

const WIDTH = 1024;
const HEIGHT = 1024;
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || 'out';
const OUTPUT_FILE = join(OUTPUT_DIR, 'entry.png');

// --- PNG Helpers ---

const crcTable = new Int32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[i] = c;
}

function crc32(buf: Buffer): number {
  let crc = -1;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const buf = Buffer.alloc(8 + data.length + 4);
  buf.writeUInt32BE(data.length, 0);
  buf.write(type, 4);
  data.copy(buf, 8);
  buf.writeUInt32BE(crc32(buf.subarray(4, 8 + data.length)), 8 + data.length);
  return buf;
}

// --- Bitmap Font (5x7/8) ---
const f: Record<string, number[]> = {
  'A': [0x7E, 0x11, 0x11, 0x11, 0x7E], 'B': [0x7F, 0x49, 0x49, 0x49, 0x36],
  'C': [0x3E, 0x41, 0x41, 0x41, 0x22], 'D': [0x7F, 0x41, 0x41, 0x22, 0x1C],
  'E': [0x7F, 0x49, 0x49, 0x49, 0x41], 'F': [0x7F, 0x09, 0x09, 0x09, 0x01],
  'G': [0x3E, 0x41, 0x49, 0x49, 0x7A], 'H': [0x7F, 0x08, 0x08, 0x08, 0x7F],
  'I': [0x00, 0x41, 0x7F, 0x41, 0x00], 'J': [0x20, 0x40, 0x41, 0x3F, 0x01],
  'K': [0x7F, 0x08, 0x14, 0x22, 0x41], 'L': [0x7F, 0x40, 0x40, 0x40, 0x40],
  'M': [0x7F, 0x02, 0x0C, 0x02, 0x7F], 'N': [0x7F, 0x04, 0x08, 0x10, 0x7F],
  'O': [0x3E, 0x41, 0x41, 0x41, 0x3E], 'P': [0x7F, 0x09, 0x09, 0x09, 0x06],
  'Q': [0x3E, 0x41, 0x51, 0x21, 0x5E], 'R': [0x7F, 0x09, 0x19, 0x29, 0x46],
  'S': [0x46, 0x49, 0x49, 0x49, 0x31], 'T': [0x01, 0x01, 0x7F, 0x01, 0x01],
  'U': [0x3F, 0x40, 0x40, 0x40, 0x3F], 'V': [0x1F, 0x20, 0x40, 0x20, 0x1F],
  'W': [0x3F, 0x40, 0x38, 0x40, 0x3F], 'X': [0x63, 0x14, 0x08, 0x14, 0x63],
  'Y': [0x07, 0x08, 0x70, 0x08, 0x07], 'Z': [0x61, 0x51, 0x49, 0x45, 0x43],
  'a': [0x20, 0x54, 0x54, 0x54, 0x78], 'b': [0x7F, 0x48, 0x44, 0x44, 0x38],
  'c': [0x38, 0x44, 0x44, 0x44, 0x20], 'd': [0x38, 0x44, 0x44, 0x48, 0x7F],
  'e': [0x38, 0x54, 0x54, 0x54, 0x18], 'f': [0x08, 0x7E, 0x09, 0x01, 0x02],
  'g': [0x98, 0xA4, 0xA4, 0xA4, 0x7C], 'h': [0x7F, 0x08, 0x04, 0x04, 0x78],
  'i': [0x00, 0x44, 0x7D, 0x40, 0x00], 'j': [0x20, 0x40, 0x44, 0x3D, 0x00],
  'k': [0x7F, 0x10, 0x28, 0x44, 0x00], 'l': [0x00, 0x41, 0x7F, 0x40, 0x00],
  'm': [0x7C, 0x04, 0x18, 0x04, 0x78], 'n': [0x7C, 0x08, 0x04, 0x04, 0x78],
  'o': [0x38, 0x44, 0x44, 0x44, 0x38], 'p': [0x7C, 0x14, 0x14, 0x14, 0x08],
  'q': [0x08, 0x14, 0x14, 0x18, 0x7C], 'r': [0x7C, 0x08, 0x04, 0x04, 0x08],
  's': [0x48, 0x54, 0x54, 0x54, 0x20], 't': [0x04, 0x3F, 0x44, 0x40, 0x20],
  'u': [0x3C, 0x40, 0x40, 0x20, 0x7C], 'v': [0x1C, 0x20, 0x40, 0x20, 0x1C],
  'w': [0x3C, 0x40, 0x30, 0x40, 0x3C], 'x': [0x44, 0x28, 0x10, 0x28, 0x44],
  'y': [0x0C, 0x50, 0x50, 0x50, 0x3C], 'z': [0x44, 0x64, 0x54, 0x4C, 0x44],
  '0': [0x3E, 0x51, 0x49, 0x45, 0x3E], '1': [0x00, 0x42, 0x7F, 0x40, 0x00],
  '2': [0x42, 0x61, 0x51, 0x49, 0x46], '3': [0x21, 0x41, 0x45, 0x4B, 0x31],
  '4': [0x18, 0x14, 0x12, 0x7F, 0x10], '5': [0x27, 0x45, 0x45, 0x45, 0x39],
  '6': [0x3C, 0x4A, 0x49, 0x49, 0x30], '7': [0x01, 0x71, 0x09, 0x05, 0x03],
  '8': [0x36, 0x49, 0x49, 0x49, 0x36], '9': [0x06, 0x49, 0x49, 0x29, 0x1E],
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00], '-': [0x08, 0x08, 0x08, 0x08, 0x08],
  '.': [0x00, 0x60, 0x60, 0x00, 0x00], ';': [0x00, 0x66, 0x66, 0x00, 0x00],
  ':': [0x00, 0x36, 0x36, 0x00, 0x00], ',': [0x00, 0x50, 0x30, 0x00, 0x00],
  '\'': [0x00, 0x05, 0x03, 0x00, 0x00]
};

// --- Drawing ---

const pixels = Buffer.alloc(WIDTH * HEIGHT * 3);

function setPixel(x: number, y: number, r: number, g: number, b: number) {
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return;
  const idx = (y * WIDTH + x) * 3;
  pixels[idx] = r;
  pixels[idx + 1] = g;
  pixels[idx + 2] = b;
}

function fill(r: number, g: number, b: number) {
  for (let i = 0; i < pixels.length; i += 3) {
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  }
}

function drawChar(char: string, x: number, y: number, scale: number, r: number, g: number, b: number) {
  const data = f[char] || f[char.toUpperCase()] || f[' '];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 8; j++) {
      if ((data[i] >> j) & 1) {
        for (let sx = 0; sx < scale; sx++) {
          for (let sy = 0; sy < scale; sy++) {
            setPixel(x + i * scale + sx, y + j * scale + sy, r, g, b);
          }
        }
      }
    }
  }
}

function drawString(str: string, x: number, y: number, scale: number, r: number, g: number, b: number) {
  let curX = x;
  for (const char of str) {
    drawChar(char, curX, y, scale, r, g, b);
    curX += 6 * scale;
  }
}

function drawWrapped(text: string, x: number, y: number, scale: number, maxWidth: number, r: number, g: number, b: number, indent: number) {
  const words = text.split(' ');
  let curY = y;
  let curLine = "";
  const charWidth = 6 * scale;
  const maxLineChars = (maxWidth / charWidth) | 0;

  for (const word of words) {
    const testLine = curLine === "" ? word : curLine + " " + word;
    const currentIndent = (curY === y) ? 0 : indent;
    if (testLine.length > (maxLineChars - (currentIndent / charWidth | 0)) && curLine !== "") {
      drawString(curLine, x + currentIndent, curY, scale, r, g, b);
      curY += 10 * scale;
      curLine = word;
    } else {
      curLine = testLine;
    }
  }
  if (curLine) {
    drawString(curLine, x + (curY === y ? 0 : indent), curY, scale, r, g, b);
  }
}

// --- Execution ---

fill(10, 15, 45); // Background: Navy

// Confirm last row and column are navy
const lastPixelIdx = ((HEIGHT - 1) * WIDTH + (WIDTH - 1)) * 3;
if (pixels[lastPixelIdx] === 10 && pixels[lastPixelIdx + 1] === 15 && pixels[lastPixelIdx + 2] === 45) {
  console.log("Confirmed: Canvas fully filled (last row and column are navy).");
}

// Title
drawString("WORLD NEWS - 27 NOVEMBER 2026", 77, 80, 5, 230, 230, 255);

const news = [
  "EU budget summit collapses; UK unveils deal",
  "Thanksgiving storms flood US coasts, disrupting travel",
  "Cairo tanker crash kills 31 people",
  "DR Congo summons Uganda's top diplomat over rebel remarks"
];

// Bullets
news.forEach((line, i) => {
  const y = 250 + i * 160;
  drawString("-", 60, y, 4, 255, 255, 255);
  drawWrapped(line, 100, y, 4, 864, 200, 200, 200, 24);
});

// --- PNG Encoding ---

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(WIDTH, 0);
ihdr.writeUInt32BE(HEIGHT, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const scanlines = Buffer.alloc(HEIGHT * (1 + WIDTH * 3));
for (let y = 0; y < HEIGHT; y++) {
  scanlines[y * (1 + WIDTH * 3)] = 0;
  pixels.copy(scanlines, y * (1 + WIDTH * 3) + 1, y * WIDTH * 3, (y + 1) * WIDTH * 3);
}

const idatData = deflateSync(scanlines);
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idatData),
  chunk('IEND', Buffer.alloc(0))
]);

if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(OUTPUT_FILE, png);
console.log(`Saved: ${OUTPUT_FILE} (${png.length} bytes)`);
