import { useState, type FormEvent } from 'react';
import {
  Loader2,
  Mountain,
  Package,
  Palette,
  Shirt,
  Sparkles,
  Sun,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type {
  CreateJobInput,
  TransformationType,
  Video,
} from '@/lib/types';

interface TransformationOption {
  value: TransformationType;
  label: string;
  hint: string;
  icon: LucideIcon;
}

const TRANSFORMATIONS: TransformationOption[] = [
  {
    value: 'PRODUCT',
    label: 'Product',
    hint: 'Swap or restyle objects',
    icon: Package,
  },
  {
    value: 'CLOTHING',
    label: 'Clothing',
    hint: 'Change outfit or look',
    icon: Shirt,
  },
  {
    value: 'BACKGROUND',
    label: 'Background',
    hint: 'Replace the environment',
    icon: Mountain,
  },
  {
    value: 'LIGHTING',
    label: 'Lighting',
    hint: 'Relight the scene',
    icon: Sun,
  },
  {
    value: 'STYLE',
    label: 'Style',
    hint: 'Apply a visual style',
    icon: Palette,
  },
  {
    value: 'OTHER',
    label: 'Other',
    hint: 'Describe your own change',
    icon: Wand2,
  },
];

const PRESETS = [
  'Swap the product with a matte black version',
  'Change the background to a sunlit beach',
  'Restyle the outfit as modern streetwear',
  'Make it a neon night scene',
];

const VARIATION_COUNTS = [2, 3, 4, 6];

interface TransformationPanelProps {
  video: Video;
  isGenerating: boolean;
  mock: boolean;
  onGenerate: (input: CreateJobInput) => void;
}

export function TransformationPanel({
  video,
  isGenerating,
  mock,
  onGenerate,
}: TransformationPanelProps) {
  const [type, setType] = useState<TransformationType>('PRODUCT');
  const [prompt, setPrompt] = useState('');
  const [count, setCount] = useState(4);

  const canSubmit = prompt.trim().length > 0 && !isGenerating;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    onGenerate({
      videoId: video.id,
      transformationType: type,
      prompt: prompt.trim(),
      variationCount: count,
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Transformation</CardTitle>
        <CardDescription>
          Pick what to change, then describe the result.
        </CardDescription>
        <CardAction>
          <Badge variant="outline">Step 2</Badge>
        </CardAction>
      </CardHeader>

      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label>What should change?</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TRANSFORMATIONS.map((option) => {
                const Icon = option.icon;
                const selected = type === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setType(option.value)}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                      selected
                        ? 'border-violet-500 bg-violet-500/5 ring-1 ring-violet-500'
                        : 'border-border hover:border-violet-300 hover:bg-muted/50',
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-5',
                        selected ? 'text-violet-600' : 'text-muted-foreground',
                      )}
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground">
                        {option.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="prompt">Describe the change</Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {prompt.length}/500
              </span>
            </div>
            <Textarea
              id="prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              maxLength={500}
              rows={4}
              placeholder="e.g. Replace the white sneakers with black leather boots, keep the walk and camera motion identical."
            />
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setPrompt(preset)}
                >
                  {preset}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Variations</Label>
            <div className="inline-flex rounded-lg border p-0.5">
              {VARIATION_COUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={count === value}
                  onClick={() => setCount(value)}
                  className={cn(
                    'min-w-9 rounded-md px-3 py-1 text-sm font-medium transition-colors',
                    count === value
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={!canSubmit}
            className="h-11 w-full bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/20 hover:from-violet-500 hover:to-fuchsia-400"
          >
            {isGenerating ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Sparkles />
            )}
            {isGenerating
              ? 'Starting…'
              : `Generate ${count} variation${count === 1 ? '' : 's'}`}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            {mock
              ? 'Demo mode is on — results are simulated locally.'
              : 'Generation runs in the background. Results appear below when ready.'}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
