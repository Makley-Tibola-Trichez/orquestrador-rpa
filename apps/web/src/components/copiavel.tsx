import { Button } from '@repo/shared'
import { Copy } from 'lucide-react'
import { toast } from '~/lib/sonner'

/** Bloco de texto com botão de copiar. */
export const Copiavel = ({ titulo, texto }: { titulo: string; texto: string }) => {
  const copiar = () =>
    navigator.clipboard.writeText(texto).then(
      () => toast.success('Copiado.'),
      () => toast.error('Não foi possível copiar.'),
    )
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{titulo}</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => void copiar()}>
          <Copy aria-hidden /> Copiar
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{texto}</pre>
    </div>
  )
}
