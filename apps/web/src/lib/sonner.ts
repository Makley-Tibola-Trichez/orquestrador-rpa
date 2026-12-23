import { toast as sonner } from 'sonner'

// Wrapper único de toasts do app (frontend-dados). Nunca importe `sonner` direto nos módulos.
export const toast = {
  success: (mensagem: string) => sonner.success(mensagem),
  error: (mensagem: string) => sonner.error(mensagem),
  warning: (mensagem: string) => sonner.warning(mensagem),
  info: (mensagem: string) => sonner.info(mensagem),
}
