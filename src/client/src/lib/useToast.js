import { useCallback } from 'react'
import { useAppDispatch } from '../app/hooks'
import { pushToast } from '../features/ui/uiSlice'

/** `const toast = useToast(); toast('Listing posted!')` */
export function useToast() {
  const dispatch = useAppDispatch()
  return useCallback(
    (message, tone = 'success') => {
      dispatch(pushToast(message, tone))
    },
    [dispatch],
  )
}
