// O que os testes têm em comum: sobem o sistema compilado num ambiente só deles e falam com a API.
import { spawn } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'

process.loadEnvFile('.env')
const daApi = createRequire(resolve('apps/api/package.json'))
const pg = daApi('pg')
const { MongoClient } = daApi('mongodb')

const comBanco = (url, nome) => Object.assign(new URL(url), { pathname: `/${nome}` }).href

/** Código HTTP de uma chamada, para conferir recusas. */
export const statusDe = (promessa) =>
  promessa.then(
    () => 200,
    (erro) => erro.status,
  )

/** Repete a condição até ela devolver algo que não seja texto; o texto é o motivo de ainda não estar pronto. */
export const ate = async (descricao, condicao, ms = 30_000) => {
  const prazo = Date.now() + ms
  let ultimo
  while (Date.now() < prazo) {
    ultimo = await condicao().catch((erro) => erro.message)
    if (ultimo && typeof ultimo !== 'string') return ultimo
    await esperar(250)
  }
  throw new Error(`${descricao}: tempo esgotado (${ultimo})`)
}

/** Bancos, portas e pasta próprios: não toca nos dados de desenvolvimento nem em outro teste em andamento. */
export const prepararAmbiente = ({ nome, porta, extras = {} }) => {
  const pasta = mkdtempSync(join(tmpdir(), `orquestrador-${nome}-`))
  const arquivoLog = join(pasta, 'servicos.log')
  const API = `http://localhost:${porta}`
  const BANCOS = [`orquestrador_${nome}`, `autenticacao_${nome}`]
  const ambiente = {
    ...process.env,
    API_PORT: String(porta),
    AUTH_PORT: String(porta + 10),
    WEB_URL: API,
    DATABASE_URL: comBanco(process.env.DATABASE_URL, BANCOS[0]),
    AUTH_DATABASE_URL: comBanco(process.env.AUTH_DATABASE_URL, BANCOS[1]),
    MONGO_URL: comBanco(process.env.MONGO_URL, BANCOS[0]),
    ...extras,
  }

  // ---- Bancos e processos

  const criarBancos = async () => {
    const admin = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await admin.connect()
    for (const banco of BANCOS) {
      await admin.query(`drop database if exists ${banco} with (force)`)
      await admin.query(`create database ${banco}`)
    }
    await admin.end()
    const mongo = await MongoClient.connect(ambiente.MONGO_URL)
    await mongo.db().dropDatabase()
    await mongo.close()
  }

  const abertos = new Set()
  const subir = (app, extra = {}, programa = 'main') => {
    const processo = spawn(process.execPath, [`dist/${programa}.js`], {
      cwd: resolve('apps', app),
      env: { ...ambiente, ...extra },
    })
    for (const fluxo of [processo.stdout, processo.stderr])
      fluxo.on('data', (d) => appendFileSync(arquivoLog, `[${app}] ${d}`))
    abertos.add(processo)
    return processo
  }
  const derrubar = async (processo) => {
    if (processo.exitCode === null) {
      const fim = new Promise((ok) => processo.once('exit', ok))
      processo.kill('SIGKILL')
      await fim
    }
    abertos.delete(processo)
  }
  const subirApi = () => subir('api')
  /** Processo que liga o Postgres ao Kafka. */
  const subirFila = (extra) => subir('api', extra, 'fila')
  /** Programa da API que faz uma tarefa e termina. */
  const executarDaApi = async (programa) => {
    const processo = subir('api', {}, programa)
    const codigo = await new Promise((ok) => processo.once('exit', ok))
    abertos.delete(processo)
    if (codigo !== 0) throw new Error(`${programa} terminou com ${codigo}`)
  }
  const ligarWorker = (vm, dados, extra = {}) =>
    subir('worker', {
      ORQUESTRADOR_URL: API,
      WORKER_CLIENT_ID: vm.clientId,
      WORKER_CLIENT_SECRET: vm.clientSecret,
      WORKER_DADOS: join(pasta, dados),
      ...extra,
    })

  // ---- Conferências

  const apiNoAr = () => ate('api no ar', async () => (await fetch(`${API}/api/internal/health/ready`)).ok)

  let falhas = 0
  const conferir = (descricao, ok, detalhe = '') => {
    if (!ok) falhas += 1
    console.log(`${ok ? 'ok   ' : 'FALHA'} ${descricao}${ok ? '' : ` ${detalhe}`}`)
  }

  // ---- Chamadas à API, como a tela faz

  let cookie = ''
  const chamar = async (metodo, caminho, corpo) => {
    const r = await fetch(`${API}/api/${caminho}`, {
      method: metodo,
      headers: { cookie, 'content-type': 'application/json' },
      body: corpo && JSON.stringify(corpo),
    })
    const texto = await r.text()
    const dados = texto ? JSON.parse(texto) : undefined
    if (!r.ok)
      throw Object.assign(new Error(`${metodo} ${caminho}: ${r.status} ${texto}`), { status: r.status })
    return dados
  }

  /** Login completo pelo gateway. Com `conferindo`, também testa a senha errada e o destino. */
  const entrar = async ({ conferindo = false } = {}) => {
    const manual = { redirect: 'manual' }
    const inicio = await fetch(`${API}/api/sessao/entrar?destino=/execucoes`, manual)
    const login = inicio.headers.getSetCookie()[0].split(';')[0]
    const pagina = await (await fetch(inicio.headers.get('location'))).text()
    const campos = Object.fromEntries(
      [...pagina.matchAll(/type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [
        m[1],
        m[2].replaceAll('&amp;', '&'),
      ]),
    )
    const enviar = (senha) =>
      fetch(`${API}/auth/authorize`, {
        ...manual,
        method: 'POST',
        headers: { origin: API },
        body: new URLSearchParams({ ...campos, email: process.env.USUARIO_INICIAL_EMAIL, senha }),
      })
    if (conferindo) conferir('senha errada não entra', (await enviar('senha-errada')).status !== 303)
    const retorno = new URL((await enviar(process.env.USUARIO_INICIAL_SENHA)).headers.get('location'))
    const fim = await fetch(`${API}${retorno.pathname}${retorno.search}`, {
      ...manual,
      headers: { cookie: login },
    })
    cookie =
      fim.headers
        .getSetCookie()
        .find((c) => c.startsWith('orq_sessao='))
        ?.split(';')[0] ?? ''
    if (conferindo) conferir('login volta ao destino', fim.headers.get('location')?.endsWith('/execucoes'))
  }

  /** Roda o teste, encerra só o que ele abriu e termina o programa com o resultado. */
  const rodar = async (executar) => {
    try {
      await executar()
    } catch (erro) {
      falhas += 1
      console.log(`FALHA ${erro.stack}`)
    } finally {
      await Promise.all([...abertos].map(derrubar))
    }
    console.log(falhas ? `${falhas} falha(s). Logs: ${arquivoLog}` : 'Tudo certo')
    if (!falhas) rmSync(pasta, { recursive: true, force: true, maxRetries: 5 })
    process.exit(falhas ? 1 : 0)
  }

  return {
    API,
    pasta,
    criarBancos,
    subirApi,
    subirFila,
    executarDaApi,
    bancoUrl: ambiente.DATABASE_URL,
    apiNoAr,
    ligarWorker,
    derrubar,
    conferir,
    chamar,
    entrar,
    rodar,
  }
}
