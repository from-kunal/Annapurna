import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { dismissToast } from '../features/ui/uiSlice'

function ToastItem({ toast }) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const id = setTimeout(() => dispatch(dismissToast(toast.id)), 2800)
    return () => clearTimeout(id)
  }, [dispatch, toast.id])

  return (
    <div className="toast toast-show" role="status" aria-live="polite">
      {toast.message}
    </div>
  )
}

/** Only the newest toast is shown — matches the single-toast preview design. */
export default function ToastHost() {
  const toasts = useAppSelector((state) => state.ui.toasts)
  const latest = toasts[toasts.length - 1]
  return latest ? <ToastItem key={latest.id} toast={latest} /> : null
}
