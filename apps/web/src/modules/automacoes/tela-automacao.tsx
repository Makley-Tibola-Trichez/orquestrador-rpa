import { PageHeader } from '@repo/global'
import { Button, buttonVariants, Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/shared'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ExternalLink, Play } from 'lucide-react'
import { useState } from 'react'
import { Excluir } from '~/components/excluir'
import { consultas } from '~/lib/consultas'
import { dataHora, TIPOS } from '~/lib/formato'
import { ListaAgendamentos } from '../agendamentos/lista-agendamentos'
import { ListaExecucoes } from '../execucoes/lista-execucoes'
import { DialogAutomacao } from './dialog-automacao'
import { Codigo } from './codigo'
import { DialogExecutarAutomacao } from './dialog-executar'
import { SegredosAutomacao } from './segredos-automacao'
import { Situacao } from './tela-automacoes'

export const TelaAutomacao = ({ id }: { id: string }) => {
  const { data: a } = useSuspenseQuery(consultas.automacao(id))
  const navegar = useNavigate()
  const [dialogo, setDialogo] = useState<'editar' | 'excluir' | 'executar'>()
  const fechar = () => setDialogo(undefined)
  const agendada = a.tipo === 'agendada'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={a.nome}
        description={[
          TIPOS[a.tipo],
          a.area,
          a.processo,
          ...(agendada ? [`próxima execução: ${dataHora(a.proximaEm)}`] : []),
        ].join(' · ')}
        breadcrumb={['Automações', a.nome]}
        actions={
          <>
            {a.gitlabUrl ? (
              <a
                href={a.gitlabUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline' })}
              >
                <ExternalLink aria-hidden /> GitLab
              </a>
            ) : null}
            <Button variant="outline" onClick={() => setDialogo('excluir')}>
              Excluir
            </Button>
            <Button variant="outline" onClick={() => setDialogo('editar')}>
              Editar
            </Button>
            {a.tipo === 'fila' ? (
              <Link to="/filas/$id" params={{ id }} className={buttonVariants()}>
                Ver fila
              </Link>
            ) : null}
            {a.tipo === 'execucao' ? (
              <Button disabled={!a.ativo} onClick={() => setDialogo('executar')}>
                <Play aria-hidden /> Executar
              </Button>
            ) : null}
          </>
        }
      />
      <Situacao a={a} />
      {a.descricao ? <p>{a.descricao}</p> : null}
      <Tabs key={a.tipo} defaultValue={agendada ? 'agendamentos' : 'execucoes'}>
        <TabsList variant="line">
          {agendada ? <TabsTrigger value="agendamentos">Agendamentos</TabsTrigger> : null}
          <TabsTrigger value="execucoes">Execuções</TabsTrigger>
          <TabsTrigger value="codigo">Código e comando</TabsTrigger>
          <TabsTrigger value="segredos">Segredos</TabsTrigger>
        </TabsList>
        <TabsContent value="agendamentos">
          <ListaAgendamentos automacaoId={id} />
        </TabsContent>
        <TabsContent value="execucoes">
          <ListaExecucoes automacaoId={id} />
        </TabsContent>
        <TabsContent value="codigo">
          <Codigo automacao={a} />
        </TabsContent>
        <TabsContent value="segredos">
          <SegredosAutomacao id={id} />
        </TabsContent>
      </Tabs>
      {dialogo === 'editar' ? <DialogAutomacao editando={a} fechar={fechar} /> : null}
      {dialogo === 'executar' ? <DialogExecutarAutomacao a={a} fechar={fechar} /> : null}
      {dialogo === 'excluir' ? (
        <Excluir
          recurso="automacoes"
          item={a}
          fechar={fechar}
          aoExcluir={() => void navegar({ to: '/automacoes', replace: true })}
        />
      ) : null}
    </div>
  )
}
