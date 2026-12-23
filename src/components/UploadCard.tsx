import { useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, UploadCloud, X } from 'lucide-react';
import type { UploadedPhoto } from '../types/editor';

interface UploadCardProps {
  photos: UploadedPhoto[];
  selectedPhotoId: string | null;
  processedIds: Set<string>;
  onSelectPhoto: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onRemovePhoto: (id: string) => void;
  onClearAll: () => void;
  uploadWarning: string | null;
}

export function UploadCard({
  photos,
  selectedPhotoId,
  processedIds,
  onSelectPhoto,
  onAddFiles,
  onRemovePhoto,
  onClearAll,
  uploadWarning,
}: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      aria-labelledby="upload-heading"
      className="rounded-3xl border border-[#f5cfe2] bg-white/95 p-3.5 shadow-[0_8px_24px_-12px_rgba(166,95,140,0.22)] sm:p-4"
    >
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ffedf6] text-[#ff5fa2]">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2
            id="upload-heading"
            className="truncate font-display text-lg font-semibold text-[#5e2f56]"
          >
            Upload Screenshot
          </h2>
        </div>
        <span className="shrink-0 text-xs font-bold text-[#5a8b3e]">
          Multi-upload
        </span>
      </div>

      {/* Hidden native multiple file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
          }
        }}
        className="sr-only"
        aria-label="Pilih banyak foto screenshot dari galeri"
      />

      {/* Dropzone button */}
      <button
        type="button"
        onClick={openPicker}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-3.5 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa2] cursor-pointer ${
          isDragging
            ? 'border-[#ff5fa2] bg-[#fff0f7]'
            : 'border-[#f0bad5] bg-[#fff9fc] hover:border-[#ff86bb] hover:bg-[#fff2f8]'
        }`}
      >
        <UploadCloud className="mb-1.5 h-7 w-7 text-[#ff6fa9]" aria-hidden="true" />
        <span className="text-sm font-extrabold text-[#5b3154]">
          Pilih foto dari galeri atau seret ke sini
        </span>
        <span className="mt-0.5 text-[11px] font-semibold text-[#8a6c8e]">
          JPG · JPEG · PNG · WEBP — tidak ada batas jumlah foto
        </span>
      </button>

      {uploadWarning && (
        <p role="alert" className="mt-2.5 text-xs font-bold text-[#c23b5a]">
          {uploadWarning}
        </p>
      )}

      {/* Selected count & Clear all */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#5d375a] tabular-nums sm:text-sm">
          Foto terpilih: <span className="text-[#e2458a]">{photos.length} gambar</span>
        </p>
        {photos.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f2c6da] bg-white px-2.5 py-1 text-xs font-bold text-[#b83873] transition-colors hover:bg-[#fff0f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus Semua</span>
          </button>
        )}
      </div>

      {/* Thumbnail strip */}
      <div className="mt-2.5 grid grid-cols-4 gap-2">
        {photos.map((photo, idx) => {
          const isSelected = photo.id === selectedPhotoId;
          const isDone = processedIds.has(photo.id);
          return (
            <div key={photo.id} className="group relative">
              <button
                type="button"
                onClick={() => onSelectPhoto(photo.id)}
                aria-label={`Pilih screenshot ${idx + 1}: ${photo.name}`}
                aria-pressed={isSelected}
                className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa2] cursor-pointer ${
                  isSelected
                    ? 'border-[#ff5fa2] ring-2 ring-[#ffc4df]'
                    : 'border-[#edd3e2] hover:border-[#f39dc4]'
                }`}
              >
                <img
                  src={photo.url}
                  alt={photo.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
                {photo.isSample && (
                  <span className="absolute right-0 bottom-0 left-0 bg-[#5b3154]/80 py-0.5 text-[10px] font-bold text-white">
                    Contoh
                  </span>
                )}
                {!photo.isSample && isDone && (
                  <span className="absolute right-0 bottom-0 left-0 bg-[#2e8555]/85 py-0.5 text-[10px] font-bold text-white">
                    Selesai
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onRemovePhoto(photo.id)}
                aria-label={`Hapus foto ${photo.name}`}
                className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#ff5f98] text-white shadow-sm transition-transform hover:scale-110 hover:bg-[#e53e7b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#5b3154] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}

        {/* Add more tile */}
        <button
          type="button"
          onClick={openPicker}
          className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#eabbd3] bg-[#fff9fc] px-1 text-center text-[#99537c] transition-colors hover:border-[#ff6ca8] hover:bg-[#fff0f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa2] cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="text-[11px] leading-tight font-bold">
            Tambah Lagi
          </span>
        </button>
      </div>
    </section>
  );
}
