// Procura um botão que não existe, como quando um site muda. O Playwright desiste e o programa termina com erro.
// Parâmetro: { "corrigida": true } faz a página ter o botão, e a execução dá certo.
import { comNavegador, parametros } from './apoio.mjs'

await comNavegador(async (pagina) => {
  await pagina.setContent(`<h1>Notas</h1><button>${parametros.corrigida ? 'Emitir nota' : 'Emitir'}</button>`)
  console.log('Procurando o botão "Emitir nota"')
  await pagina.getByRole('button', { name: 'Emitir nota' }).click({ timeout: 2000 })
  console.log('Nota emitida')
})
