import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Upload } from '@/components/icons';
import { cn } from 'cn';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface UploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accept: string;
  multiple?: boolean;
  /** Formats/limits line under the drop zone, e.g. "MP4, MOV or WebM". */
  hint: string;
  onFiles: (files: File[]) => void;
}

export function UploadDialog({
  open,
  onOpenChange,
  accept,
  multiple = false,
  hint,
  onFiles,
}: UploadDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function submit(files: File[]) {
    if (!files.length) return;
    onFiles(multiple ? files : files.slice(0, 1));
    onOpenChange(false);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    submit(Array.from(event.target.files ?? []));
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    submit(Array.from(event.dataTransfer.files ?? []));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload from device</DialogTitle>
          <DialogDescription>
            Everything you upload from your device lands here, so you can use it again without
            uploading it twice.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept={accept}
          className="hidden"
          onChange={handleChange}
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'flex h-40 flex-col items-center justify-center gap-2 rounded-control border border-dashed border-pill-border text-muted-foreground transition-colors duration-200 hover:border-white hover:bg-white/[0.04] hover:text-white',
            dragging && 'border-white bg-white/[0.04] text-white',
          )}
        >
          <Upload className="size-6" />
          <span className="text-sm font-semibold">Upload from device</span>
          <span className="text-xs font-normal">Click or drag & drop · {hint}</span>
        </button>
      </DialogContent>
    </Dialog>
  );
}
