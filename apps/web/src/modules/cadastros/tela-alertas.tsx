import { PageHeader, PaginationControls } from '@repo/global'
import { alertaEntradaSchema, type Evento, TIPOS_EVENTO } from '@repo/models'
import { Checkbox, Label } from '@repo/shared'
import { FormInput, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useController } from 'react-hook-form'
import { DialogFormulario } from '~/components/dialog-formulario'
import { SeloAtivo } from '~/components/estado-execucao'
import { type Coluna, Tabela } from '~/components/tabela'
import { salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora, EVENTOS } from '~/lib/formato'
import { Cadastro } from './cadastro'

const PADRAO = ['execucao_falhou', 'execucao_interrompida', 'vm_offline']
const POR_PAGINA = 20

const CampoEventos = () => {
  const { field, fieldState } = useController({ name: 'eventos' })
  const escolhidos = field.value as string[]
  return (
    <fieldset className="flex flex-col gap-3 md:col-span-6">
      <legend className="mb-2 font-semibold">Avisar quando</legend>
      {TIPOS_EVENTO.map((tipo) => (
        <Label key={tipo} className="flex items-center gap-3">
          <Checkbox
            checked={escolhidos.includes(tipo)}
            onCheckedChange={(marcado) =>
              field.onChange(marcado ? [...escolhidos, tipo] : escolhidos.filter((e) => e !== tipo))
            }
          />
          {EVENTOS[tipo]}
        </Label>
      ))}
      {fieldState.error ? <p className="text-destructive">{fieldState.error.message}</p> : null}
    </fieldset>
  )
}

const COLUNAS_EVENTOS: Array<Coluna<Evento>> = [
  { titulo: 'Quando', celula: (e) => dataHora(e.em) },
  { titulo: 'Tipo', celula: (e) => EVENTOS[e.tipo] },
  {
    titulo: 'Descrição',
    celula: (e) =>
      e.execucaoId ? (
        <Link to="/execucoes/$id" params={{ id: e.execucaoId }} className="hover:underline">
          {e.titulo}
        </Link>
      ) : (
        e.titulo
      ),
  },
]

export const TelaAlertas = () => {
  const [pagina, setPagina] = useState(1)
  const eventos = useQuery(consultas.eventos(pagina))

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Alertas" description="Avisos enviados a um webhook do Slack, Teams ou Google Chat" />
      <Cadastro
        titulo="Destinos"
        recurso="alertas"
        rotuloNovo="Novo alerta"
        consulta={useQuery(consultas.alertas)}
        vazio="Nenhum alerta configurado."
        colunas={[
          { titulo: 'Nome', celula: (a) => <span className="font-semibold">{a.nome}</span> },
          { titulo: 'Eventos', celula: (a) => a.eventos.map((e) => EVENTOS[e]).join(', ') },
          {
            titulo: 'Último envio',
            celula: (a) =>
              a.ultimaFalha ? <span className="text-destructive">{a.ultimaFalha}</span> : 'Sem falhas',
          },
          { titulo: 'Estado', celula: (a) => <SeloAtivo ativo={a.ativo} /> },
        ]}
        dialogo={(alerta, fechar) => (
          <DialogFormulario
            titulo={alerta ? 'Editar alerta' : 'Novo alerta'}
            schema={alertaEntradaSchema}
            valores={{
              nome: alerta?.nome ?? '',
              url: '',
              eventos: alerta?.eventos ?? [...TIPOS_EVENTO].filter((e) => PADRAO.includes(e)),
              ativo: alerta?.ativo ?? true,
            }}
            salvar={salvarEm('alertas', alerta?.id)}
            recursos={['alertas']}
            fechar={fechar}
          >
            <FormInput name="nome" label="Nome" required className="md:col-span-6" />
            <FormInput
              name="url"
              label="Link do webhook"
              type="url"
              helper={alerta ? 'Em branco, mantém o link atual.' : 'Fica cifrado e não aparece de novo.'}
              required={!alerta}
              className="md:col-span-6"
            />
            <CampoEventos />
            <FormSwitch name="ativo" label="Ativo" className="md:col-span-6" />
          </DialogFormulario>
        )}
      />
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-bold">Eventos dos últimos 30 dias</h2>
        <Tabela
          consulta={eventos}
          itens={eventos.data?.itens}
          colunas={COLUNAS_EVENTOS}
          vazio="Nenhum evento."
        />
        {eventos.data && eventos.data.total > POR_PAGINA ? (
          <PaginationControls
            pageIndex={pagina - 1}
            pageCount={Math.ceil(eventos.data.total / POR_PAGINA)}
            pageSize={POR_PAGINA}
            pageSizeOptions={[POR_PAGINA]}
            onPageChange={(indice) => setPagina(indice + 1)}
            onPageSizeChange={() => undefined}
          />
        ) : null}
      </section>
    </div>
  )
}
