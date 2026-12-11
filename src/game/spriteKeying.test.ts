import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOutExteriorWhiteRgba } from './spriteKeying';

function createBlankWhiteImage(w: number, h: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = 255;
    buf[i * 4 + 1] = 255;
    buf[i * 4 + 2] = 255;
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

function setPixel(
  buf: Uint8ClampedArray,
  w: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  const off = (y * w + x) * 4;
  buf[off] = r;
  buf[off + 1] = g;
  buf[off + 2] = b;
  buf[off + 3] = a;
}

test('keyOutExteriorWhiteRgba removes exterior white while keeping interior white buttons opaque', () => {
  const w = 12;
  const h = 12;
  const rgba = createBlankWhiteImage(w, h);

  // Draw a solid red square from (3,3) to (8,8) with a pure white button at (5,5)-(6,6)
  for (let y = 3; y <= 8; y++) {
    for (let x = 3; x <= 8; x++) {
      const isWhiteButton = (x === 5 || x === 6) && (y === 5 || y === 6);
      if (isWhiteButton) {
        setPixel(rgba, w, x, y, 255, 255, 255, 255);
      } else {
        setPixel(rgba, w, x, y, 200, 35, 51, 255);
      }
    }
  }

  const bounds = keyOutExteriorWhiteRgba(rgba, w, h);

  // Outer corners must be transparent
  assert.equal(rgba[3], 0);
  assert.equal(rgba[(11 * w + 11) * 4 + 3], 0);

  // Interior pure white button must remain 100% opaque
  assert.equal(rgba[(5 * w + 5) * 4 + 3], 255);
  assert.equal(rgba[(6 * w + 6) * 4 + 3], 255);

  // Tight bounds should match the red box exactly
  assert.equal(bounds.minX, 3);
  assert.equal(bounds.maxX, 8);
  assert.equal(bounds.minY, 3);
  assert.equal(bounds.maxY, 8);
  assert.equal(bounds.width, 6);
  assert.equal(bounds.height, 6);
});

test('keyOutExteriorWhiteRgba clears light gray floor shadow in bottom strip', () => {
  const w = 20;
  const h = 20;
  const rgba = createBlankWhiteImage(w, h);

  // Character body in upper-middle
  for (let y = 4; y <= 14; y++) {
    for (let x = 7; x <= 12; x++) {
      setPixel(rgba, w, x, y, 30, 45, 70, 255);
    }
  }
  // Faint light-gray ground shadow at y=19
  for (let x = 6; x <= 13; x++) {
    setPixel(rgba, w, x, 19, 212, 212, 212, 255);
  }

  const bounds = keyOutExteriorWhiteRgba(rgba, w, h);

  // Floor shadow removed
  assert.equal(rgba[(19 * w + 10) * 4 + 3], 0);
  // Character bounds stay tightly cropped around y=4..14
  assert.equal(bounds.minY, 4);
  assert.equal(bounds.maxY, 14);
});
