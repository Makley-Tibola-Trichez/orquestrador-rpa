// Automação de teste: faz o que os dados do item pedem e anota em arquivos o que recebeu.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'

const { item, ...fixos } = JSON.parse(readFileSync(process.env.RPA_PARAMETROS_ARQUIVO, 'utf8'))
const { RPA_ITEM_ID, RPA_ITEM_REFERENCIA, TESTE_PASTA, TESTE_DA_VM, TESTE_SIGILOSA } = process.env
const { esperaS = 0, codigo = 0, falhaSeExiste } = item?.dados ?? fixos

appendFileSync(join(TESTE_PASTA, 'inicios.txt'), `${item?.referencia ?? fixos.nome}\n`)
if (item)
  writeFileSync(
    join(TESTE_PASTA, `${item.id}.json`),
    JSON.stringify({
      argumentos: process.argv.slice(2),
      item,
      ambiente: { RPA_ITEM_ID, RPA_ITEM_REFERENCIA, TESTE_DA_VM },
    }),
  )
console.log(`variáveis: ${TESTE_DA_VM} ${TESTE_SIGILOSA}`)
await esperar(esperaS * 1000)
process.exit(falhaSeExiste && existsSync(falhaSeExiste) ? 1 : codigo)
