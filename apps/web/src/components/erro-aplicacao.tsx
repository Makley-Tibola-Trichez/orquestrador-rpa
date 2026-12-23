import { Button } from '@repo/shared'
import { TriangleAlert } from 'lucide-react'

// Error boundary de aplicação: captura bugs e oferece recarregar
export const ErroAplicacao = () => (
  <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
    <TriangleAlert className="size-10 text-destructive" aria-hidden />
    <h1 className="text-2xl font-bold">Algo deu errado</h1>
    <p className="text-muted-foreground">Recarregue a página para tentar de novo.</p>
    <Button onClick={() => window.location.reload()}>Recarregar</Button>
  </div>
)
