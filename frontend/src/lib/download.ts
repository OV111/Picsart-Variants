/** Save a remote file. Falls back to opening it in a new tab if the fetch is blocked (CORS). */
export async function downloadFile(url: string, filename: string): Promise<void> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/** "my clip.final.mp4" + 2 → "my-clip.final-v2.mp4" */
export function variationFilename(sourceName: string, index: number): string {
  const base = sourceName.replace(/\.[^.]+$/, '').replace(/\s+/g, '-') || 'variation';
  return `${base}-v${index + 1}.mp4`;
}
