import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

/** Arquivos trocados entre worker e executor na pasta de cada tentativa. */
export const ARQUIVOS = {
  /** Escritos pelo executor. */
  inicio: 'inicio.json',
  pulso: 'pulso',
  logs: 'logs.ndjson',
  fim: 'fim.json',
  roteiro: 'executar.ps1',
  /** Escritos pelo worker. */
  parametros: 'parametros.json',
  cancelar: 'cancelar',
  erroExecutor: 'executor.log',
} as const

export const lerJson = (caminho: string): unknown =>
  existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : undefined

/** Grava num temporário e renomeia: quem lê nunca encontra um arquivo pela metade. */
export const gravarJson = (caminho: string, dados: unknown) => {
  writeFileSync(`${caminho}.tmp`, JSON.stringify(dados))
  renameSync(`${caminho}.tmp`, caminho)
}
