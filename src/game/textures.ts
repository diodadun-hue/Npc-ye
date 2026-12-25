import * as THREE from 'three';

export interface LowlandTextureSet {
  groundMap: THREE.Texture;
  bumpMap: THREE.Texture | null;
  dispose: () => void;
}

const SOIL_IMAGE_URL = '/assets/aistudio/images_de151b31.jpeg';

/**
 * Generates a subtle warm terracotta fallback texture displayed briefly
 * while the uploaded soil image finishes decoding.
 */
function createWarmSoilFallback(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#694127';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.2;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(196, 128, 82, 0.28)' : 'rgba(92, 48, 26, 0.26)';
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a grayscale bump canvas from the loaded soil photo so sunlight
 * catches the natural pebbles and grains crisply.
 */
function buildSeamlessSoilMaps(
  img: HTMLImageElement,
  maxAnisotropy: number
): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;

  // Draw crisp square crop of the uploaded soil photo
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const crop = Math.min(srcW, srcH);
  const sx = Math.floor((srcW - crop) * 0.5);
  const sy = Math.floor((srcH - crop) * 0.5);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.filter = 'brightness(0.76) contrast(1.18) saturate(1.12)';
  aCtx.drawImage(img, sx, sy, crop, crop, 0, 0, size, size);
  aCtx.filter = 'none';

  // Subtle brightness/contrast equalization toward edges to reduce visible macro blotching
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.drawImage(albedoCanvas, 0, 0);

  const bImg = bCtx.getImageData(0, 0, size, size);
  const bd = bImg.data;
  for (let i = 0; i < bd.length; i += 4) {
    const lum = Math.round(bd[i] * 0.299 + bd[i + 1] * 0.587 + bd[i + 2] * 0.114);
    bd[i] = lum;
    bd[i + 1] = lum;
    bd[i + 2] = lum;
    bd[i + 3] = 255;
  }
  bCtx.putImageData(bImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.MirroredRepeatWrapping;
  albedo.wrapT = THREE.MirroredRepeatWrapping;
  albedo.magFilter = THREE.LinearFilter;
  albedo.minFilter = THREE.LinearMipmapLinearFilter;
  albedo.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.MirroredRepeatWrapping;
  bump.wrapT = THREE.MirroredRepeatWrapping;
  bump.magFilter = THREE.LinearFilter;
  bump.minFilter = THREE.LinearMipmapLinearFilter;
  bump.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  bump.needsUpdate = true;

  return { albedo, bump };
}

/**
 * Loads the user-provided soil photo as a sharp tiled ground texture with bump relief.
 */
export function createLowlandTextures(
  maxAnisotropy: number,
  onReady?: (maps: { albedo: THREE.Texture; bump: THREE.Texture }) => void
): LowlandTextureSet {
  const fallback = createWarmSoilFallback(maxAnisotropy);
  let loadedAlbedo: THREE.CanvasTexture | null = null;
  let loadedBump: THREE.CanvasTexture | null = null;
  let disposed = false;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (disposed) return;
    const { albedo, bump } = buildSeamlessSoilMaps(img, maxAnisotropy);
    loadedAlbedo = albedo;
    loadedBump = bump;
    onReady?.({ albedo, bump });
  };
  img.src = SOIL_IMAGE_URL;

  return {
    groundMap: fallback,
    bumpMap: null,
    dispose: () => {
      disposed = true;
      fallback.dispose();
      loadedAlbedo?.dispose();
      loadedBump?.dispose();
    },
  };
}
