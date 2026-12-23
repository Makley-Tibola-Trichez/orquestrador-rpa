import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@repo/shared'
import type { ConfirmDialogProps } from './confirm-dialog.models'

/**
 * Confirmação de ação destrutiva. Não conhece a API e nunca controla a própria
 * visibilidade: quem consome decide quando renderizá-lo e fecha em `onClose`.
 */
export const ConfirmDialog = ({
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) => {
  const handleOpenChange = (open: boolean) => {
    if (open || loading) return
    onClose()
  }

  return (
    <AlertDialog open onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="destructive" loading={loading} onClick={onConfirm}>
            {loading ? 'Aguarde…' : confirmLabel}
          </Button>
          <Button variant="ghost" disabled={loading} onClick={onClose}>
            {cancelLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
