import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Frame,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import type {
  DragTarget,
  FitMode,
  OverlayTransform,
  PhotoAdjustment,
  ToolMode,
} from '../types/editor';

interface ControlsCardProps {
  watermark: OverlayTransform;
  hasWatermarkOverride: boolean;
  adjustment: PhotoAdjustment;
  toolMode: ToolMode;
  dragTarget: DragTarget;
  onToolModeChange: (mode: ToolMode) => void;
  onDragTargetChange: (target: DragTarget) => void;
  onWatermarkChange: (patch: Partial<OverlayTransform>) => void;
  onResetWatermark: () => void;
  onAdjustmentChange: (patch: Partial<PhotoAdjustment>) => void;
  onApplyAdjustmentToAll: () => void;
  onResetAdjustment: () => void;
  onProcessAll: () => void;
  isProcessing: boolean;
  progressCurrent: number;
  progressTotal: number;
  photoCount: number;
}

export function ControlsCard({
  watermark,
  hasWatermarkOverride,
  adjustment,
  toolMode,
  dragTarget,
  onToolModeChange,
  onDragTargetChange,
  onWatermarkChange,
  onResetWatermark,
  onAdjustmentChange,
  onApplyAdjustmentToAll,
  onResetAdjustment,
  onProcessAll,
  isProcessing,
  progressCurrent,
  progressTotal,
  photoCount,
}: ControlsCardProps) {
  const [framePanelOpen, setFramePanelOpen] = useState(false);

  const progressPct = progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 0;
  const fillStyle = (value: number, min: number, max: number) =>
    ({
      '--range-pct': `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`,
    }) as React.CSSProperties;

  return (
    <div className="space-y-3">
      <section
        aria-labelledby="controls-heading"
        className="rounded-3xl border border-[#f5cfe2] bg-white/95 p-3.5 shadow-[0_8px_24px_-12px_rgba(166,95,140,0.22)] sm:p-4"
      >
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ffedf6] text-[#ff5fa2]">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2
            id="controls-heading"
            className="font-display text-lg font-semibold text-[#5e2f56]"
          >
            Pengaturan Frame & Watermark
          </h2>
        </div>

        {/* Ukuran Watermark */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="wm-size-slider"
              className="text-sm font-bold text-[#5b3154]"
            >
              Ukuran Watermark
            </label>
            <span className="text-sm font-extrabold text-[#d63e80] tabular-nums">
              {Math.round(watermark.sizePct)}%
            </span>
          </div>
          <input
            id="wm-size-slider"
            type="range"
            min={25}
            max={120}
            step={1}
            value={watermark.sizePct}
            style={fillStyle(watermark.sizePct, 25, 120)}
            onChange={(e) => onWatermarkChange({ sizePct: Number(e.target.value) })}
            className="ayaa-slider"
          />
        </div>

        {/* Opasitas Watermark */}
        <div className="mt-2.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              htmlFor="wm-opacity-slider"
              className="text-xs font-bold text-[#755373]"
            >
              Transparansi Watermark
            </label>
            <span className="text-xs font-extrabold text-[#755373] tabular-nums">
              {Math.round(watermark.opacity * 100)}%
            </span>
          </div>
          <input
            id="wm-opacity-slider"
            type="range"
            min={25}
            max={100}
            step={1}
            value={Math.round(watermark.opacity * 100)}
            style={fillStyle(Math.round(watermark.opacity * 100), 25, 100)}
            onChange={(e) => onWatermarkChange({ opacity: Number(e.target.value) / 100 })}
            className="ayaa-slider"
          />
        </div>

        {/* Posisi Watermark tool bar matching mockup */}
        <div className="mt-3 border-t border-[#f7e0ec] pt-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#5b3154]">
              Posisi Watermark{hasWatermarkOverride ? ' (khusus foto ini)' : ''}
            </span>
            <button
              type="button"
              onClick={onResetWatermark}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#7e587d] transition-colors hover:bg-[#fff0f7] hover:text-[#d63e80] focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset ke Default</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onToolModeChange('move');
                onDragTargetChange('watermark');
              }}
              aria-pressed={toolMode === 'move' && dragTarget === 'watermark'}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer ${
                toolMode === 'move' && dragTarget === 'watermark'
                  ? 'border-[#ff5fa2] bg-[#fff0f7] text-[#c42f72]'
                  : 'border-[#f1d5e4] bg-[#fffafd] text-[#6d4868] hover:border-[#f3a3c7]'
              }`}
            >
              <Move className="h-4 w-4" aria-hidden="true" />
              <span>Geser</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToolModeChange('zoom');
                onDragTargetChange('watermark');
              }}
              aria-pressed={toolMode === 'zoom' && dragTarget === 'watermark'}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer ${
                toolMode === 'zoom' && dragTarget === 'watermark'
                  ? 'border-[#ff5fa2] bg-[#fff0f7] text-[#c42f72]'
                  : 'border-[#f1d5e4] bg-[#fffafd] text-[#6d4868] hover:border-[#f3a3c7]'
              }`}
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
              <span>Zoom</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetWatermark();
                onResetAdjustment();
              }}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#f1d5e4] bg-[#fffafd] px-2 py-2.5 text-xs font-bold text-[#6d4868] transition-colors hover:border-[#f3a3c7] hover:bg-[#fff0f7] focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
          <p className="mt-2 text-[11px] font-semibold text-[#856789]">
            {toolMode === 'zoom'
              ? 'Scroll atau cubit di area preview untuk memperbesar/memperkecil.'
              : dragTarget === 'watermark'
                ? 'Seret langsung watermark di preview untuk memindahkan posisinya.'
                : 'Seret screenshot di dalam bingkai untuk menggeser posisinya.'}
          </p>
        </div>

        {/* Posisi Frame / Screenshot Area collapsible */}
        <div className="mt-4 border-t border-[#f7e0ec] pt-3.5">
          <button
            type="button"
            onClick={() => setFramePanelOpen((prev) => !prev)}
            aria-expanded={framePanelOpen}
            className="flex w-full items-center justify-between gap-2 rounded-xl px-1 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#ff5fa2] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#5b3154]">
              <Frame className="h-4 w-4 text-[#7279d8]" aria-hidden="true" />
              <span>Posisi Screenshot di Frame</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#edd0e1] bg-[#fff6fa] px-2.5 py-1 text-xs font-bold text-[#b83873]">
              <span>Sesuaikan</span>
              {framePanelOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
          </button>

          {framePanelOpen && (
            <div className="mt-3 space-y-3 rounded-2xl bg-[#f7fbff] p-3.5">
              {/* Fit Mode segmented control */}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#54416d]">
                  Mode Penyesuaian Foto
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#e6f1fb] p-1">
                  {([
                    { value: 'contain', label: 'Utuh (Tidak Terpotong)' },
                    { value: 'cover', label: 'Penuh (Isi Bingkai)' },
                  ] as { value: FitMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onAdjustmentChange({ fitMode: opt.value })}
                      className={`rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        adjustment.fitMode === opt.value
                          ? 'bg-white text-[#5d47a0] shadow-xs'
                          : 'text-[#5b6f8c] hover:text-[#3e2f5c]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Screenshot Zoom */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#54416d]">
                  <label htmlFor="ss-zoom-slider">Zoom Screenshot</label>
                  <span className="tabular-nums">{Math.round(adjustment.zoom * 100)}%</span>
                </div>
                <input
                  id="ss-zoom-slider"
                  type="range"
                  min={80}
                  max={220}
                  step={1}
                  value={Math.round(adjustment.zoom * 100)}
                  style={fillStyle(Math.round(adjustment.zoom * 100), 80, 220)}
                  onChange={(e) => onAdjustmentChange({ zoom: Number(e.target.value) / 100 })}
                  className="ayaa-slider"
                />
              </div>

              {/* Offset X / Y sliders */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#54416d]">
                    <label htmlFor="ss-ox-slider">Geser X</label>
                    <span className="tabular-nums">{Math.round(adjustment.offsetX * 100)}</span>
                  </div>
                  <input
                    id="ss-ox-slider"
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round(adjustment.offsetX * 100)}
                    style={fillStyle(Math.round(adjustment.offsetX * 100), -100, 100)}
                    onChange={(e) => onAdjustmentChange({ offsetX: Number(e.target.value) / 100 })}
                    className="ayaa-slider"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-[#54416d]">
                    <label htmlFor="ss-oy-slider">Geser Y</label>
                    <span className="tabular-nums">{Math.round(adjustment.offsetY * 100)}</span>
                  </div>
                  <input
                    id="ss-oy-slider"
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round(adjustment.offsetY * 100)}
                    style={fillStyle(Math.round(adjustment.offsetY * 100), -100, 100)}
                    onChange={(e) => onAdjustmentChange({ offsetY: Number(e.target.value) / 100 })}
                    className="ayaa-slider"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onToolModeChange('move');
                    onDragTargetChange('screenshot');
                  }}
                  aria-pressed={toolMode === 'move' && dragTarget === 'screenshot'}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    toolMode === 'move' && dragTarget === 'screenshot'
                      ? 'border-[#7279d8] bg-[#ebeafd] text-[#4c4fa8]'
                      : 'border-[#d3dff2] bg-white text-[#526082]'
                  }`}
                >
                  <Move className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Geser di Preview</span>
                </button>
                <button
                  type="button"
                  onClick={onApplyAdjustmentToAll}
                  className="rounded-xl border border-[#d3dff2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#524d9e] hover:bg-[#eef1ff] cursor-pointer"
                >
                  Terapkan ke Semua
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Primary CTA Button matching mockup */}
      <button
        type="button"
        onClick={onProcessAll}
        disabled={isProcessing || photoCount === 0}
        className="flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#ff75b2] to-[#f44b92] px-6 py-3.5 font-display text-lg font-bold text-white shadow-[0_5px_0_#d83278,0_10px_20px_-8px_rgba(244,75,146,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0.5 active:shadow-[0_2px_0_#d83278] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b3154] cursor-pointer"
      >
        <Sparkles className="h-5 w-5" aria-hidden="true" />
        <span>
          {isProcessing
            ? `Memproses ${progressCurrent}/${progressTotal}...`
            : photoCount > 0
              ? `Proses Semua Foto (${photoCount})`
              : 'Proses Semua Foto'}
        </span>
      </button>

      {/* Batch progress bar */}
      {isProcessing && (
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="rounded-2xl border border-[#f5cfe2] bg-white p-3"
        >
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#6d3d64]">
            <span>Menyusun frame testimoni otomatis...</span>
            <span className="tabular-nums">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#fce4ef]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ff75b2] to-[#7279d8] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
