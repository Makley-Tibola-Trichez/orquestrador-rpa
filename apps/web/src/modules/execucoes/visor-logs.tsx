import { buttonVariants, cn } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { consultas } from '~/lib/consultas'
import { hora } from '~/lib/formato'

const PERTO_DO_FIM = 40

/** Log da tentativa, ao vivo. Acompanha o fim enquanto a pessoa não rolar para cima. */
export const VisorLogs = ({
  execucaoId,
  tentativaId,
  aoVivo,
}: {
  execucaoId: string
  tentativaId: string
  aoVivo: boolean
}) => {
  const { data: linhas = [], isPending } = useQuery(consultas.logs(execucaoId, tentativaId, aoVivo))
  const caixa = useRef<HTMLDivElement>(null)
  const seguir = useRef(true)
  const ultima = linhas.at(-1)?.sequencia

  useEffect(() => {
    if (seguir.current && ultima !== undefined) caixa.current?.scrollTo({ top: caixa.current.scrollHeight })
  }, [ultima])

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">Log</h2>
        <a
          href={`/api/execucoes/${execucaoId}/logs/download?tentativaId=${tentativaId}`}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <Download aria-hidden /> Baixar completo
        </a>
      </div>
      <div
        ref={caixa}
        role="log"
        aria-label="Log da execução"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- área rolável precisa de foco pelo teclado
        tabIndex={0}
        onScroll={({ currentTarget: c }) => {
          seguir.current = c.scrollHeight - c.scrollTop - c.clientHeight < PERTO_DO_FIM
        }}
        className="h-112 overflow-auto rounded-card bg-gray-900 p-4 font-mono text-xs leading-5 text-gray-100"
      >
        {linhas.length === 0 ? <p>{isPending ? 'Carregando...' : 'Nenhuma linha até agora.'}</p> : null}
        {linhas
          .filter((linha) => !linha.texto.startsWith('@rpa '))
          .map((linha) => (
            <div key={linha.sequencia} className="flex gap-3 whitespace-pre-wrap">
              <time className="shrink-0 text-gray-400 select-none">{hora(linha.em)}</time>
              <span
                className={cn(
                  'min-w-0 break-words',
                  linha.nivel === 'erro' && 'text-red-300',
                  linha.nivel === 'sistema' && 'text-amber-200',
                )}
              >
                {linha.texto}
              </span>
            </div>
          ))}
      </div>
    </section>
  )
}
