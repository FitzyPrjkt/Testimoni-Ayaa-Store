import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Images,
  PencilLine,
  RotateCcw,
  Share2,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import type {
  DragTarget,
  ExportFormat,
  OverlayTransform,
  PhotoAdjustment,
  PreviewTab,
  ProcessedResult,
  TemplateConfig,
  ToolMode,
  UploadedPhoto,
} from '../types/editor';
import { drawTestimoniComposition, loadDrawableScreenshot, loadImage } from '../utils/canvasRenderer';
import { clamp } from '../utils/geometry';

interface PreviewPanelProps {
  template: TemplateConfig;
  selectedPhoto: UploadedPhoto | null;
  activeWatermark: OverlayTransform;
  activeAdjustment: PhotoAdjustment;
  previewTab: PreviewTab;
  onPreviewTabChange: (tab: PreviewTab) => void;
  toolMode: ToolMode;
  dragTarget: DragTarget;
  onDragWatermark: (next: { x: number; y: number }) => void;
  onZoomWatermark: (deltaPct: number) => void;
  onDragScreenshot: (next: { offsetX: number; offsetY: number }) => void;
  onZoomScreenshot: (deltaZoom: number) => void;
  exportFormat: ExportFormat;
  onExportFormatChange: (fmt: ExportFormat) => void;
  results: ProcessedResult[];
  isSavingAll: boolean;
  saveProgressCurrent: number;
  saveProgressTotal: number;
  canShareAll: boolean;
  onDownloadSingle: () => void;
  onDownloadAllDirect: () => void;
  onShareAll: () => void;
  onDownloadResult: (photoId: string) => void;
  onReeditSelected: () => void;
  onResetWorkspace: () => void;
  onOpenCompare: (photoId: string) => void;
  onDeleteResult: (photoId: string) => void;
  isProcessing: boolean;
}

