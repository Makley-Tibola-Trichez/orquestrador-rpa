// Cadastra um exemplo completo e configura o worker deste computador.
// Uso: pnpm exemplo (com `pnpm dev` rodando). Só funciona num banco sem VMs cadastradas.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

process.loadEnvFile('.env')
const { AUTH_URL, API_PORT, USUARIO_INICIAL_EMAIL, USUARIO_INICIAL_SENHA } = process.env
const API = `http://localhost:${API_PORT}`
const ENV_WORKER = 'apps/worker/.env'

const manual = { redirect: 'manual' }
const inicio = await fetch(`${API}/api/sessao/entrar`, manual)
const login = inicio.headers.getSetCookie()[0].split(';')[0]
const pagina = await (await fetch(inicio.headers.get('location'))).text()
const campos = [...pagina.matchAll(/type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]])
const entrada = await fetch(`${AUTH_URL}/authorize`, {
  ...manual,
  method: 'POST',
  headers: { origin: AUTH_URL },
  body: new URLSearchParams([...campos, ['email', USUARIO_INICIAL_EMAIL], ['senha', USUARIO_INICIAL_SENHA]]),
})
if (entrada.status !== 303) throw new Error('O usuário inicial do .env não conseguiu entrar.')
const retorno = new URL(entrada.headers.get('location'))
const fim = await fetch(`${API}${retorno.pathname}${retorno.search}`, {
  ...manual,
  headers: { cookie: login },
})
const cookie = fim.headers
  .getSetCookie()
  .find((c) => c.startsWith('orq_sessao='))
  .split(';')[0]

const chamar = async (metodo, caminho, corpo) => {
  const resposta = await fetch(`${API}/api/${caminho}`, {
    method: metodo,
    headers: { cookie, 'content-type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  })
  const dados = await resposta.json()
  if (!resposta.ok) throw new Error(`${caminho}: ${dados.error.message}`)
  return dados
}

if (existsSync(ENV_WORKER)) throw new Error(`${ENV_WORKER} já existe. O exemplo não vai sobrescrevê-lo.`)
if ((await chamar('GET', 'workers')).length > 0)
  throw new Error('Já existem VMs cadastradas. Nada foi alterado.')

const area = await chamar('POST', 'areas', { nome: 'Financeiro (exemplo)' })
const processo = await chamar('POST', 'processos', {
  nome: 'Conciliação bancária (exemplo)',
  tempoManualMin: 30,
})
const pool = await chamar('POST', 'pools', { nome: 'Exemplo', descricao: 'Este computador', limitePorVm: 2 })
const vm = await chamar('POST', 'workers', { nome: 'Meu computador', poolId: pool.id })
writeFileSync(
  ENV_WORKER,
  readFileSync(`${ENV_WORKER}.example`, 'utf8')
    .replace('WORKER_CLIENT_ID=', `WORKER_CLIENT_ID=${vm.clientId}`)
    .replace('WORKER_CLIENT_SECRET=', `WORKER_CLIENT_SECRET=${vm.clientSecret}`),
)
for (const [chave, nome] of [
  ['ola-powershell', 'Olá em PowerShell'],
  ['ola-python', 'Olá em Python'],
  ['ola-node', 'Olá em Node'],
]) {
  const automacao = await chamar('POST', 'automacoes', {
    nome,
    chave,
    areaId: area.id,
    processoId: processo.id,
  })
  await chamar('POST', 'agendamentos', {
    nome: 'Manual',
    automacaoId: automacao.id,
    poolId: pool.id,
    tipo: 'manual',
  })
}
console.log('Exemplo criado. Ligue o worker com: pnpm dev:worker')
