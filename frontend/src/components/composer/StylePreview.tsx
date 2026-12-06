import { useEffect, useRef, useState } from 'react';
import { cn } from 'cn';
import { stylePreviewSrc } from '@/lib/style-presets';

interface StylePreviewProps {
  id: string;
  playing: boolean;
  className?: string;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const StylePreview = ({ id, playing, className }: StylePreviewProps) => {
  const { still, video } = stylePreviewSrc(id);
  const videoRef = useRef<HTMLVideoElement>(null);
  // The video is only mounted after the first hover, so 15 tiles don't download 15 clips on open.
  const [wanted, setWanted] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = playing && !failed && !reducedMotion();

  if (active && !wanted) setWanted(true);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (active) {
      element.play().catch(() => {
        // Interrupted by a fast hover-out; the next hover retries.
      });
    } else {
      element.pause();
      element.currentTime = 0;
    }
  }, [active, wanted]);

  return (
    <span className={cn('block overflow-hidden bg-white/[0.04]', className)}>
      <img src={still} alt="" loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
      {wanted && !failed && (
        <video
          ref={videoRef}
          src={video}
          muted
          loop
          playsInline
          preload="none"
          onError={() => setFailed(true)}
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-200',
            active ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </span>
  );
};

export default StylePreview;
