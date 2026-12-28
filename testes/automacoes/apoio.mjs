// O que as automações de teste têm em comum: parâmetros, navegador e sinais para o orquestrador.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

/** Valores informados na tela, em "Executar agora" ou no agendamento. */
export const parametros = JSON.parse(readFileSync(process.env.RPA_PARAMETROS_ARQUIVO, 'utf8'))

/** Linhas `@rpa` do log mudam a tela da execução: fase, progresso e itens tratados. */
export const sinal = (dados) => console.log(`@rpa ${JSON.stringify(dados)}`)

/** Usa o Edge, que já vem no Windows: a VM não precisa baixar um navegador. */
export const comNavegador = async (usar) => {
  const navegador = await chromium.launch({ channel: 'msedge', headless: !parametros.mostrar })
  try {
    return await usar(await navegador.newPage({ locale: 'pt-BR' }))
  } finally {
    await navegador.close()
  }
}
