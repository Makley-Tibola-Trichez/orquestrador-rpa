import { spawn } from 'node:child_process'
import type { AcompanhamentoDeProcesso, ExecutorDeProgramas } from '../../aplicacao/portas'
import type { Tarefa } from '../../dominio/tarefa'
import { comoProcessoAberto, lerLinhas } from './processo'

const ESPERA_SAIDA_MS = 2000
const ARGUMENTOS = ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File']

/** Roda o script montado a partir da tela, na pasta do código da automação. */
export class PowerShell implements ExecutorDeProgramas {
  executarRoteiro(
    { arquivo, pasta, tarefa }: { arquivo: string; pasta: string; tarefa: Tarefa },
    { aoEscrever, aoAbrir }: AcompanhamentoDeProcesso,
  ) {
    return new Promise<number | null>((concluir, falhar) => {
      const programa = spawn('powershell.exe', [...ARGUMENTOS, arquivo], {
        cwd: pasta,
        env: tarefa.ambiente,
        windowsHide: !tarefa.comando.mostrarJanela,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      programa.on('error', falhar)
      aoAbrir(comoProcessoAberto(programa))
      const finais = [
        lerLinhas(programa.stdout, (linha) => aoEscrever('info', linha)),
        lerLinhas(programa.stderr, (linha) => aoEscrever('erro', linha)),
      ]
      programa.on('exit', (codigo) => {
        const terminar = () => {
          for (const finalizar of finais) finalizar()
          concluir(codigo)
        }
        // Um processo órfão pode segurar a saída aberta: espera só um pouco pelo que falta ler
        const prazo = setTimeout(terminar, ESPERA_SAIDA_MS)
        programa.on('close', () => {
          clearTimeout(prazo)
          terminar()
        })
      })
    })
  }
}
