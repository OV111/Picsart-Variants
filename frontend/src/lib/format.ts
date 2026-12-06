export const formatDuration = (
  seconds: number | null | undefined,
): string => {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '—';
  }

  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
};

export const formatResolution = (
  width: number | null | undefined,
  height: number | null | undefined,
): string => {
  if (!width || !height) return '—';
  return `${width} × ${height}`;
};

export const formatBytes = (bytes: number | null | undefined): string => {
  if (!bytes) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 && unit > 0 ? 1 : 0)} ${units[unit]}`;
};

export const formatRelativeTime = (iso: string): string => {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
};

/** 1920×1080 → "16:9"; snaps to common ratios within 3%, else a decimal ratio like "1.89:1". */
export const aspectLabel = (
  width: number | null | undefined,
  height: number | null | undefined,
): string | null => {
  if (!width || !height) return null;
  const ratio = width / height;
  const common: Array<[string, number]> = [
    ['16:9', 16 / 9],
    ['9:16', 9 / 16],
    ['1:1', 1],
    ['4:3', 4 / 3],
    ['3:4', 3 / 4],
    ['21:9', 21 / 9],
    ['4:5', 4 / 5],
  ];
  const match = common.find(([, value]) => Math.abs(ratio - value) / value < 0.03);
  if (match) return match[0];
  // A reduced fraction of odd sizes reads as noise (848×448 → "53:28").
  const decimal = (value: number) => String(Number(value.toFixed(2)));
  return ratio >= 1 ? `${decimal(ratio)}:1` : `1:${decimal(1 / ratio)}`;
};
