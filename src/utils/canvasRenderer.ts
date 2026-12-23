import JSZip from 'jszip';
import type {
  ExportFormat,
  PhotoAdjustment,
  ProcessedResult,
  TemplateConfig,
} from '../types/editor';
import {
  computeOverlayDrawRect,
  computeScreenshotDrawRect,
  formatProofFilename,
  getCutoutPixelRect,
} from './geometry';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(url);
      reject(new Error(`Gagal memuat gambar: ${url}`));
    };
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

export function evictCachedImage(url: string | null | undefined): void {
  if (!url) return;
  imageCache.delete(url);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface DrawOptions {
  showCutoutGuide?: boolean;
  showWatermarkGuide?: boolean;
}

export function drawTestimoniComposition(
  ctx: CanvasRenderingContext2D,
  template: TemplateConfig,
  assets: {
    screenshot: HTMLImageElement | null;
    frame: HTMLImageElement | null;
    watermark: HTMLImageElement | null;
    ornament: HTMLImageElement | null;
  },
  adjustment: PhotoAdjustment,
  options?: DrawOptions
): void {
  const { canvasWidth: W, canvasHeight: H } = template;
  ctx.clearRect(0, 0, W, H);

  // 1. Base pastel fill so empty cutouts or contain margins look neat and bright
  ctx.fillStyle = template.cutoutBgColor || '#eef8ff';
  ctx.fillRect(0, 0, W, H);

  const cutoutRect = getCutoutPixelRect(template.cutout, W, H);

  // 2. Customer screenshot clipped strictly to the inner cutout rectangle
  if (assets.screenshot) {
    ctx.save();
    drawRoundedRectPath(
      ctx,
      cutoutRect.x,
      cutoutRect.y,
      cutoutRect.width,
      cutoutRect.height,
      template.cutout.radius
    );
    ctx.clip();

    ctx.fillStyle = template.cutoutBgColor || '#eef8ff';
    ctx.fillRect(cutoutRect.x, cutoutRect.y, cutoutRect.width, cutoutRect.height);

    const drawRect = computeScreenshotDrawRect(
      assets.screenshot.naturalWidth,
      assets.screenshot.naturalHeight,
      cutoutRect,
      adjustment.fitMode,
      adjustment.zoom,
      adjustment.offsetX,
      adjustment.offsetY
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(assets.screenshot, drawRect.x, drawRect.y, drawRect.width, drawRect.height);
    ctx.restore();
  } else {
    // Clean empty slot prompt drawn with simple typography (no fake art)
    ctx.save();
    ctx.fillStyle = '#d7effd';
    drawRoundedRectPath(
      ctx,
      cutoutRect.x,
      cutoutRect.y,
      cutoutRect.width,
      cutoutRect.height,
      template.cutout.radius
    );
    ctx.fill();
    ctx.fillStyle = '#5e7ea0';
    ctx.font = '700 32px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Area Screenshot', cutoutRect.x + cutoutRect.width / 2, cutoutRect.y + cutoutRect.height * 0.33);
    ctx.font = '600 22px Nunito, sans-serif';
    ctx.fillText('Upload foto untuk melihat hasil', cutoutRect.x + cutoutRect.width / 2, cutoutRect.y + cutoutRect.height * 0.38);
    ctx.restore();
  }

  // 3. Original Ayaa Store Frame overlay (preserves every pixel & overlapping sticker)
  if (assets.frame) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(assets.frame, 0, 0, W, H);
    ctx.restore();
  }

  // 4. Optional extra ornament / logo sticker uploaded by admin
  if (assets.ornament) {
    const ornRect = computeOverlayDrawRect(
      assets.ornament.naturalWidth,
      assets.ornament.naturalHeight,
      template.ornament,
      cutoutRect,
      W,
      H
    );
    ctx.save();
    ctx.globalAlpha = template.ornament.opacity;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(assets.ornament, ornRect.x, ornRect.y, ornRect.width, ornRect.height);
    ctx.restore();
  }

  // 5. Original Ayaa Store Watermark ("ayaa's proof" / "Trusted since 2022")
  const wmTransform = adjustment.watermarkOverride ?? template.watermark;
  if (assets.watermark) {
    const wmRect = computeOverlayDrawRect(
      assets.watermark.naturalWidth,
      assets.watermark.naturalHeight,
      wmTransform,
      cutoutRect,
      W,
      H
    );
    ctx.save();
    ctx.globalAlpha = wmTransform.opacity;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(assets.watermark, wmRect.x, wmRect.y, wmRect.width, wmRect.height);
    ctx.restore();

    if (options?.showWatermarkGuide) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 95, 162, 0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(wmRect.x, wmRect.y, wmRect.width, wmRect.height);
      ctx.restore();
    }
  }

  if (options?.showCutoutGuide) {
    ctx.save();
    ctx.strokeStyle = 'rgba(114, 121, 216, 0.9)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 8]);
    ctx.strokeRect(cutoutRect.x, cutoutRect.y, cutoutRect.width, cutoutRect.height);
    ctx.restore();
  }
}