export function PreviewPanel({
  template,
  selectedPhoto,
  activeWatermark,
  activeAdjustment,
  previewTab,
  onPreviewTabChange,
  toolMode,
  dragTarget,
  onDragWatermark,
  onZoomWatermark,
  onDragScreenshot,
  onZoomScreenshot,
  exportFormat,
  onExportFormatChange,
  results,
  isSavingAll,
  saveProgressCurrent,
  saveProgressTotal,
  canShareAll,
  onDownloadSingle,
  onDownloadAllDirect,
  onShareAll,
  onDownloadResult,
  onReeditSelected,
  onResetWorkspace,
  onOpenCompare,
  onDeleteResult,
  isProcessing,
}: PreviewPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startWmX: number;
    startWmY: number;
    startOffX: number;
    startOffY: number;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  // Draw live preview whenever template, selected photo, or transform changes
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || previewTab !== 'edited') return;

    const render = async () => {
      let ssLoaded: Awaited<ReturnType<typeof loadDrawableScreenshot>> | null = null;
      try {
        setRenderError(null);
        const [loadedSs, frame, watermark, ornament] = await Promise.all([
          selectedPhoto ? loadDrawableScreenshot(selectedPhoto.url, selectedPhoto.file) : Promise.resolve(null),
          template.frameUrl ? loadImage(template.frameUrl).catch(() => null) : Promise.resolve(null),
          template.watermarkUrl ? loadImage(template.watermarkUrl).catch(() => null) : Promise.resolve(null),
          template.ornamentUrl ? loadImage(template.ornamentUrl).catch(() => null) : Promise.resolve(null),
        ]);
        ssLoaded = loadedSs;
        if (cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        drawTestimoniComposition(
          ctx,
          template,
          { screenshot: ssLoaded?.drawable ?? null, frame, watermark, ornament },
          {
            ...activeAdjustment,
            watermarkOverride: activeWatermark,
          },
          {
            showWatermarkGuide: dragging && dragTarget === 'watermark',
            showCutoutGuide: dragging && dragTarget === 'screenshot',
          }
        );
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Gagal menampilkan preview.');
        }
      } finally {
        if (ssLoaded?.shouldClose && typeof ImageBitmap !== 'undefined' && ssLoaded.drawable instanceof ImageBitmap) {
          ssLoaded.drawable.close();
        }
      }
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [template, selectedPhoto, activeWatermark, activeAdjustment, previewTab, dragging, dragTarget]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (previewTab !== 'edited') return;
    if (toolMode !== 'move') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startWmX: activeWatermark.x,
      startWmY: activeWatermark.y,
      startOffX: activeAdjustment.offsetX,
      startOffY: activeAdjustment.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !dragStartRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragStartRef.current.clientX) / Math.max(1, rect.width);
    const dy = (e.clientY - dragStartRef.current.clientY) / Math.max(1, rect.height);

    if (dragTarget === 'watermark') {
      onDragWatermark({
        x: clamp(dragStartRef.current.startWmX + dx, 0.08, 0.92),
        y: clamp(dragStartRef.current.startWmY + dy, 0.08, 0.92),
      });
    } else {
      onDragScreenshot({
        offsetX: clamp(dragStartRef.current.startOffX + dx * 2.2, -1, 1),
        offsetY: clamp(dragStartRef.current.startOffY + dy * 2.2, -1, 1),
      });
    }
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (previewTab !== 'edited' || toolMode !== 'zoom') return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 4 : -4;
    if (dragTarget === 'watermark') {
      onZoomWatermark(step);
    } else {
      onZoomScreenshot(e.deltaY < 0 ? 0.08 : -0.08);
    }
  };

  const canDownloadSingle = Boolean(selectedPhoto);

  return (
    <div className="space-y-4">
      {/* Preview Card */}
      <section
        aria-labelledby="preview-heading"
        className="rounded-3xl border border-[#f5cfe2] bg-white/95 p-4 shadow-[0_8px_24px_-12px_rgba(166,95,140,0.22)] sm:p-5"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ffedf6] text-[#ff5fa2]">
              <Eye className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="preview-heading"
              className="font-display text-lg font-semibold text-[#5e2f56]"
            >
              Preview Hasil
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Format selector */}
            <div
              role="group"
              aria-label="Format file download"
              className="inline-flex items-center rounded-full bg-[#f5eaf2] p-0.5 text-[11px] font-bold"
            >
              {(['png', 'jpeg'] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onExportFormatChange(fmt)}
                  aria-pressed={exportFormat === fmt}
                  className={`rounded-full px-2.5 py-1 uppercase transition-colors cursor-pointer ${
                    exportFormat === fmt
                      ? 'bg-white text-[#64325e] shadow-xs'
                      : 'text-[#876585] hover:text-[#542a4f]'
                  }`}
                >
                  {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                </button>
              ))}
            </div>

            {/* Hasil Edit / Sebelum Edit segmented toggle */}
            <div
              role="group"
              aria-label="Mode tampilan preview"
              className="inline-flex items-center rounded-full bg-[#f5eaf2] p-0.5 text-xs font-bold"
            >
              <button
                type="button"
                onClick={() => onPreviewTabChange('edited')}
                aria-pressed={previewTab === 'edited'}
                className={`rounded-full px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  previewTab === 'edited'
                    ? 'bg-[#ff5fa2] text-white shadow-xs'
                    : 'text-[#734a6d] hover:text-[#4e274a]'
                }`}
              >
                Hasil Edit
              </button>
              <button
                type="button"
                onClick={() => onPreviewTabChange('original')}
                aria-pressed={previewTab === 'original'}
                className={`rounded-full px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  previewTab === 'original'
                    ? 'bg-[#ff5fa2] text-white shadow-xs'
                    : 'text-[#734a6d] hover:text-[#4e274a]'
                }`}
              >
                Sebelum Edit
              </button>
            </div>
          </div>
        </div>

        {/* Live Vertical Canvas Frame */}
        <div className="relative mx-auto flex w-full max-w-[320px] items-center justify-center overflow-hidden rounded-2xl bg-[#eaf6ff] p-2 sm:max-w-[340px]">
          {previewTab === 'edited' ? (
            <canvas
              ref={canvasRef}
              width={template.canvasWidth}
              height={template.canvasHeight}
              data-testid="live-preview-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              className={`block aspect-[9/16] w-full rounded-xl bg-[#d9f0ff] shadow-[0_8px_22px_-8px_rgba(92,102,181,0.35)] touch-none ${
                toolMode === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
            />
          ) : selectedPhoto ? (
            <div className="flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-xl bg-white shadow-[0_8px_22px_-8px_rgba(92,102,181,0.25)]">
              <img
                src={selectedPhoto.url}
                alt={`Screenshot asli: ${selectedPhoto.name}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex aspect-[9/16] w-full flex-col items-center justify-center rounded-xl bg-white px-6 text-center text-sm font-bold text-[#7d5e80]">
              Belum ada foto yang dipilih.
            </div>
          )}
        </div>

        {renderError && (
          <p role="alert" className="mt-2 text-center text-xs font-bold text-[#c23b5a]">
            {renderError}
          </p>
        )}

        {/* Quiet caption under preview */}
        {selectedPhoto && (
          <p className="mt-2.5 text-center text-xs font-semibold text-[#7d5f80]">
            {selectedPhoto.name}
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="tabular-nums">
              {template.canvasWidth} × {template.canvasHeight} px ({exportFormat === 'jpeg' ? 'JPG' : 'PNG'})
            </span>
          </p>
        )}

        {/* 3-Button Action Bar matching mockup */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={onDownloadSingle}
            disabled={!canDownloadSingle || isProcessing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#f0d2e2] bg-white px-3 py-2.5 text-xs font-extrabold text-[#5b3154] transition-colors hover:border-[#ff88bb] hover:bg-[#fff4f9] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap sm:text-[13px]"
          >
            <Download className="h-4 w-4 text-[#ff5fa2]" aria-hidden="true" />
            <span>Download Satu Foto</span>
          </button>

          <button
            type="button"
            onClick={onDownloadAllDirect}
            disabled={results.length === 0 || isSavingAll || isProcessing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ff5fa2] px-3 py-2.5 text-xs font-extrabold text-white shadow-[0_4px_0_#d83278] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-[0_1px_0_#d83278] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none focus-visible:outline-2 focus-visible:outline-[#5b3154] cursor-pointer whitespace-nowrap sm:text-[13px]"
          >
            <Images className="h-4 w-4" aria-hidden="true" />
            <span>
              {isSavingAll
                ? `Menyimpan ${saveProgressCurrent}/${saveProgressTotal}...`
                : results.length > 0
                  ? `Download Semua (${results.length})`
                  : 'Download Semua'}
            </span>
          </button>

          <button
            type="button"
            onClick={onReeditSelected}
            disabled={!selectedPhoto || isProcessing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#f0d2e2] bg-white px-3 py-2.5 text-xs font-extrabold text-[#5b3154] transition-colors hover:border-[#7279d8] hover:bg-[#f5f6ff] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap sm:text-[13px]"
          >
            <PencilLine className="h-4 w-4 text-[#7279d8]" aria-hidden="true" />
            <span>Edit Ulang</span>
          </button>
        </div>

        {/* Optional native Share-to-Gallery shortcut on supported mobile browsers + quiet permission tip */}
        {results.length > 0 && (
          <div className="mt-3 flex flex-col items-center justify-between gap-2 rounded-2xl bg-[#fff6fa] px-3 py-2 text-center sm:flex-row sm:text-left">
            <p className="text-[11px] font-semibold leading-snug text-[#7c5376]">
              Gambar langsung disimpan satu per satu (bukan ZIP) sebagai {exportFormat === 'jpeg' ? 'JPG' : 'PNG'}. Jika muncul izin download beberapa file, pilih <strong className="text-[#b83272]">Izinkan</strong>.
            </p>
            {canShareAll && (
              <button
                type="button"
                onClick={onShareAll}
                disabled={isSavingAll || isProcessing}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f0bdd5] bg-white px-3 py-1.5 text-xs font-bold text-[#b83873] hover:bg-[#ffedf5] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan via Bagikan</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Results Gallery Card ("Hasil Testimoni") matching mockup */}
      <section
        aria-labelledby="results-heading"
        className="rounded-3xl border border-[#f5cfe2] bg-white/95 p-4 shadow-[0_8px_24px_-12px_rgba(166,95,140,0.22)] sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ffedf6] text-[#ff5fa2]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="results-heading"
              className="font-display text-lg font-semibold text-[#5e2f56]"
            >
              Hasil Testimoni
            </h2>
            <span className="text-xs font-bold text-[#9c5a80] tabular-nums">
              · {results.length} foto berhasil diproses
            </span>
          </div>

          {results.length > 0 && (
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-[#7e587d] hover:bg-[#fff0f7] hover:text-[#d63e80] focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Baru</span>
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#f0c7dc] bg-[#fffafd] px-4 py-8 text-center">
            <p className="text-sm font-bold text-[#6e4569]">
              Belum ada hasil batch yang diproses.
            </p>
            <p className="mt-1 text-xs font-semibold text-[#8c6c8e]">
              Upload screenshot lalu tekan tombol Proses Semua Foto untuk menghasilkan seluruh gambar testimoni sekaligus.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {results.map((res, index) => (
              <div
                key={res.photoId}
                className="group relative overflow-hidden rounded-2xl border border-[#eed4e3] bg-[#f4faff] p-1.5 transition-shadow hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onOpenCompare(res.photoId)}
                  aria-label={`Perbesar dan bandingkan hasil ${index + 1}: ${res.sourceName}`}
                  className="relative block aspect-[9/16] w-full overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer"
                >
                  <img
                    src={res.outputUrl}
                    alt={`Hasil testimoni ${index + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#4b2d52]/75 text-white transition-transform group-hover:scale-105">
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
                <div className="mt-1.5 flex items-center justify-between gap-1 px-1">
                  <span className="truncate text-[11px] font-bold text-[#5e3859] tabular-nums">
                    #{String(index + 1).padStart(3, '0')}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onDownloadResult(res.photoId)}
                      aria-label={`Download hasil ${index + 1}`}
                      className="rounded-lg p-1 text-[#d63e80] hover:bg-[#ffedf5] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCompare(res.photoId)}
                      aria-label={`Edit ulang hasil ${index + 1}`}
                      className="rounded-lg p-1 text-[#6d4f9f] hover:bg-[#eef0ff] cursor-pointer"
                    >
                      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteResult(res.photoId)}
                      aria-label={`Hapus hasil ${index + 1}`}
                      className="rounded-lg p-1 text-[#b83873] hover:bg-[#ffedf5] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
