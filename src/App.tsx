import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { CompareModal } from './components/CompareModal';
import { ControlsCard } from './components/ControlsCard';
import { Header } from './components/Header';
import { PreviewPanel } from './components/PreviewPanel';
import { UploadCard } from './components/UploadCard';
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
} from './types/editor';
import {
  canShareFiles,
  downloadAllDirectly,
  downloadBlob,
  evictCachedImage,
  renderTestimoniBlob,
  shareAllImages,
} from './utils/canvasRenderer';
import {
  DEFAULT_TEMPLATE_CONFIG,
  formatProofFilename,
  isSupportedImageFile,
} from './utils/geometry';

const SAMPLE_PHOTO_ID = 'ayaa-sample-starter';

function createInitialPhotos(): UploadedPhoto[] {
  return [
    {
      id: SAMPLE_PHOTO_ID,
      name: 'contoh-chat-ayaa.jpg',
      size: 189725,
      type: 'image/jpeg',
      url: '/assets/ayaa/sample_chat.jpg',
      isSample: true,
      revokeOnRemove: false,
      adjustment: {
        fitMode: 'contain',
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
      },
    },
  ];
}

function makePhotoId(): string {
  return `ss-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [template, setTemplate] = useState<TemplateConfig>(() => ({
    ...DEFAULT_TEMPLATE_CONFIG,
    cutout: { ...DEFAULT_TEMPLATE_CONFIG.cutout },
    watermark: { ...DEFAULT_TEMPLATE_CONFIG.watermark },
    ornament: { ...DEFAULT_TEMPLATE_CONFIG.ornament },
  }));

  const [photos, setPhotos] = useState<UploadedPhoto[]>(createInitialPhotos);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(SAMPLE_PHOTO_ID);
  const [results, setResults] = useState<ProcessedResult[]>([]);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('edited');
  const [toolMode, setToolMode] = useState<ToolMode>('move');
  const [dragTarget, setDragTarget] = useState<DragTarget>('watermark');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressCurrent, setProgressCurrent] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [saveProgressCurrent, setSaveProgressCurrent] = useState(0);
  const [saveProgressTotal, setSaveProgressTotal] = useState(0);

  const [adminOpen, setAdminOpen] = useState(false);
  const [comparePhotoId, setComparePhotoId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Track latest Object URLs for clean unmount disposal
  const photosRef = useRef(photos);
  const resultsRef = useRef(results);
  photosRef.current = photos;
  resultsRef.current = results;

  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => {
        if (p.revokeOnRemove) {
          URL.revokeObjectURL(p.url);
          evictCachedImage(p.url);
        }
      });
      resultsRef.current.forEach((r) => URL.revokeObjectURL(r.outputUrl));
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId) ?? photos[0] ?? null,
    [photos, selectedPhotoId]
  );

  const processedIds = useMemo(() => new Set(results.map((r) => r.photoId)), [results]);

  const activeAdjustment: PhotoAdjustment = selectedPhoto?.adjustment ?? {
    fitMode: 'contain',
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
  };

  const activeWatermark: OverlayTransform =
    activeAdjustment.watermarkOverride ?? template.watermark;

  // Add multiple screenshots (keeps previous selections)
  const handleAddFiles = useCallback(
    (incoming: FileList | File[]) => {
      const files = Array.from(incoming);
      const valid: UploadedPhoto[] = [];
      let rejectedCount = 0;

      for (const file of files) {
        if (!isSupportedImageFile(file)) {
          rejectedCount += 1;
          continue;
        }
        valid.push({
          id: makePhotoId(),
          name: file.name,
          size: file.size,
          type: file.type || 'image/png',
          url: URL.createObjectURL(file),
          file,
          isSample: false,
          revokeOnRemove: true,
          adjustment: {
            fitMode: 'contain',
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
          },
        });
      }

      if (rejectedCount > 0) {
        setUploadWarning(
          `${rejectedCount} file dilewati. Gunakan format JPG, JPEG, PNG, atau WEBP.`
        );
      } else {
        setUploadWarning(null);
      }

      if (valid.length > 0) {
        setPhotos((prev) => {
          const next = [...prev, ...valid];
          return next;
        });
        setSelectedPhotoId(valid[0].id);
        setPreviewTab('edited');
        showToast(`${valid.length} screenshot berhasil ditambahkan`);
      }
    },
    [showToast]
  );

  const handleRemovePhoto = useCallback(
    (id: string) => {
      setPhotos((prev) => {
        const target = prev.find((p) => p.id === id);
        if (target?.revokeOnRemove) {
          URL.revokeObjectURL(target.url);
          evictCachedImage(target.url);
        }
        const next = prev.filter((p) => p.id !== id);
        if (selectedPhotoId === id) {
          setSelectedPhotoId(next[0]?.id ?? null);
        }
        return next;
      });
      setResults((prev) => {
        const removed = prev.find((r) => r.photoId === id);
        if (removed) URL.revokeObjectURL(removed.outputUrl);
        return prev.filter((r) => r.photoId !== id);
      });
    },
    [selectedPhotoId]
  );

  const handleClearAll = useCallback(() => {
    photos.forEach((p) => {
      if (p.revokeOnRemove) {
        URL.revokeObjectURL(p.url);
        evictCachedImage(p.url);
      }
    });
    results.forEach((r) => URL.revokeObjectURL(r.outputUrl));
    setPhotos([]);
    setResults([]);
    setSelectedPhotoId(null);
    setUploadWarning(null);
    setProgressCurrent(0);
    setProgressTotal(0);
    showToast('Semua foto sementara dibersihkan dari browser');
  }, [photos, results, showToast]);

  const handleWatermarkChange = useCallback(
    (patch: Partial<OverlayTransform>) => {
      if (selectedPhoto?.adjustment.watermarkOverride) {
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === selectedPhoto.id
              ? {
                  ...p,
                  adjustment: {
                    ...p.adjustment,
                    watermarkOverride: {
                      ...(p.adjustment.watermarkOverride ?? template.watermark),
                      ...patch,
                    },
                  },
                }
              : p
          )
        );
      } else {
        setTemplate((prev) => ({
          ...prev,
          watermark: { ...prev.watermark, ...patch },
        }));
      }
    },
    [selectedPhoto, template.watermark]
  );

  const handleResetWatermark = useCallback(() => {
    setTemplate((prev) => ({
      ...prev,
      watermark: { ...DEFAULT_TEMPLATE_CONFIG.watermark },
    }));
    if (selectedPhoto) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === selectedPhoto.id
            ? {
                ...p,
                adjustment: {
                  ...p.adjustment,
                  watermarkOverride: undefined,
                },
              }
            : p
        )
      );
    }
    showToast('Posisi watermark dikembalikan ke default');
  }, [selectedPhoto, showToast]);

  const handleAdjustmentChange = useCallback(
    (patch: Partial<PhotoAdjustment>) => {
      if (!selectedPhoto) return;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === selectedPhoto.id
            ? { ...p, adjustment: { ...p.adjustment, ...patch } }
            : p
        )
      );
    },
    [selectedPhoto]
  );

  const handleResetAdjustment = useCallback(() => {
    if (!selectedPhoto) return;
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === selectedPhoto.id
          ? {
              ...p,
              adjustment: {
                fitMode: 'contain',
                zoom: 1,
                offsetX: 0,
                offsetY: 0,
              },
            }
          : p
      )
    );
  }, [selectedPhoto]);

  const handleApplyAdjustmentToAll = useCallback(() => {
    if (!selectedPhoto) return;
    const base = {
      fitMode: selectedPhoto.adjustment.fitMode,
      zoom: selectedPhoto.adjustment.zoom,
      offsetX: selectedPhoto.adjustment.offsetX,
      offsetY: selectedPhoto.adjustment.offsetY,
    };
    setPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        adjustment: {
          ...p.adjustment,
          ...base,
        },
      }))
    );
    showToast('Penyesuaian screenshot diterapkan ke semua foto');
  }, [selectedPhoto, showToast]);

  // Batch process every uploaded screenshot sequentially into its own frame image
  const handleProcessAll = useCallback(async () => {
    if (photos.length === 0 || isProcessing) return;
    setIsProcessing(true);
    setProgressTotal(photos.length);
    setProgressCurrent(0);

    const oldResults = results;
    const nextResults: ProcessedResult[] = [];
    const failedNames: string[] = [];

    try {
      for (let i = 0; i < photos.length; i += 1) {
        const photo = photos[i];
        try {
          const { blob, width, height } = await renderTestimoniBlob(
            template,
            photo.url,
            photo.adjustment,
            exportFormat,
            photo.file
          );
          const outputUrl = URL.createObjectURL(blob);
          nextResults.push({
            photoId: photo.id,
            sourceName: photo.name,
            originalUrl: photo.url,
            outputUrl,
            blob,
            format: exportFormat,
            width,
            height,
            processedAt: Date.now(),
            adjustmentSnapshot: {
              ...photo.adjustment,
              watermarkOverride: photo.adjustment.watermarkOverride
                ? { ...photo.adjustment.watermarkOverride }
                : undefined,
            },
          });
          setResults([...nextResults]);
        } catch {
          failedNames.push(photo.name);
        }
        setProgressCurrent(i + 1);
        // Yield briefly to keep UI responsive during large mobile batches
        await new Promise((r) => window.setTimeout(r, 20));
      }

      if (nextResults.length > 0) {
        // Safely revoke previous batch Object URLs only after new valid ones replace them
        oldResults.forEach((r) => URL.revokeObjectURL(r.outputUrl));
      }

      if (failedNames.length > 0 && nextResults.length > 0) {
        showToast(
          `${nextResults.length} selesai, ${failedNames.length} gagal dimuat (${failedNames[0]})`
        );
      } else if (failedNames.length > 0 && nextResults.length === 0) {
        showToast(`Gagal memuat gambar (${failedNames[0]}). Pastikan file berformat JPG/PNG/WEBP.`);
      } else {
        showToast(`${nextResults.length} testimoni selesai diproses!`);
      }
    } finally {
      setIsProcessing(false);
    }
  }, [photos, isProcessing, results, template, exportFormat, showToast]);

  // Download single active preview (renders fresh if not processed yet)
  const handleDownloadSingle = useCallback(async () => {
    if (!selectedPhoto) return;
    try {
      const idx = photos.findIndex((p) => p.id === selectedPhoto.id);
      const existing = results.find((r) => r.photoId === selectedPhoto.id);
      const filename = formatProofFilename(idx >= 0 ? idx + 1 : 1, exportFormat);

      if (existing && existing.format === exportFormat) {
        downloadBlob(existing.blob, filename);
      } else {
        const { blob } = await renderTestimoniBlob(
          template,
          selectedPhoto.url,
          selectedPhoto.adjustment,
          exportFormat,
          selectedPhoto.file
        );
        downloadBlob(blob, filename);
      }
      showToast(`Mengunduh ${filename}`);
    } catch {
      showToast('Gagal mengunduh gambar.');
    }
  }, [selectedPhoto, photos, results, exportFormat, template, showToast]);

  const handleDownloadAllDirect = useCallback(async () => {
    if (results.length === 0 || isSavingAll || isProcessing) return;
    setIsSavingAll(true);
    setSaveProgressTotal(results.length);
    setSaveProgressCurrent(0);
    try {
      const count = await downloadAllDirectly(results, exportFormat, (current, total) => {
        setSaveProgressCurrent(current);
        setSaveProgressTotal(total);
      });
      showToast(
        count === 1
          ? '1 foto disimpan langsung sebagai gambar!'
          : `${count} foto dikirim ke Download/Galeri satu per satu!`
      );
    } catch {
      showToast('Gagal menyimpan gambar.');
    } finally {
      setIsSavingAll(false);
      setSaveProgressCurrent(0);
      setSaveProgressTotal(0);
    }
  }, [results, isSavingAll, isProcessing, exportFormat, showToast]);

  const handleShareAll = useCallback(async () => {
    if (results.length === 0 || isSavingAll || isProcessing) return;
    try {
      const status = await shareAllImages(results, exportFormat);
      if (status === 'shared') {
        showToast('Gambar berhasil dibagikan untuk disimpan ke galeri!');
      } else if (status === 'unsupported') {
        showToast('Browser ini belum mendukung simpan via Bagikan. Gunakan Download Semua.');
      }
    } catch {
      showToast('Gagal membuka menu Bagikan. Gunakan tombol Download Semua.');
    }
  }, [results, isSavingAll, isProcessing, exportFormat, showToast]);

  const handleDownloadResultById = useCallback(
    (photoId: string) => {
      const idx = results.findIndex((r) => r.photoId === photoId);
      if (idx < 0) return;
      const target = results[idx];
      const filename = formatProofFilename(idx + 1, target.format || exportFormat);
      downloadBlob(target.blob, filename);
      showToast(`Menyimpan ${filename}`);
    },
    [results, exportFormat, showToast]
  );

  const canShareAll = useMemo(
    () => canShareFiles(results, exportFormat),
    [results, exportFormat]
  );

  // Re-edit a single processed result cleanly without repeating the full batch
  const handleSaveSingleEdit = useCallback(
    async (photoId: string, nextAdjustment: PhotoAdjustment) => {
      const photo = photos.find((p) => p.id === photoId);
      if (!photo) return;

      const { blob, width, height } = await renderTestimoniBlob(
        template,
        photo.url,
        nextAdjustment,
        exportFormat,
        photo.file
      );
      const outputUrl = URL.createObjectURL(blob);

      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, adjustment: nextAdjustment } : p))
      );

      setResults((prev) =>
        prev.map((r) => {
          if (r.photoId !== photoId) return r;
          URL.revokeObjectURL(r.outputUrl);
          return {
            ...r,
            outputUrl,
            blob,
            format: exportFormat,
            width,
            height,
            processedAt: Date.now(),
            adjustmentSnapshot: nextAdjustment,
          };
        })
      );

      setSelectedPhotoId(photoId);
      showToast('Perubahan disimpan untuk foto tersebut');
    },
    [photos, template, exportFormat, showToast]
  );

  const handleDeleteResult = useCallback(
    (photoId: string) => {
      setResults((prev) => {
        const target = prev.find((r) => r.photoId === photoId);
        if (target) URL.revokeObjectURL(target.outputUrl);
        return prev.filter((r) => r.photoId !== photoId);
      });
      showToast('Hasil testimoni dihapus dari galeri');
    },
    [showToast]
  );

  const handleReeditSelected = useCallback(() => {
    if (!selectedPhoto) return;
    const existing = results.find((r) => r.photoId === selectedPhoto.id);
    if (existing) {
      setComparePhotoId(existing.photoId);
    } else {
      setPreviewTab('edited');
      setToolMode('move');
      setDragTarget('screenshot');
      showToast('Seret screenshot di preview untuk mengatur posisinya');
    }
  }, [selectedPhoto, results, showToast]);

  const handleResetTemplate = useCallback(() => {
    setTemplate({
      ...DEFAULT_TEMPLATE_CONFIG,
      cutout: { ...DEFAULT_TEMPLATE_CONFIG.cutout },
      watermark: { ...DEFAULT_TEMPLATE_CONFIG.watermark },
      ornament: { ...DEFAULT_TEMPLATE_CONFIG.ornament },
    });
    showToast('Template dikembalikan ke desain asli Ayaa Store');
  }, [showToast]);

  const compareIndex = comparePhotoId
    ? results.findIndex((r) => r.photoId === comparePhotoId)
    : -1;
  const compareResult = compareIndex >= 0 ? results[compareIndex] : null;
  const comparePhoto = comparePhotoId
    ? photos.find((p) => p.id === comparePhotoId)
    : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        onOpenAdmin={() => setAdminOpen(true)}
        totalProcessed={results.length}
      />

      <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 pb-12 pt-1 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[430px_1fr] lg:gap-5">
          {/* Left Column: Upload + Controls + Process CTA */}
          <div className="space-y-3">
            <UploadCard
              photos={photos}
              selectedPhotoId={selectedPhoto?.id ?? null}
              processedIds={processedIds}
              onSelectPhoto={(id) => {
                setSelectedPhotoId(id);
                setPreviewTab('edited');
              }}
              onAddFiles={handleAddFiles}
              onRemovePhoto={handleRemovePhoto}
              onClearAll={handleClearAll}
              uploadWarning={uploadWarning}
            />

            <ControlsCard
              watermark={activeWatermark}
              hasWatermarkOverride={Boolean(selectedPhoto?.adjustment.watermarkOverride)}
              adjustment={activeAdjustment}
              toolMode={toolMode}
              dragTarget={dragTarget}
              onToolModeChange={setToolMode}
              onDragTargetChange={setDragTarget}
              onWatermarkChange={handleWatermarkChange}
              onResetWatermark={handleResetWatermark}
              onAdjustmentChange={handleAdjustmentChange}
              onApplyAdjustmentToAll={handleApplyAdjustmentToAll}
              onResetAdjustment={handleResetAdjustment}
              onProcessAll={() => void handleProcessAll()}
              isProcessing={isProcessing}
              progressCurrent={progressCurrent}
              progressTotal={progressTotal}
              photoCount={photos.length}
            />

            {/* Subtle footer note using only original user-provided watermark artwork preview */}
            <div className="hidden items-center gap-3.5 rounded-3xl border border-[#f5d4e5] bg-white/80 p-3.5 lg:flex">
              {template.watermarkUrl && (
                <img
                  src={template.watermarkUrl}
                  alt="Ilustrasi asli Ayaa Store"
                  className="h-16 w-16 shrink-0 object-contain"
                />
              )}
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#5e2f56]">
                  Terima kasih sudah memilih Ayaa Store
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#856789]">
                  Semua screenshot customer diproses langsung di perangkatmu dan tidak pernah diunggah ke server.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Live Preview + Action Bar + Processed Gallery */}
          <PreviewPanel
            template={template}
            selectedPhoto={selectedPhoto}
            activeWatermark={activeWatermark}
            activeAdjustment={activeAdjustment}
            previewTab={previewTab}
            onPreviewTabChange={setPreviewTab}
            toolMode={toolMode}
            dragTarget={dragTarget}
            onDragWatermark={({ x, y }) => handleWatermarkChange({ x, y })}
            onZoomWatermark={(deltaPct) =>
              handleWatermarkChange({
                sizePct: Math.min(120, Math.max(25, activeWatermark.sizePct + deltaPct)),
              })
            }
            onDragScreenshot={({ offsetX, offsetY }) =>
              handleAdjustmentChange({ offsetX, offsetY })
            }
            onZoomScreenshot={(deltaZoom) =>
              handleAdjustmentChange({
                zoom: Math.min(2.2, Math.max(0.8, activeAdjustment.zoom + deltaZoom)),
              })
            }
            exportFormat={exportFormat}
            onExportFormatChange={setExportFormat}
            results={results}
            isSavingAll={isSavingAll}
            saveProgressCurrent={saveProgressCurrent}
            saveProgressTotal={saveProgressTotal}
            canShareAll={canShareAll}
            onDownloadSingle={() => void handleDownloadSingle()}
            onDownloadAllDirect={() => void handleDownloadAllDirect()}
            onShareAll={() => void handleShareAll()}
            onDownloadResult={handleDownloadResultById}
            onReeditSelected={handleReeditSelected}
            onResetWorkspace={handleClearAll}
            onOpenCompare={(id) => setComparePhotoId(id)}
            onDeleteResult={handleDeleteResult}
            isProcessing={isProcessing}
          />
        </div>
      </main>

      {/* Soft pastel pink cloud footer */}
      <footer className="mt-auto border-t border-[#f6d5e6] bg-[#ffe8f3]/75 py-4 text-center text-xs font-bold text-[#8a5979]">
        Ayaa Store Testimoni Maker · Trusted since 2022 · Privasi terjaga (pemrosesan lokal)
      </footer>

      {/* Enlarged Before/After Compare & Single-Photo Edit Modal */}
      <CompareModal
        isOpen={Boolean(compareResult)}
        result={compareResult}
        sourceFile={comparePhoto?.file}
        indexOneBased={compareIndex + 1}
        template={template}
        initialAdjustment={
          comparePhoto?.adjustment ??
          compareResult?.adjustmentSnapshot ?? {
            fitMode: 'contain',
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
          }
        }
        exportFormat={exportFormat}
        onClose={() => setComparePhotoId(null)}
        onSaveSingleEdit={handleSaveSingleEdit}
        onDeleteResult={handleDeleteResult}
      />

      {/* Admin Template Management Modal */}
      <AdminPanelModal
        isOpen={adminOpen}
        template={template}
        onUpdateTemplate={setTemplate}
        onResetTemplate={handleResetTemplate}
        onClose={() => setAdminOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#ffc2de] bg-[#4b2d52] px-5 py-2.5 text-center text-xs font-bold text-white shadow-lg sm:text-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
