import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Download,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
  FitMode,
  OverlayTransform,
  PhotoAdjustment,
  ProcessedResult,
  TemplateConfig,
} from '../types/editor';
import {
  downloadBlob,
  drawTestimoniComposition,
  loadDrawableScreenshot,
  loadImage,
} from '../utils/canvasRenderer';
import { formatProofFilename } from '../utils/geometry';

interface CompareModalProps {
  isOpen: boolean;
  result: ProcessedResult | null;
  sourceFile?: File;
  indexOneBased: number;
  template: TemplateConfig;
  initialAdjustment: PhotoAdjustment;
  exportFormat: ExportFormat;
  onClose: () => void;
  onSaveSingleEdit: (photoId: string, adjustment: PhotoAdjustment) => Promise<void>;
  onDeleteResult: (photoId: string) => void;
}

type ModalView = 'edited' | 'original' | 'compare';

export function CompareModal({
  isOpen,
  result,
  sourceFile,
  indexOneBased,
  template,
  initialAdjustment,
  exportFormat,
  onClose,
  onSaveSingleEdit,
  onDeleteResult,
}: CompareModalProps) {
  const [view, setView] = useState<ModalView>('compare');
  const [draft, setDraft] = useState<PhotoAdjustment>(initialAdjustment);
  const [saving, setSaving] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (isOpen && result) {
      setDraft({
        ...initialAdjustment,
        watermarkOverride: initialAdjustment.watermarkOverride
          ? { ...initialAdjustment.watermarkOverride }
          : { ...template.watermark },
      });
    }
  }, [isOpen, result, initialAdjustment, template.watermark]);

  useEffect(() => {
    if (!isOpen || !result || view === 'original') return;
    let cancelled = false;
    const render = async () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      let ssLoaded: Awaited<ReturnType<typeof loadDrawableScreenshot>> | null = null;
      try {
        const [loadedSs, frame, watermark, ornament] = await Promise.all([
          loadDrawableScreenshot(result.originalUrl, sourceFile),
          template.frameUrl ? loadImage(template.frameUrl).catch(() => null) : Promise.resolve(null),
          template.watermarkUrl ? loadImage(template.watermarkUrl).catch(() => null) : Promise.resolve(null),
          template.ornamentUrl ? loadImage(template.ornamentUrl).catch(() => null) : Promise.resolve(null),
        ]);
        ssLoaded = loadedSs;
        if (cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        drawTestimoniComposition(ctx, template, { screenshot: ssLoaded.drawable, frame, watermark, ornament }, draft);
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
  }, [isOpen, result, sourceFile, view, template, draft]);

  if (!isOpen || !result) return null;

  const wm: OverlayTransform = draft.watermarkOverride ?? template.watermark;
  const fillStyle = (value: number, min: number, max: number) =>
    ({
      '--range-pct': `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`,
    }) as React.CSSProperties;

  const updateWm = (patch: Partial<OverlayTransform>) => {
    setDraft((prev) => ({
      ...prev,
      watermarkOverride: {
        ...(prev.watermarkOverride ?? template.watermark),
        ...patch,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSingleEdit(result.photoId, draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    const filename = formatProofFilename(indexOneBased, result.format || exportFormat);
    downloadBlob(result.blob, filename);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#331a38]/55 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-3xl border border-[#f5cfe2] bg-[#fff9fc] shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f3d9e7] bg-white px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2
              id="compare-modal-title"
              className="truncate font-display text-lg font-bold text-[#5e2f56]"
            >
              Detail & Edit Ulang — {formatProofFilename(indexOneBased, result.format || exportFormat)}
            </h2>
            <p className="truncate text-xs font-semibold text-[#8a6a8c]">
              {result.sourceName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full bg-[#f5eaf2] p-0.5 text-xs font-bold">
              {([
                { id: 'compare', label: 'Bandingkan' },
                { id: 'edited', label: 'Hasil Edit' },
                { id: 'original', label: 'Asli' },
              ] as { id: ModalView; label: string }[]).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`rounded-full px-3 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                    view === tab.id ? 'bg-[#ff5fa2] text-white' : 'text-[#6e4569]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela preview"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#edd0e1] bg-white text-[#5e2f56] hover:bg-[#fff0f7] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[1fr_290px] sm:p-6">
          {/* Preview area */}
          <div className="flex items-center justify-center rounded-2xl bg-[#ebf6ff] p-3">
            {view === 'compare' ? (
              <div className="grid w-full max-w-[600px] grid-cols-2 gap-3">
                <div className="flex flex-col items-center">
                  <span className="mb-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#5e4273]">
                    <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Screenshot Asli</span>
                  </span>
                  <div className="flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm">
                    <img
                      src={result.originalUrl}
                      alt="Screenshot asli"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <span className="mb-1.5 text-xs font-bold text-[#d63e80]">
                    Hasil Ayaa Store
                  </span>
                  <canvas
                    ref={previewCanvasRef}
                    width={template.canvasWidth}
                    height={template.canvasHeight}
                    className="aspect-[9/16] w-full rounded-xl bg-[#d9f0ff] shadow-sm"
                  />
                </div>
              </div>
            ) : view === 'original' ? (
              <div className="flex max-h-[60dvh] aspect-[9/16] items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm">
                <img
                  src={result.originalUrl}
                  alt="Screenshot asli"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <canvas
                ref={previewCanvasRef}
                width={template.canvasWidth}
                height={template.canvasHeight}
                className="max-h-[64dvh] aspect-[9/16] w-auto rounded-xl bg-[#d9f0ff] shadow-md"
              />
            )}
          </div>

          {/* Single-photo quick re-edit sidebar */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#f2d4e3] bg-white p-4">
            <div className="space-y-3.5">
              <h3 className="font-display text-base font-bold text-[#5e2f56]">
                Perbaiki Foto Ini Saja
              </h3>

              {/* Fit mode */}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#6e4569]">
                  Penyesuaian Screenshot
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f5eaf2] p-1">
                  {([
                    { value: 'contain', label: 'Utuh' },
                    { value: 'cover', label: 'Penuh' },
                  ] as { value: FitMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, fitMode: opt.value }))}
                      className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                        draft.fitMode === opt.value
                          ? 'bg-white text-[#5d3560] shadow-xs'
                          : 'text-[#876585]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-bold text-[#6e4569]">
                  <label htmlFor="modal-ss-zoom">Zoom Screenshot</label>
                  <span className="tabular-nums">{Math.round(draft.zoom * 100)}%</span>
                </div>
                <input
                  id="modal-ss-zoom"
                  type="range"
                  min={80}
                  max={220}
                  value={Math.round(draft.zoom * 100)}
                  style={fillStyle(Math.round(draft.zoom * 100), 80, 220)}
                  onChange={(e) => setDraft((p) => ({ ...p, zoom: Number(e.target.value) / 100 }))}
                  className="ayaa-slider"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="modal-ss-x">Geser X</label>
                    <span className="tabular-nums">{Math.round(draft.offsetX * 100)}</span>
                  </div>
                  <input
                    id="modal-ss-x"
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round(draft.offsetX * 100)}
                    style={fillStyle(Math.round(draft.offsetX * 100), -100, 100)}
                    onChange={(e) => setDraft((p) => ({ ...p, offsetX: Number(e.target.value) / 100 }))}
                    className="ayaa-slider"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="modal-ss-y">Geser Y</label>
                    <span className="tabular-nums">{Math.round(draft.offsetY * 100)}</span>
                  </div>
                  <input
                    id="modal-ss-y"
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round(draft.offsetY * 100)}
                    style={fillStyle(Math.round(draft.offsetY * 100), -100, 100)}
                    onChange={(e) => setDraft((p) => ({ ...p, offsetY: Number(e.target.value) / 100 }))}
                    className="ayaa-slider"
                  />
                </div>
              </div>

              <div className="border-t border-[#f5e1ec] pt-3">
                <span className="mb-2 block text-xs font-bold text-[#6e4569]">
                  Watermark Foto Ini
                </span>
                <div className="space-y-2.5">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                      <label htmlFor="modal-wm-size">Ukuran</label>
                      <span className="tabular-nums">{Math.round(wm.sizePct)}%</span>
                    </div>
                    <input
                      id="modal-wm-size"
                      type="range"
                      min={25}
                      max={120}
                      value={Math.round(wm.sizePct)}
                      style={fillStyle(Math.round(wm.sizePct), 25, 120)}
                      onChange={(e) => updateWm({ sizePct: Number(e.target.value) })}
                      className="ayaa-slider"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                        <label htmlFor="modal-wm-x">Posisi X</label>
                        <span className="tabular-nums">{Math.round(wm.x * 100)}%</span>
                      </div>
                      <input
                        id="modal-wm-x"
                        type="range"
                        min={10}
                        max={90}
                        value={Math.round(wm.x * 100)}
                        style={fillStyle(Math.round(wm.x * 100), 10, 90)}
                        onChange={(e) => updateWm({ x: Number(e.target.value) / 100 })}
                        className="ayaa-slider"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                        <label htmlFor="modal-wm-y">Posisi Y</label>
                        <span className="tabular-nums">{Math.round(wm.y * 100)}%</span>
                      </div>
                      <input
                        id="modal-wm-y"
                        type="range"
                        min={10}
                        max={92}
                        value={Math.round(wm.y * 100)}
                        style={fillStyle(Math.round(wm.y * 100), 10, 92)}
                        onChange={(e) => updateWm({ y: Number(e.target.value) / 100 })}
                        className="ayaa-slider"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDraft({
                    fitMode: 'contain',
                    zoom: 1,
                    offsetX: 0,
                    offsetY: 0,
                    watermarkOverride: { ...template.watermark },
                  })
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#ebd0e0] bg-[#fff9fc] py-1.5 text-xs font-bold text-[#7d5a7c] hover:bg-[#fff0f7] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Pengaturan Foto Ini</span>
              </button>
            </div>

            <div className="space-y-2 border-t border-[#f5e1ec] pt-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ff5fa2] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#d83278] hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e9c8da] bg-white px-3 py-2 text-xs font-bold text-[#5b3154] hover:bg-[#fff2f8] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#ff5fa2]" aria-hidden="true" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteResult(result.photoId);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#f2c5d4] bg-white px-3 py-2 text-xs font-bold text-[#b8325f] hover:bg-[#ffedf3] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
