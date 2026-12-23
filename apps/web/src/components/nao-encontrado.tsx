import { Button } from '@repo/shared'
import { useRouter } from '@tanstack/react-router'
import { SearchX } from 'lucide-react'

// Error boundary de 404: volta para a tela anterior
export const NaoEncontrado = () => {
  const router = useRouter()

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <SearchX className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço acessado não existe.</p>
      <Button variant="outline" onClick={() => router.history.back()}>
        Voltar
      </Button>
    </div>
  )
}
