import { SAMI_SPRITE_URLS } from '../data/characterAssets';
import { keyOutExteriorWhiteRgba } from './spriteKeying';

export interface SamiSpriteSet {
  standing: HTMLCanvasElement;
  runA: HTMLCanvasElement;
  runB: HTMLCanvasElement;
  jump: HTMLCanvasElement;
}

let cachedSet: SamiSpriteSet | null = null;
let loadingStarted = false;

function processWhiteKeySprite(img: HTMLImageElement): HTMLCanvasElement {
  const maxDim = 420;
  const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round(img.naturalWidth * ratio));
  const h = Math.max(1, Math.round(img.naturalHeight * ratio));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wCtx = work.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return work;

  wCtx.drawImage(img, 0, 0, w, h);
  const imageData = wCtx.getImageData(0, 0, w, h);
  const bounds = keyOutExteriorWhiteRgba(imageData.data, w, h);
  wCtx.putImageData(imageData, 0, 0);

  const cropped = document.createElement('canvas');
  cropped.width = bounds.width;
  cropped.height = bounds.height;
  const cCtx = cropped.getContext('2d');
  if (cCtx) {
    cCtx.drawImage(
      work,
      bounds.minX,
      bounds.minY,
      bounds.width,
      bounds.height,
      0,
      0,
      bounds.width,
      bounds.height,
    );
  }
  return cropped;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

export function ensureSamiSpritesLoaded(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (cachedSet || loadingStarted) return;
  loadingStarted = true;

  Promise.all([
    loadImage(SAMI_SPRITE_URLS.standing),
    loadImage(SAMI_SPRITE_URLS.runA),
    loadImage(SAMI_SPRITE_URLS.runB),
    loadImage(SAMI_SPRITE_URLS.jump),
  ])
    .then(([standingImg, runAImg, runBImg, jumpImg]) => {
      cachedSet = {
        standing: processWhiteKeySprite(standingImg),
        runA: processWhiteKeySprite(runAImg),
        runB: processWhiteKeySprite(runBImg),
        jump: processWhiteKeySprite(jumpImg),
      };
    })
    .catch(() => {
      loadingStarted = false;
    });
}

export function getSamiSpriteSet(): SamiSpriteSet | null {
  if (!cachedSet && !loadingStarted) {
    ensureSamiSpritesLoaded();
  }
  return cachedSet;
}
