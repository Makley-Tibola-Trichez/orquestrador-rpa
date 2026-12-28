// Busca um termo na Wikipédia e escreve os primeiros resultados no log.
// Parâmetros: { "termo": "...", "esperaS": 0, "mostrar": false }
import { setTimeout as esperar } from 'node:timers/promises'
import { comNavegador, parametros, sinal } from './apoio.mjs'

const { termo = 'Automação robótica de processos', esperaS = 0 } = parametros

await comNavegador(async (pagina) => {
  sinal({ tipo: 'fase', nome: 'abrindo a busca' })
  await pagina.goto('https://pt.wikipedia.org/w/index.php?title=Especial:Pesquisar&fulltext=1')

  sinal({ tipo: 'fase', nome: 'pesquisando' })
  const campo = pagina.locator('#searchText input')
  await campo.fill(termo)
  await campo.press('Enter')
  const resultados = pagina.locator('.mw-search-result-heading a')
  await resultados.first().waitFor()

  const titulos = (await resultados.allInnerTexts()).slice(0, 5)
  console.log(`Busca por "${termo}": ${titulos.length} resultados`)
  for (const titulo of titulos) console.log(`- ${titulo}`)
  // Simula um trabalho mais demorado, para dar tempo de ver várias rodando juntas
  await esperar(esperaS * 1000)
  sinal({ tipo: 'itens', quantidade: titulos.length })
})
