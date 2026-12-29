import type { EstadoItem, Fila } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  buttonVariants,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
} from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { SeloItem } from '~/components/estado-execucao'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora, ESTADOS_DO_ITEM } from '~/lib/formato'

const ACOES: Array<{ acao: string; rotulo: string; em: EstadoItem[] }> = [
  {
    acao: 'cancelar',
    rotulo: 'Cancelar item',
    em: ['recebido', 'disponivel', 'em_andamento', 'falhou', 'em_revisao'],
  },
  { acao: 'concluir', rotulo: 'Marcar como concluído', em: ['falhou', 'em_revisao'] },
  { acao: 'reabrir', rotulo: 'Reabrir', em: ['falhou', 'em_revisao', 'concluido', 'cancelado'] },
]

const AVISOS: Partial<Record<EstadoItem, string>> = {
  em_revisao:
    'O programa começou e não terminou direito. Confira no sistema de destino se a ação foi feita: se foi, marque como concluído; se não, reabra.',
  em_andamento: 'Cancelar encerra o programa na VM e manda o item para revisão.',
  concluido: 'Reabrir faz a automação tratar este item de novo.',
}

interface DialogItemProps {
  fila: Fila
  id: string
  fechar: () => void
}

/** Conteúdo, histórico e decisões sobre um item. */
export const DialogItem = ({ fila, id, fechar }: DialogItemProps) => {
  const { data: item, error } = useQuery(consultas.item(fila.id, id))
  const [motivo, setMotivo] = useState('')
  const agir = useAcao((acao: string) => api.post(`filas/${fila.id}/itens/${id}/${acao}`, { motivo }), {
    recursos: ['filas', 'execucoes'],
    sucesso: 'Pedido registrado.',
    aoConcluir: () => setMotivo(''),
  })
  const aviso = item && AVISOS[item.estado]

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-w-190">
        <DialogHeader>
          <DialogTitle className="break-all">{item?.referencia ?? 'Item'}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-5">
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          ) : null}
          {item || error ? null : <Skeleton className="h-48 w-full" />}
          {item ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <SeloItem estado={item.estado} />
                <span>Prioridade {item.prioridade}</span>
                <span>
                  {item.tentativas} {item.tentativas === 1 ? 'tentativa' : 'tentativas'}
                </span>
                {item.execucaoId ? (
                  <Link
                    to="/execucoes/$id"
                    params={{ id: item.execucaoId }}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    Ver execução e log
                  </Link>
                ) : null}
              </div>
              {aviso ? (
                <Alert variant={item.estado === 'em_revisao' ? 'warning' : 'info'}>
                  <AlertDescription>{aviso}</AlertDescription>
                </Alert>
              ) : null}
              <section>
                <h3 className="mb-2 font-bold">Dados</h3>
                {item.dados ? (
                  <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
                    {JSON.stringify(item.dados, null, 2)}
                  </pre>
                ) : (
                  <p className="text-muted-foreground">Apagados 30 dias depois do fim do item.</p>
                )}
              </section>
              <section>
                <h3 className="mb-2 font-bold">Histórico</h3>
                <ol className="flex flex-col gap-2">
                  {item.historico.map((passo) => (
                    <li key={`${passo.em}-${passo.para}`}>
                      <span className="text-muted-foreground">{dataHora(passo.em)}</span>{' '}
                      {ESTADOS_DO_ITEM[passo.para].rotulo}
                      {passo.motivo ? `: ${passo.motivo}` : ''}
                      {['sistema', 'vm'].includes(passo.autor) ? '' : ` (${passo.autor})`}
                    </li>
                  ))}
                </ol>
              </section>
              <Input
                aria-label="Motivo da decisão"
                placeholder="Motivo da decisão (opcional)"
                maxLength={500}
                value={motivo}
                onChange={(evento) => setMotivo(evento.target.value)}
              />
            </>
          ) : null}
        </DialogBody>
        {item ? (
          <DialogFooter>
            {ACOES.filter(({ em }) => em.includes(item.estado)).map(({ acao, rotulo }) => (
              <Button
                key={acao}
                variant={acao === 'reabrir' ? 'primary' : 'outline'}
                disabled={agir.isPending}
                onClick={() => agir.mutate(acao)}
              >
                {rotulo}
              </Button>
            ))}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
