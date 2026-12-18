import type { ReactNode } from 'react'
import Modal from './Modal'
import Button from './Button'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', danger, onConfirm, onCancel }: Props) {
  return (
    <Modal
      open={open} onClose={onCancel} title={title} size="sm"
      footer={<>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
      </>}
    >
      <div className="text-sm text-gray-600">{children}</div>
    </Modal>
  )
}
