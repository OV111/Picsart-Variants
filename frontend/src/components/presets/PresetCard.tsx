import { MotionTransfer, ObjectSwap } from '@/components/icons';
import { cn } from 'cn';
import type { Template } from '@/lib/templates';

interface PresetCardProps {
  template: Template;
  onUse: (template: Template) => void;
}

/** Picsart preset card: 103×138 ratio, 16px radius, scale(1.02) on hover (off for reduced motion). */
export function PresetCard({ template, onUse }: PresetCardProps) {
  const ModeIcon = template.mode === 'motion' ? MotionTransfer : ObjectSwap;

  return (
    <button
      type="button"
      onClick={() => onUse(template)}
      title={template.description}
      className={cn(
        'group relative aspect-[103/138] w-full overflow-hidden rounded-card bg-gradient-to-br text-left transition-transform duration-150 motion-safe:hover:scale-[1.02]',
        template.gradient,
      )}
    >
      <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase">
        <ModeIcon className="size-3" />
        {template.mode === 'motion' ? 'Motion' : 'Swap'}
      </span>
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-8">
        <span className="line-clamp-2 text-sm font-semibold text-white">
          {template.title}
        </span>
      </span>
    </button>
  );
}
