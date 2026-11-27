'use client'

import { useId, type ReactNode, type Ref } from 'react'

export function AdminConfirmation({ dialogRef, title, children, busy, error, onConfirm, onClose }: {
  dialogRef: Ref<HTMLDialogElement>
  title: string
  children: ReactNode
  busy: boolean
  error: string
  onConfirm: () => void
  onClose: () => void
}) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={descriptionId}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/55"
      onCancel={(event) => { if (busy) event.preventDefault() }} onClose={onClose}>
      <h3 id={titleId} className="text-xl font-bold">{title}</h3>
      <div id={descriptionId} className="mt-2 wrap-anywhere text-sm text-zinc-700">{children}</div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={(event) => event.currentTarget.closest('dialog')?.close()}
          className="rounded-lg border border-zinc-200 px-4 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50">돌아가기</button>
        <button type="button" disabled={busy} onClick={onConfirm}
          className="rounded-lg bg-indigo-800 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {busy ? '처리 중…' : '확인'}
        </button>
      </div>
    </dialog>
  )
}
