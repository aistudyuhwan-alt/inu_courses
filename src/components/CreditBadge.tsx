export function CreditBadge({ credits }: { credits: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-200/60 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
      {credits}학점
    </span>
  )
}
