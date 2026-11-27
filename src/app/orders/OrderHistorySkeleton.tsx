export function OrderHistorySkeleton({ fullPage = false }: { fullPage?: boolean }) {
  return (
    <div role="status" className={fullPage ? 'min-h-screen bg-zinc-100 px-3 py-4 sm:px-6 sm:py-6' : undefined}>
      <span className="sr-only">주문내역을 불러오는 중입니다.</span>
      <div aria-hidden="true" className="mx-auto max-w-6xl space-y-4 motion-safe:animate-pulse">
        {fullPage && (
          <>
            <div className="mb-7 h-14 rounded-2xl border border-zinc-200 bg-white" />
            <div className="h-8 w-32 rounded-lg bg-zinc-200" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-28 rounded-2xl border border-zinc-200 bg-white" />
              ))}
            </div>
            <div className="h-16 rounded-2xl border border-zinc-200 bg-white" />
          </>
        )}
        {[0, 1].map((index) => (
          <div key={index} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="h-4 w-36 rounded bg-zinc-200" />
            <div className="h-12 rounded-lg bg-zinc-100" />
            <div className="h-4 w-24 rounded bg-zinc-200" />
          </div>
        ))}
      </div>
    </div>
  )
}
