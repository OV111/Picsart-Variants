/**
 * Mobile-only header. On desktop the sidebar carries the name and the boards,
 * so there is no top bar.
 */
export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4 lg:hidden">
      <span className="text-base font-bold tracking-tight">Picsart Variants</span>
      <span className="ml-auto rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-muted-foreground uppercase">
        Demo
      </span>
    </header>
  );
}
