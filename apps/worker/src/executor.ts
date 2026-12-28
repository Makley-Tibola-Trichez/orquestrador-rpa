import { text } from 'node:stream/consumers'
import { ExecutarTarefa } from './aplicacao/executar-tarefa'
import { DiarioDeLog } from './dominio/diario-de-log'
import { tarefaSchema } from './dominio/tarefa'
import { PastaDaExecucaoEmDisco } from './infraestrutura/disco/pasta-da-execucao'
import { CodigoDaAutomacao } from './infraestrutura/processos/codigo'
import { entrarNoJob } from './infraestrutura/processos/job-windows'
import { PowerShell } from './infraestrutura/processos/powershell'

/*
 * Um processo por tentativa, aberto pelo worker e independente dele. Recebe a tarefa pela entrada padrão,
 * executa e deixa o resultado em arquivos na pasta da tentativa. O passo a passo está em `ExecutarTarefa`.
 */

const tarefa = tarefaSchema.parse(JSON.parse(await text(process.stdin)))

const execucao = new ExecutarTarefa(
  tarefa,
  new PastaDaExecucaoEmDisco(tarefa.pasta),
  new DiarioDeLog(tarefa.ocultar),
  new CodigoDaAutomacao(),
  new PowerShell(),
  () => process.exit(0),
)
process.on('uncaughtException', (erro) => execucao.falharInesperadamente(erro))

// Precisa vir antes de abrir qualquer programa: só entra no grupo o que for aberto depois
if (process.platform === 'win32' && !entrarNoJob())
  execucao.anotar('sistema', 'Job Object indisponível: processos soltos podem continuar abertos após o fim')

await execucao.executar()
