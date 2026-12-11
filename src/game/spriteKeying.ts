export interface OpaqueBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface WhiteKeyOptions {
  /** Minimum RGB channel to count as pure exterior white background (default 236). */
  whiteThreshold?: number;
  /** Maximum RGB channel spread (max - min) to count as neutral white/gray (default 18). */
  maxChroma?: number;
  /** Softer threshold applied only in the bottom shadow strip (y >= floorStartRatio * h). */
  floorShadowThreshold?: number;
  floorStartRatio?: number;
}

/**
 * Removes ONLY exterior white/light-gray background pixels connected to the image edges
 * via 4-connected BFS flood-fill. Interior white details (shirt stripes, white buttons,
 * teeth, eye whites, sneaker panels) stay 100% solid and opaque.
 */
export function keyOutExteriorWhiteRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: WhiteKeyOptions = {},
): OpaqueBounds {
  const whiteThreshold = options.whiteThreshold ?? 234;
  const maxChroma = options.maxChroma ?? 18;
  const floorShadowThreshold = options.floorShadowThreshold ?? 202;
  const floorStartY = Math.floor(height * (options.floorStartRatio ?? 0.91));

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const removed = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const isBg = (idx: number): boolean => {
    const off = idx * 4;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];
    const a = rgba[off + 3];
    if (a < 16) return true;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const chroma = maxC - minC;
    if (chroma > maxChroma) return false;
    const y = Math.floor(idx / width);
    const threshold = y >= floorStartY ? floorShadowThreshold : whiteThreshold;
    return minC >= threshold;
  };

  const enqueueIfBg = (x: number, y: number): void => {
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBg(idx)) {
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed BFS from all 4 outer edges
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    if (height > 1) enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    if (width > 1) enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) enqueueIfBg(x - 1, y);
    if (x + 1 < width) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y + 1 < height) enqueueIfBg(x, y + 1);
  }

  // Zero alpha on removed exterior background pixels
  for (let i = 0; i < totalPixels; i++) {
    if (removed[i]) {
      rgba[i * 4 + 3] = 0;
    }
  }

  // 1-pixel anti-aliased edge feathering to eliminate white halo around hair and clothes
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (removed[idx]) continue;
      const touchesBg =
        removed[idx - 1] === 1 ||
        removed[idx + 1] === 1 ||
        removed[idx - width] === 1 ||
        removed[idx + width] === 1;
      if (!touchesBg) continue;

      const off = idx * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const chroma = maxC - minC;
      if (minC >= 198 && chroma <= 26) {
        const factor = Math.max(0, Math.min(1, (242 - minC) / 48));
        rgba[off + 3] = Math.round(rgba[off + 3] * factor);
      }
    }
  }

  return computeOpaqueBounds(rgba, width, height);
}

export function computeOpaqueBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaCutoff = 36,
): OpaqueBounds {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a >= alphaCutoff) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1, width, height };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}
