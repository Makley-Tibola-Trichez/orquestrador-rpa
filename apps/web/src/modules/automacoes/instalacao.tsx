import type { AutomacaoResumo } from '@repo/models'
import { Alert, AlertDescription, Badge } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Copiavel } from '~/components/copiavel'
import { Tabela } from '~/components/tabela'
import { consultas } from '~/lib/consultas'

const manifesto = (chave: string) =>
  JSON.stringify(
    {
      versaoManifesto: 1,
      chave,
      comando: {
        executavel: 'powershell.exe',
        argumentos: [
          '-NoLogo',
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          'executar.ps1',
        ],
      },
    },
    null,
    2,
  )

const CABECALHO = `# Salve como UTF-8 com BOM
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false
Set-Location -LiteralPath $PSScriptRoot
`
const PYTHON = `${CABECALHO}
& uv sync
if ($LASTEXITCODE -ne 0) { exit 78 }
& uv run --no-sync python main.py
exit $LASTEXITCODE`
const NODE = `${CABECALHO}
& npm.cmd ci
if ($LASTEXITCODE -ne 0) { exit 78 }
& node index.js
exit $LASTEXITCODE`

/** Em quais VMs a automação está e como prepará-la numa VM nova. */
export const Instalacao = ({ automacao }: { automacao: AutomacaoResumo }) => {
  const consulta = useQuery(consultas.workers)
  const itens = consulta.data?.flatMap((vm) =>
    vm.instalacoes
      .filter((instalacao) => instalacao.chave === automacao.chave)
      .map((instalacao) => ({ id: vm.id, vm, instalacao })),
  )
  const versoes = new Set(itens?.map((i) => i.instalacao.hash))

  return (
    <div className="flex flex-col gap-6">
      {versoes.size > 1 ? (
        <Alert variant="warning">
          <AlertDescription>
            O rpa.json não é igual em todas as VMs. A execução pode mudar conforme a VM escolhida.
          </AlertDescription>
        </Alert>
      ) : null}
      <Tabela
        consulta={consulta}
        itens={itens}
        vazio="Nenhuma VM tem esta automação. Siga os passos abaixo."
        colunas={[
          { titulo: 'VM', celula: ({ vm }) => `${vm.nome} (${vm.pool})` },
          {
            titulo: 'Pasta',
            celula: ({ instalacao }) => <code className="text-xs">{instalacao.pasta}</code>,
          },
          {
            titulo: 'Manifesto',
            celula: ({ instalacao }) =>
              instalacao.manifesto ? (
                <Badge variant="tagSuccess">Válido</Badge>
              ) : (
                <span className="text-destructive">{instalacao.erro}</span>
              ),
          },
        ]}
      />
      <section className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-low">
        <h2 className="text-base font-bold">Como instalar numa VM</h2>
        <p>
          Clone o projeto em uma das pastas do worker e crie os dois arquivos abaixo na raiz dele. A VM
          reconhece a automação em até um minuto. O programa deve terminar com código 0 quando der certo.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <Copiavel titulo="rpa.json" texto={manifesto(automacao.chave)} />
          <Copiavel titulo="executar.ps1 para Python com uv" texto={PYTHON} />
          <Copiavel titulo="executar.ps1 para Node" texto={NODE} />
          <Copiavel
            titulo="Opcional: informar o andamento pelo log"
            texto={`@rpa {"tipo":"fase","nome":"Baixando extratos"}\n@rpa {"tipo":"progresso","valor":40}\n@rpa {"tipo":"itens","quantidade":128}`}
          />
        </div>
      </section>
    </div>
  )
}
