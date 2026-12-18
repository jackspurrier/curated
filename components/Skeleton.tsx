/** Placeholder shapes shown the instant you tap, while the page loads. */
export function FeedSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="safe-top px-5 py-3">
        <div className="h-8 w-36 rounded-lg bg-panel" />
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-4 border-b border-line/60 px-5 py-5">
          <div className="h-[84px] w-[84px] shrink-0 rounded-md bg-panel" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3 w-24 rounded bg-panel" />
            <div className="h-5 w-3/4 rounded bg-panel" />
            <div className="h-3 w-1/2 rounded bg-panel" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HeroSkeleton({ round = false }: { round?: boolean }) {
  return (
    <div className="animate-pulse px-5" aria-busy="true" aria-label="Loading">
      <div className="safe-top" />
      <div className={`mx-auto mt-14 bg-panel ${round ? "h-[136px] w-[136px] rounded-full" : "aspect-square w-[64%] max-w-[300px] rounded-xl"}`} />
      <div className="mx-auto mt-6 h-9 w-2/3 rounded-lg bg-panel" />
      <div className="mx-auto mt-3 h-4 w-1/3 rounded bg-panel" />
      <div className="mt-6 h-14 rounded-2xl bg-panel" />
      <div className="mt-6 h-32 rounded-3xl bg-panel" />
    </div>
  );
}
