import { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { TemplateConfig } from '../types/editor';
import {
  drawTestimoniComposition,
  loadImage,
  processUploadedAssetWithAlpha,
} from '../utils/canvasRenderer';
import { DEFAULT_TEMPLATE_CONFIG } from '../utils/geometry';

interface AdminPanelModalProps {
  isOpen: boolean;
  template: TemplateConfig;
  onUpdateTemplate: (next: TemplateConfig) => void;
  onResetTemplate: () => void;
  onClose: () => void;
}

export function AdminPanelModal({
  isOpen,
  template,
  onUpdateTemplate,
  onResetTemplate,
  onClose,
}: AdminPanelModalProps) {
  const [autoCutoutFrame, setAutoCutoutFrame] = useState(true);
  const [autoCutoutWm, setAutoCutoutWm] = useState(true);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const render = async () => {
      const canvas = previewRef.current;
      if (!canvas) return;
      const [frame, watermark, ornament] = await Promise.all([
        template.frameUrl ? loadImage(template.frameUrl).catch(() => null) : Promise.resolve(null),
        template.watermarkUrl ? loadImage(template.watermarkUrl).catch(() => null) : Promise.resolve(null),
        template.ornamentUrl ? loadImage(template.ornamentUrl).catch(() => null) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawTestimoniComposition(
        ctx,
        template,
        { screenshot: null, frame, watermark, ornament },
        { fitMode: 'contain', zoom: 1, offsetX: 0, offsetY: 0 },
        { showCutoutGuide: true, showWatermarkGuide: true }
      );
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [isOpen, template]);

  if (!isOpen) return null;

  const fillStyle = (value: number, min: number, max: number) =>
    ({
      '--range-pct': `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`,
    }) as React.CSSProperties;

  const handleAssetUpload = async (
    key: 'frameUrl' | 'watermarkUrl' | 'ornamentUrl',
    file: File | undefined,
    mode: 'none' | 'outer-black' | 'center-black'
  ) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const nextUrl = await processUploadedAssetWithAlpha(file, mode);
      onUpdateTemplate({
        ...template,
        [key]: nextUrl,
      });
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#331a38]/55 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-3xl border border-[#f5cfe2] bg-[#fff9fc] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#f3d9e7] bg-white px-5 py-3.5">
          <div>
            <h2
              id="admin-modal-title"
              className="font-display text-lg font-bold text-[#5e2f56]"
            >
              Admin Panel — Pengelolaan Template
            </h2>
            <p className="text-xs font-semibold text-[#856789]">
              Gunakan aset asli milik Ayaa Store. Perubahan tidak mengubah hasil yang sudah diunduh.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Admin Panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#edd0e1] bg-white text-[#5e2f56] hover:bg-[#fff0f7] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 sm:p-6 lg:grid-cols-[1fr_260px]">
          <div className="space-y-4">
            {/* Asset Upload Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Frame Upload */}
              <div className="flex flex-col rounded-2xl border border-[#f1d3e2] bg-white p-3">
                <span className="text-xs font-extrabold text-[#5b3154]">
                  Frame / Background
                </span>
                <div className="ayaa-checker mt-2 flex aspect-[9/14] items-center justify-center overflow-hidden rounded-xl border border-[#ead6e2]">
                  {template.frameUrl ? (
                    <img
                      src={template.frameUrl}
                      alt="Aset frame aktif"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-[#b59db8]" aria-hidden="true" />
                  )}
                </div>
                <label className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#705372]">
                  <input
                    type="checkbox"
                    checked={autoCutoutFrame}
                    onChange={(e) => setAutoCutoutFrame(e.target.checked)}
                    className="accent-[#ff5fa2]"
                  />
                  <span>Lubangi tengah hitam</span>
                </label>
                <label className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#fff0f7] px-2.5 py-2 text-xs font-bold text-[#c13577] hover:bg-[#ffe1ef]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingKey === 'frameUrl' ? 'Memproses...' : 'Ganti Frame'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) =>
                      void handleAssetUpload(
                        'frameUrl',
                        e.target.files?.[0],
                        autoCutoutFrame ? 'center-black' : 'none'
                      )
                    }
                  />
                </label>
              </div>

              {/* Watermark Upload */}
              <div className="flex flex-col rounded-2xl border border-[#f1d3e2] bg-white p-3">
                <span className="text-xs font-extrabold text-[#5b3154]">
                  Chibi & Watermark
                </span>
                <div className="ayaa-checker mt-2 flex aspect-[9/14] items-center justify-center overflow-hidden rounded-xl border border-[#ead6e2] p-1">
                  {template.watermarkUrl ? (
                    <img
                      src={template.watermarkUrl}
                      alt="Aset watermark aktif"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-[#b59db8]" aria-hidden="true" />
                  )}
                </div>
                <label className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#705372]">
                  <input
                    type="checkbox"
                    checked={autoCutoutWm}
                    onChange={(e) => setAutoCutoutWm(e.target.checked)}
                    className="accent-[#ff5fa2]"
                  />
                  <span>Hapus latar hitam</span>
                </label>
                <label className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#fff0f7] px-2.5 py-2 text-xs font-bold text-[#c13577] hover:bg-[#ffe1ef]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingKey === 'watermarkUrl' ? 'Memproses...' : 'Ganti Watermark'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) =>
                      void handleAssetUpload(
                        'watermarkUrl',
                        e.target.files?.[0],
                        autoCutoutWm ? 'outer-black' : 'none'
                      )
                    }
                  />
                </label>
              </div>

              {/* Optional Logo / Ornament Layer */}
              <div className="flex flex-col rounded-2xl border border-[#f1d3e2] bg-white p-3">
                <span className="text-xs font-extrabold text-[#5b3154]">
                  Logo / Ornamen Tambahan
                </span>
                <div className="ayaa-checker mt-2 flex aspect-[9/14] items-center justify-center overflow-hidden rounded-xl border border-[#ead6e2] p-2 text-center">
                  {template.ornamentUrl ? (
                    <img
                      src={template.ornamentUrl}
                      alt="Aset ornamen tambahan"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] font-semibold text-[#8c7090]">
                      Opsional — unggah PNG sticker atau logo toko asli
                    </span>
                  )}
                </div>
                <div className="mt-2 flex gap-1.5 pt-5">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#f0f3ff] px-2 py-2 text-xs font-bold text-[#4e53a8] hover:bg-[#e3e7ff]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{template.ornamentUrl ? 'Ganti' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) =>
                        void handleAssetUpload('ornamentUrl', e.target.files?.[0], 'none')
                      }
                    />
                  </label>
                  {template.ornamentUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateTemplate({ ...template, ornamentUrl: null })}
                      aria-label="Hapus ornamen tambahan"
                      className="inline-flex items-center justify-center rounded-xl border border-[#f2c5d4] px-2.5 text-[#b8325f] hover:bg-[#ffedf3] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Cutout Rectangle Controls */}
            <div className="rounded-2xl border border-[#f1d3e2] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#5e2f56]">
                  Area Screenshot di Dalam Frame
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTemplate({
                      ...template,
                      cutout: { ...DEFAULT_TEMPLATE_CONFIG.cutout },
                    })
                  }
                  className="text-[11px] font-bold text-[#7279d8] hover:underline cursor-pointer"
                >
                  Default Area
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {([
                  { key: 'x', label: 'Posisi Kiri (X)', min: 0, max: 50 },
                  { key: 'y', label: 'Posisi Atas (Y)', min: 0, max: 50 },
                  { key: 'width', label: 'Lebar Area', min: 25, max: 100 },
                  { key: 'height', label: 'Tinggi Area', min: 25, max: 100 },
                ] as const).map((field) => (
                  <div key={field.key}>
                    <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                      <label htmlFor={`cutout-${field.key}`}>{field.label}</label>
                      <span className="tabular-nums">
                        {Math.round(template.cutout[field.key] * 100)}%
                      </span>
                    </div>
                    <input
                      id={`cutout-${field.key}`}
                      type="range"
                      min={field.min}
                      max={field.max}
                      value={Math.round(template.cutout[field.key] * 100)}
                      style={fillStyle(Math.round(template.cutout[field.key] * 100), field.min, field.max)}
                      onChange={(e) =>
                        onUpdateTemplate({
                          ...template,
                          cutout: {
                            ...template.cutout,
                            [field.key]: Number(e.target.value) / 100,
                          },
                        })
                      }
                      className="ayaa-slider"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Default Watermark Position */}
            <div className="rounded-2xl border border-[#f1d3e2] bg-white p-4">
              <h3 className="mb-3 font-display text-sm font-bold text-[#5e2f56]">
                Posisi Default Watermark
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="admin-wm-x">X</label>
                    <span className="tabular-nums">{Math.round(template.watermark.x * 100)}%</span>
                  </div>
                  <input
                    id="admin-wm-x"
                    type="range"
                    min={10}
                    max={90}
                    value={Math.round(template.watermark.x * 100)}
                    style={fillStyle(Math.round(template.watermark.x * 100), 10, 90)}
                    onChange={(e) =>
                      onUpdateTemplate({
                        ...template,
                        watermark: { ...template.watermark, x: Number(e.target.value) / 100 },
                      })
                    }
                    className="ayaa-slider"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="admin-wm-y">Y</label>
                    <span className="tabular-nums">{Math.round(template.watermark.y * 100)}%</span>
                  </div>
                  <input
                    id="admin-wm-y"
                    type="range"
                    min={10}
                    max={92}
                    value={Math.round(template.watermark.y * 100)}
                    style={fillStyle(Math.round(template.watermark.y * 100), 10, 92)}
                    onChange={(e) =>
                      onUpdateTemplate({
                        ...template,
                        watermark: { ...template.watermark, y: Number(e.target.value) / 100 },
                      })
                    }
                    className="ayaa-slider"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="admin-wm-size">Ukuran</label>
                    <span className="tabular-nums">{Math.round(template.watermark.sizePct)}%</span>
                  </div>
                  <input
                    id="admin-wm-size"
                    type="range"
                    min={25}
                    max={120}
                    value={Math.round(template.watermark.sizePct)}
                    style={fillStyle(Math.round(template.watermark.sizePct), 25, 120)}
                    onChange={(e) =>
                      onUpdateTemplate({
                        ...template,
                        watermark: { ...template.watermark, sizePct: Number(e.target.value) },
                      })
                    }
                    className="ayaa-slider"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#6e4569]">
                    <label htmlFor="admin-wm-op">Opasitas</label>
                    <span className="tabular-nums">{Math.round(template.watermark.opacity * 100)}%</span>
                  </div>
                  <input
                    id="admin-wm-op"
                    type="range"
                    min={25}
                    max={100}
                    value={Math.round(template.watermark.opacity * 100)}
                    style={fillStyle(Math.round(template.watermark.opacity * 100), 25, 100)}
                    onChange={(e) =>
                      onUpdateTemplate({
                        ...template,
                        watermark: {
                          ...template.watermark,
                          opacity: Number(e.target.value) / 100,
                        },
                      })
                    }
                    className="ayaa-slider"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Live Template Guide */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#f1d3e2] bg-white p-3.5">
            <div>
              <p className="mb-2 text-xs font-extrabold text-[#5b3154]">
                Panduan Posisi Template
              </p>
              <canvas
                ref={previewRef}
                width={template.canvasWidth}
                height={template.canvasHeight}
                className="aspect-[9/16] w-full rounded-xl bg-[#dff2ff] shadow-xs"
              />
              <p className="mt-2 text-[11px] font-semibold text-[#7d5e80]">
                Garis ungu = area screenshot · Garis pink = posisi default watermark.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={onResetTemplate}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#ebd0e0] bg-white py-2 text-xs font-bold text-[#7d567c] hover:bg-[#fff0f7] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset ke Template Ayaa Asli</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#ff5fa2] py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#d83278] hover:brightness-105 cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
