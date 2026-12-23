import { PageHeader } from '@repo/global'
import { Button, buttonVariants, Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/shared'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Excluir } from '~/components/excluir'
import { consultas } from '~/lib/consultas'
import { dataHora } from '~/lib/formato'
import { ListaAgendamentos } from '../agendamentos/lista-agendamentos'
import { ListaExecucoes } from '../execucoes/lista-execucoes'
import { DialogAutomacao } from './dialog-automacao'
import { Instalacao } from './instalacao'
import { SegredosAutomacao } from './segredos-automacao'
import { Situacao } from './tela-automacoes'

export const TelaAutomacao = ({ id }: { id: string }) => {
  const { data: a } = useSuspenseQuery(consultas.automacao(id))
  const navegar = useNavigate()
  const [dialogo, setDialogo] = useState<'editar' | 'excluir'>()
  const fechar = () => setDialogo(undefined)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={a.nome}
        description={`${a.area} · ${a.processo} · próxima execução: ${dataHora(a.proximaEm)}`}
        breadcrumb={['Automações', a.chave]}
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
            <Button onClick={() => setDialogo('editar')}>Editar</Button>
          </>
        }
      />
      <Situacao a={a} />
      {a.descricao ? <p>{a.descricao}</p> : null}
      <Tabs defaultValue="agendamentos">
        <TabsList variant="line">
          <TabsTrigger value="agendamentos">Agendamentos</TabsTrigger>
          <TabsTrigger value="execucoes">Execuções</TabsTrigger>
          <TabsTrigger value="instalacao">Instalação</TabsTrigger>
          <TabsTrigger value="segredos">Segredos</TabsTrigger>
        </TabsList>
        <TabsContent value="agendamentos">
          <ListaAgendamentos automacaoId={id} />
        </TabsContent>
        <TabsContent value="execucoes">
          <ListaExecucoes automacaoId={id} />
        </TabsContent>
        <TabsContent value="instalacao">
          <Instalacao automacao={a} />
        </TabsContent>
        <TabsContent value="segredos">
          <SegredosAutomacao id={id} />
        </TabsContent>
      </Tabs>
      {dialogo === 'editar' ? <DialogAutomacao editando={a} fechar={fechar} /> : null}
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
