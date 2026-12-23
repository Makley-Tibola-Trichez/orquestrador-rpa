import { buttonVariants } from '@repo/shared'
import { createFileRoute } from '@tanstack/react-router'
import { Bot } from 'lucide-react'
import { z } from 'zod'

const Entrar = () => {
  const { destino } = Route.useSearch()
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-card bg-card p-8 text-center shadow-low">
        <Bot className="size-12 text-primary" aria-hidden />
        <div>
          <h1 className="text-2xl font-bold">Orquestrador de RPA</h1>
          <p className="mt-1 text-muted-foreground">Entre para acompanhar as automações.</p>
        </div>
        <a
          href={`/api/sessao/entrar?destino=${encodeURIComponent(destino)}`}
          className={buttonVariants({ className: 'w-full' })}
        >
          Entrar
        </a>
      </div>
    </main>
  )
}

export const Route = createFileRoute('/entrar')({
  validateSearch: z.object({ destino: z.string().catch('/').default('/') }),
  component: Entrar,
})
