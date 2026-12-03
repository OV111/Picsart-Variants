import { PresetCard } from '@/components/presets';
import { templates, type Template } from '@/lib/templates';

interface EmptyStateProps {
  onUseTemplate: (template: Template) => void;
}

export function EmptyState({ onUseTemplate }: EmptyStateProps) {
  return (
    <div>
      <h1 className="text-[32px] leading-[40px] font-semibold tracking-tight sm:text-[42px] sm:leading-[50px]">
        Start Creating
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Upload a clip, describe the change — the motion stays.
      </p>

      <h2 className="mt-10 text-[22px] font-bold">Quick start presets</h2>
      <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {templates.map((template) => (
          <PresetCard key={template.id} template={template} onUse={onUseTemplate} />
        ))}
      </div>
    </div>
  );
}
