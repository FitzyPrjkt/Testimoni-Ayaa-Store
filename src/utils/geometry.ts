import type { CutoutRect, ExportFormat, FitMode, OverlayTransform, TemplateConfig } from '../types/editor';

export const ACCEPTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/** Exact measurements of the user-provided Ayaa Store frame (900x1600) */
export const DEFAULT_TEMPLATE_CONFIG: TemplateConfig = {
  id: 'ayaa-default-v1',
  name: 'Ayaa Store Blue Pastel',
  canvasWidth: 900,
  canvasHeight: 1600,
  frameUrl: '/assets/ayaa/frame_ayaa.png',
  watermarkUrl: '/assets/ayaa/watermark_ayaa.png',
  ornamentUrl: null,
  cutout: {
    x: 193 / 900,      // 0.2144
    y: 199 / 1600,     // 0.1244
    width: 545 / 900,  // 0.6056
    height: 1094 / 1600, // 0.6838
    radius: 10,
  },
  cutoutBgColor: '#eef8ff',
  watermark: {
    x: (193 + 545 / 2) / 900, // 0.5172 (centered inside purple frame cutout)
    y: 1052 / 1600,           // 0.6575 (sits cleanly near lower inner area matching mockup)
    sizePct: 70,              // matches mockup slider default
    opacity: 0.94,
  },
  ornament: {
    x: 0.82,
    y: 0.18,
    sizePct: 28,
    opacity: 1,
  },
};

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isSupportedImageFile(file: { name: string; type?: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime && ACCEPTED_IMAGE_TYPES.has(mime)) return true;
  const lowerName = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function getCutoutPixelRect(
  cutout: CutoutRect,
  canvasWidth: number,
  canvasHeight: number
): PixelRect {
  const x = Math.round(clamp(cutout.x, 0, 0.95) * canvasWidth);
  const y = Math.round(clamp(cutout.y, 0, 0.95) * canvasHeight);
  const maxW = Math.max(1, canvasWidth - x);
  const maxH = Math.max(1, canvasHeight - y);
  const width = Math.round(clamp(cutout.width * canvasWidth, 20, maxW));
  const height = Math.round(clamp(cutout.height * canvasHeight, 20, maxH));
  return { x, y, width, height };
}

/**
 * Computes draw rectangle for a customer screenshot inside the cutout region.
 * Preserves aspect ratio so conversations, names, nominals, and timestamps stay sharp.
 */
export function computeScreenshotDrawRect(
  imgWidth: number,
  imgHeight: number,
  cutoutRect: PixelRect,
  fitMode: FitMode,
  zoom: number,
  offsetX: number,
  offsetY: number
): PixelRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const safeZoom = clamp(zoom, 0.5, 3.0);

  const scaleX = cutoutRect.width / safeImgW;
  const scaleY = cutoutRect.height / safeImgH;
  const baseScale = fitMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

  const width = safeImgW * baseScale * safeZoom;
  const height = safeImgH * baseScale * safeZoom;

  const baseX = cutoutRect.x + (cutoutRect.width - width) / 2;
  const baseY = cutoutRect.y + (cutoutRect.height - height) / 2;

  const shiftX = clamp(offsetX, -1, 1) * cutoutRect.width * 0.5;
  const shiftY = clamp(offsetY, -1, 1) * cutoutRect.height * 0.5;

  return {
    x: baseX + shiftX,
    y: baseY + shiftY,
    width,
    height,
  };
}

/**
 * Computes draw rectangle for watermark / ornament PNG while strictly preserving
 * its original aspect ratio (never stretches or distorts artwork).
 */
export function computeOverlayDrawRect(
  overlayWidth: number,
  overlayHeight: number,
  transform: OverlayTransform,
  cutoutRect: PixelRect,
  canvasWidth: number,
  canvasHeight: number
): PixelRect {
  const safeW = Math.max(1, overlayWidth);
  const safeH = Math.max(1, overlayHeight);
  const ratio = safeH / safeW;

  // Map 70% slider nicely to ~80% of the inner purple frame cutout width (like mockup)
  const targetWidth = cutoutRect.width * clamp(transform.sizePct, 15, 140) * 0.0114;
  const width = targetWidth;
  const height = targetWidth * ratio;

  const centerX = clamp(transform.x, 0, 1) * canvasWidth;
  const centerY = clamp(transform.y, 0, 1) * canvasHeight;

  return {
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
  };
}

/** Formats sequential output filename: Ayaa-Proof-001.png */
export function formatProofFilename(indexOneBased: number, format: ExportFormat): string {
  const safeIndex = Math.max(1, Math.floor(indexOneBased));
  const padded = String(safeIndex).padStart(3, '0');
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  return `Ayaa-Proof-${padded}.${ext}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function sanitizeBaseName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'proof';
}
