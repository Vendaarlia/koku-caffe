export function MenuCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-2xl border border-warm-border bg-surface p-3">
      <div className="size-[88px] shrink-0 animate-pulse rounded-2xl bg-warm-border/70 motion-reduce:animate-none" />
      <div className="flex-1 space-y-2 py-1">
        <div className="flex gap-1">
          <div className="h-4 w-16 animate-pulse rounded-full bg-warm-border/70 motion-reduce:animate-none" />
          <div className="h-4 w-14 animate-pulse rounded-full bg-warm-border/70 motion-reduce:animate-none" />
        </div>
        <div className="h-4 w-3/4 animate-pulse rounded bg-warm-border/70 motion-reduce:animate-none" />
        <div className="h-3 w-full animate-pulse rounded bg-warm-border/60 motion-reduce:animate-none" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-warm-border/60 motion-reduce:animate-none" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-4 w-20 animate-pulse rounded bg-warm-border/70 motion-reduce:animate-none" />
          <div className="size-11 animate-pulse rounded-full bg-warm-border/70 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

export function MenuLoading() {
  return (
    <div className="min-h-dvh bg-washi" aria-busy="true" aria-label="Memuat menu">
      <div className="sticky top-0 z-30 border-b border-warm-border bg-washi/95 backdrop-blur">
        <header className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.18em] text-vermilion uppercase">
              Modern Japanese Cafe
            </p>
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Koku Caffe
            </h1>
          </div>
          <span className="h-8 w-20 animate-pulse rounded-full bg-warm-border/80 motion-reduce:animate-none" />
        </header>

        <div className="mx-auto flex max-w-[480px] gap-2 px-4 pb-3">
          {[16, 20, 14, 16].map((width, index) => (
            <div
              key={index}
              className="h-11 animate-pulse rounded-full bg-warm-border/70 motion-reduce:animate-none"
              style={{ width: `${width * 4}px` }}
            />
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-[480px] px-4 pt-4 pb-16">
        <div className="mb-3 h-6 w-28 animate-pulse rounded bg-warm-border/70 motion-reduce:animate-none" />
        <div className="space-y-3">
          <MenuCardSkeleton />
          <MenuCardSkeleton />
          <MenuCardSkeleton />
          <MenuCardSkeleton />
        </div>
      </main>
    </div>
  );
}
