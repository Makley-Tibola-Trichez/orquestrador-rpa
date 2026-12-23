import { existsSync, readFileSync } from 'node:fs'
import { setTimeout as esperar } from 'node:timers/promises'

const parametros = JSON.parse(readFileSync(process.env.RPA_PARAMETROS_ARQUIVO, 'utf8'))
console.log('Execução', process.env.RPA_EXECUCAO_ID, parametros)
for (let i = 1; i <= (parametros.segundos ?? 5); i += 1) {
  if (existsSync(process.env.RPA_CANCELAMENTO_ARQUIVO)) {
    console.log('Cancelamento recebido, encerrando com cuidado')
    process.exit(1)
  }
  console.log('Segundo', i)
  await esperar(1000)
}
