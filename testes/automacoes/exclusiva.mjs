// Automação que não pode rodar duas vezes ao mesmo tempo, como a que usa um login único num sistema.
// Ela mesma confere: cria um arquivo de trava e sai com o código 9 se outra cópia já tiver criado.
import { closeSync, openSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { comNavegador, parametros } from './apoio.mjs'

const trava = join(tmpdir(), `orquestrador-exclusiva-${parametros.chave ?? 'padrao'}.trava`)
try {
  // `wx` falha se o arquivo existir
  closeSync(openSync(trava, 'wx'))
} catch {
  console.error('Outra cópia já está rodando')
  process.exit(9)
}
try {
  await comNavegador(async (pagina) => {
    await pagina.setContent('<button onclick="document.title = \'feito\'">Lançar</button>')
    await pagina.getByRole('button', { name: 'Lançar' }).click()
    await esperar(2000)
    console.log(`Lançamento ${await pagina.title()}, sem outra cópia rodando`)
  })
} finally {
  rmSync(trava)
}