export async function renderTestimoniBlob(
  template: TemplateConfig,
  screenshotUrl: string,
  adjustment: PhotoAdjustment,
  format: ExportFormat
): Promise<{ blob: Blob; width: number; height: number }> {
  const [screenshot, frame, watermark, ornament] = await Promise.all([
    loadImage(screenshotUrl),
    template.frameUrl ? loadImage(template.frameUrl).catch(() => null) : Promise.resolve(null),
    template.watermarkUrl ? loadImage(template.watermarkUrl).catch(() => null) : Promise.resolve(null),
    template.ornamentUrl ? loadImage(template.ornamentUrl).catch(() => null) : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = template.canvasWidth;
  canvas.height = template.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung Canvas 2D');

  drawTestimoniComposition(
    ctx,
    template,
    { screenshot, frame, watermark, ornament },
    adjustment
  );

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpeg' ? 0.95 : undefined;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Gagal membuat file gambar'));
      },
      mime,
      quality
    );
  });

  return {
    blob,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Optional client-side helper when an Admin uploads a new JPG frame or watermark
 * that has a solid black background placeholder instead of PNG transparency.
 * Preserves dark hair/eyes inside the artwork by flood-filling only from edges (or center cutout).
 */
export async function processUploadedAssetWithAlpha(
  file: File,
  mode: 'none' | 'outer-black' | 'center-black'
): Promise<string> {
  const rawUrl = URL.createObjectURL(file);
  if (mode === 'none') return rawUrl;

  try {
    const img = await loadImage(rawUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawUrl;

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, w, h);
    const d = imageData.data;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isBlack = (idx: number) => {
      const p = idx * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      return mx <= 16 || (mx <= 30 && mx - mn <= 8);
    };

    const enqueue = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (!visited[idx] && isBlack(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    if (mode === 'outer-black') {
      for (let x = 0; x < w; x++) {
        enqueue(x, 0);
        enqueue(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        enqueue(0, y);
        enqueue(w - 1, y);
      }
    } else {
      // Flood-fill strictly from image center outward for frame cutout
      enqueue(Math.floor(w / 2), Math.floor(h / 2));
    }

    while (head < tail) {
      const idx = queue[head++];
      d[idx * 4 + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    }

    ctx.putImageData(imageData, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal konversi PNG'))), 'image/png');
    });
    URL.revokeObjectURL(rawUrl);
    evictCachedImage(rawUrl);
    return URL.createObjectURL(pngBlob);
  } catch {
    return rawUrl;
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadAllAsZip(
  results: ProcessedResult[],
  format: ExportFormat,
  onProgress?: (pct: number) => void
): Promise<string> {
  const zip = new JSZip();
  results.forEach((res, idx) => {
    const filename = formatProofFilename(idx + 1, res.format || format);
    zip.file(filename, res.blob);
  });

  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 3 },
    },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    }
  );

  const dateStamp = new Date().toISOString().slice(0, 10);
  const zipName = `Ayaa-Store-Testimoni-${dateStamp}.zip`;
  downloadBlob(zipBlob, zipName);
  return zipName;
}
