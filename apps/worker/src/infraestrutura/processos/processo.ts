import { type ChildProcess, spawn } from 'node:child_process'
import type { Readable } from 'node:stream'
import { StringDecoder } from 'node:string_decoder'
import type { ProcessoAberto } from '../../aplicacao/portas'

const MAX_SEM_QUEBRA = 64_000

/** `taskkill /T` fecha também os processos que o programa abriu. */
export const comoProcessoAberto = (processo: ChildProcess): ProcessoAberto => ({
  matar: () => {
    if (process.platform === 'win32' && processo.pid)
      spawn('taskkill.exe', ['/PID', String(processo.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      }).on('error', () => processo.kill('SIGKILL'))
    else processo.kill('SIGKILL')
  },
})

/** Entrega a saída linha a linha. A função devolvida entrega o que sobrou sem quebra no final. */
export const lerLinhas = (fluxo: Readable, aoLer: (linha: string) => void) => {
  // Um caractere acentuado pode chegar dividido em dois pedaços; o decodificador junta as partes
  const decodificador = new StringDecoder('utf8')
  let resto = ''
  fluxo.on('data', (pedaco: Buffer) => {
    const partes = (resto + decodificador.write(pedaco)).split('\n')
    resto = partes.pop() ?? ''
    for (const parte of partes) aoLer(parte.replace(/\r$/, ''))
    // Saída sem quebra de linha não pode crescer sem limite na memória
    if (resto.length > MAX_SEM_QUEBRA) {
      aoLer(resto)
      resto = ''
    }
  })
  return () => {
    resto += decodificador.end()
    if (resto) aoLer(resto)
    resto = ''
  }
}
