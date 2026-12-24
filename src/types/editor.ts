export type FitMode = 'contain' | 'cover';
export type ExportFormat = 'png' | 'jpeg';
export type DragTarget = 'watermark' | 'screenshot';
export type ToolMode = 'move' | 'zoom';
export type PreviewTab = 'edited' | 'original';

export interface CutoutRect {
  /** Normalized 0..1 coordinates relative to template canvas */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Inner corner radius in px at 900px canvas width */
  radius: number;
}

export interface OverlayTransform {
  /** Normalized center X (0..1 of canvas width) */
  x: number;
  /** Normalized center Y (0..1 of canvas height) */
  y: number;
  /** Size percentage (20..130, relative to inner cutout width) */
  sizePct: number;
  /** Opacity (0.1..1.0) */
  opacity: number;
}

export interface PhotoAdjustment {
  fitMode: FitMode;
  zoom: number; // 1.0 .. 2.5
  offsetX: number; // normalized -1 .. 1 relative to cutout width
  offsetY: number; // normalized -1 .. 1 relative to cutout height
  watermarkOverride?: OverlayTransform;
}

export interface TemplateConfig {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  /** URL (static public path or Object URL) of the frame overlay PNG */
  frameUrl: string | null;
  /** URL of the watermark overlay PNG (ayaa's proof / Trusted since 2022) */
  watermarkUrl: string | null;
  /** Optional extra logo or ornament sticker uploaded by admin */
  ornamentUrl: string | null;
  cutout: CutoutRect;
  cutoutBgColor: string;
  watermark: OverlayTransform;
  ornament: OverlayTransform;
}

export interface UploadedPhoto {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  /** Original File handle kept in memory so Canvas can retry decoding if a blob URL fails on mobile */
  file?: File;
  /** True only for the removable starter sample screenshot */
  isSample?: boolean;
  /** Whether this photo's URL should be revoked on cleanup */
  revokeOnRemove: boolean;
  adjustment: PhotoAdjustment;
}

export interface ProcessedResult {
  photoId: string;
  sourceName: string;
  originalUrl: string;
  outputUrl: string;
  blob: Blob;
  format: ExportFormat;
  width: number;
  height: number;
  processedAt: number;
  adjustmentSnapshot: PhotoAdjustment;
}
