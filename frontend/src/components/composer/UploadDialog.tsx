import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Upload } from '@/components/icons';
import { cn } from 'cn';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface UploadDialogProps {
  open: boolean;
  title: string;
  onOpenChange: (open: boolean) => void;
  accept: string;
  multiple?: boolean;
  hint: string;
  onFiles: (files: File[]) => void;
}

const UploadDialog = ({
  open,
  title,
  onOpenChange,
  accept,
  multiple = false,
  hint,
  onFiles,
}: UploadDialogProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const submit = (files: File[]) => {
    if (!files.length) return;
    onFiles(multiple ? files : files.slice(0, 1));
    onOpenChange(false);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    submit(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    submit(Array.from(event.dataTransfer.files ?? []));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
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
          <span className="text-sm font-semibold">
            {dragging ? 'Drop to upload' : `Drop ${multiple ? 'files' : 'a file'} here or click to browse`}
          </span>
          <span className="text-xs font-normal">{hint}</span>
        </button>
      </DialogContent>
    </Dialog>
  );
};

export default UploadDialog;
