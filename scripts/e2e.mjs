// Teste de ponta a ponta: sobe os três serviços compilados em bancos e portas próprios.
// Uso: pnpm test:e2e (precisa do Postgres ligado: pnpm db:up)
import { execFileSync, spawn } from 'node:child_process'
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'

process.loadEnvFile('.env')
const pg = createRequire(resolve('apps/api/package.json'))('pg')
const pasta = mkdtempSync(join(tmpdir(), 'orquestrador-e2e-'))
const arquivoLog = join(pasta, 'servicos.log')
const API = 'http://localhost:3110'
const AUTH = 'http://localhost:3120'
const comBanco = (url, nome) => Object.assign(new URL(url), { pathname: `/${nome}` }).href
const ambiente = {
  ...process.env,
  API_PORT: '3110',
  AUTH_PORT: '3120',
  AUTH_URL: AUTH,
  DATABASE_URL: comBanco(process.env.DATABASE_URL, 'orquestrador_e2e'),
  AUTH_DATABASE_URL: comBanco(process.env.AUTH_DATABASE_URL, 'autenticacao_e2e'),
}

const abertos = new Set()
const subir = (app, extra = {}) => {
  const processo = spawn(process.execPath, ['dist/main.js'], {
    cwd: resolve('apps', app),
    env: { ...ambiente, ...extra },
  })
  for (const fluxo of [processo.stdout, processo.stderr])
    fluxo.on('data', (d) => appendFileSync(arquivoLog, `[${app}] ${d}`))
  abertos.add(processo)
  return processo
}
const derrubar = async (processo) => {
  const fim = new Promise((ok) => processo.once('exit', ok))
  processo.kill('SIGKILL')
  await fim
  abertos.delete(processo)
}
const ate = async (nome, condicao, ms = 30_000) => {
  const prazo = Date.now() + ms
  let ultimo
  while (Date.now() < prazo) {
    ultimo = await condicao().catch((erro) => erro.message)
    if (ultimo && typeof ultimo !== 'string') return ultimo
    await esperar(250)
  }
  throw new Error(`${nome}: tempo esgotado (${ultimo})`)
}

let falhas = 0
const conferir = (nome, ok, detalhe = '') => {
  if (!ok) falhas += 1
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}${ok ? '' : ` ${detalhe}`}`)
}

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
const statusDe = (promessa) =>
  promessa.then(
    () => 200,
    (erro) => erro.status,
  )

const entrar = async () => {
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
    fetch(`${AUTH}/authorize`, {
      ...manual,
      method: 'POST',
      headers: { origin: AUTH },
      body: new URLSearchParams({ ...campos, email: process.env.USUARIO_INICIAL_EMAIL, senha }),
    })
  conferir('senha errada não entra', (await enviar('senha-errada')).status !== 303)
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
  conferir('login volta ao destino', fim.headers.get('location')?.endsWith('/execucoes'))
}

const pastaDe = (nome) => join(pasta, 'automacoes', nome)
const automacaoTeste = (nome, codigo) => {
  mkdirSync(pastaDe(nome), { recursive: true })
  writeFileSync(join(pastaDe(nome), 'i.mjs'), codigo)
}

// Servidor Git com token, no lugar do GitLab
const TOKEN_GIT = 'token-de-leitura-do-teste'
const git = (cwd, ...argumentos) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=Teste',
      '-c',
      'user.email=teste@exemplo.test',
      '-c',
      'commit.gpgsign=false',
      ...argumentos,
    ],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ).trim()
const publicar = (texto) => {
  writeFileSync(join(pastaDe('repositorio'), 'robo', 'i.mjs'), `console.log('${texto}')`)
  git(pastaDe('repositorio'), 'add', '.')
  git(pastaDe('repositorio'), 'commit', '--quiet', '-m', texto)
  return git(pastaDe('repositorio'), 'rev-parse', 'HEAD')
}
const ligarGit = async () => {
  mkdirSync(join(pastaDe('repositorio'), 'robo'), { recursive: true })
  git(pastaDe('repositorio'), 'init', '--quiet', '--initial-branch=main')
  const esperado = `Basic ${Buffer.from(`oauth2:${TOKEN_GIT}`).toString('base64')}`
  const servidor = createServer((req, res) => {
    if (req.headers.authorization !== esperado) return res.writeHead(401).end()
    const url = new URL(req.url, 'http://localhost')
    const cgi = spawn('git', ['http-backend'], {
      env: {
        ...process.env,
        GIT_PROJECT_ROOT: pastaDe('repositorio'),
        GIT_HTTP_EXPORT_ALL: '1',
        GIT_PROTOCOL: req.headers['git-protocol'] ?? '',
        REQUEST_METHOD: req.method,
        PATH_INFO: url.pathname.replace('/robo.git', '/.git'),
        QUERY_STRING: url.search.slice(1),
        CONTENT_TYPE: req.headers['content-type'] ?? '',
        HTTP_CONTENT_ENCODING: req.headers['content-encoding'] ?? '',
      },
    })
    req.pipe(cgi.stdin)
    const partes = []
    cgi.stdout.on('data', (parte) => partes.push(parte))
    cgi.on('close', () => {
      const tudo = Buffer.concat(partes)
      const corte = tudo.indexOf('\r\n\r\n')
      for (const linha of tudo.subarray(0, corte).toString().split('\r\n')) {
        const [nome, valor] = linha.split(': ')
        if (nome === 'Status') res.statusCode = Number.parseInt(valor, 10)
        else res.setHeader(nome, valor)
      }
      res.end(tudo.subarray(corte + 4))
    })
  })
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok))
  servidor.unref()
  return `http://127.0.0.1:${servidor.address().port}/robo.git`
}

const executar = async () => {
  const admin = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await admin.connect()
  for (const banco of ['orquestrador_e2e', 'autenticacao_e2e']) {
    await admin.query(`drop database if exists ${banco} with (force)`)
    await admin.query(`create database ${banco}`)
  }
  await admin.end()

  automacaoTeste(
    'orfao',
    `import { spawn } from 'node:child_process'
const f = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore' })
f.unref()
console.log('PID=' + f.pid)
console.log('VENV=' + (process.env.VIRTUAL_ENV ?? 'nenhum') + ' WORKER=' + (process.env.WORKER_CLIENT_SECRET ?? 'nenhum'))
console.log('SEGREDO=' + process.env.SENHA_TESTE + ' VARIAVEL=' + process.env.URL_TESTE)`,
  )
  automacaoTeste('infinita', `console.log('rodando'); setInterval(() => {}, 1000)`)

  subir('auth')
  await ate('auth no ar', async () => (await fetch(`${AUTH}/saude`)).ok)
  let api = subir('api')
  const apiNoAr = () => ate('api no ar', async () => (await fetch(`${API}/api/saude/pronto`)).ok)
  await apiNoAr()

  conferir('sem login recebe 401', (await statusDe(chamar('GET', 'automacoes'))) === 401)
  await entrar()

  const area = await chamar('POST', 'areas', { nome: 'Financeiro' })
  const processo = await chamar('POST', 'processos', { nome: 'Conciliação', tempoManualMin: 30 })
  const pool = await chamar('POST', 'pools', { nome: 'Principal', limitePorVm: 8 })
  conferir(
    'nome repetido recebe 409',
    (await statusDe(chamar('POST', 'areas', { nome: 'Financeiro' }))) === 409,
  )
  const segredo = await chamar('PUT', 'segredos', { nome: 'SENHA_TESTE', valor: 'valor-muito-secreto' })
  await chamar('PUT', 'variaveis', { nome: 'URL_TESTE', valor: 'https://exemplo.test' })

  const vm = await chamar('POST', 'workers', { nome: 'VM-01', poolId: pool.id })
  const ligarWorker = () =>
    subir('worker', {
      ORQUESTRADOR_URL: API,
      WORKER_CLIENT_ID: vm.clientId,
      WORKER_CLIENT_SECRET: vm.clientSecret,
      WORKER_DADOS: join(pasta, 'dados'),
      VIRTUAL_ENV: 'C:\\venv-alheio',
    })
  const online = () =>
    ate('worker online', async () => (await chamar('GET', 'workers')).find((w) => w.presenca === 'online'))

  const criar = async (nome, extra = {}, agenda = {}) => {
    const automacao = await chamar('POST', 'automacoes', {
      nome,
      origemCodigo: 'pasta',
      pastaLocal: nome.startsWith('ola-') ? resolve('exemplos', nome) : pastaDe(nome),
      comando: 'node i.mjs',
      areaId: area.id,
      processoId: processo.id,
      ...extra,
    })
    return chamar('POST', 'agendamentos', {
      nome,
      automacaoId: automacao.id,
      poolId: pool.id,
      tipo: 'manual',
      ...agenda,
    })
  }
  const rodar = async (agendamento, parametros) =>
    (await chamar('POST', `agendamentos/${agendamento.id}/executar`, { parametros })).id
  const obter = (id) => chamar('GET', `execucoes/${id}`)
  const chegar = (id, ...estados) =>
    ate(
      `execução em ${estados}`,
      async () => {
        const e = await obter(id)
        return estados.includes(e.estado) ? e : `${e.estado}: ${e.motivo}`
      },
      45_000,
    )
  const lerLogs = async (e) =>
    (await chamar('GET', `execucoes/${e.id}/logs?tentativaId=${e.tentativas.at(-1).id}`))
      .map((l) => l.texto)
      .join('\n')

  const ps = await criar('ola-powershell', { comando: './main.ps1', retentativas: 1, esperaRetentativaS: 1 })
  const semVm = await rodar(ps, { passos: 2 })
  conferir('sem VM fica atrasada', (await chegar(semVm, 'atrasada')).estado === 'atrasada')
  let worker = ligarWorker()
  await online()
  const primeira = await chegar(semVm, 'concluida', 'falhou')
  const logs = await lerLogs(primeira)
  conferir('atrasada roda quando a VM chega', primeira.estado === 'concluida', primeira.motivo)
  conferir('acentos chegam corretos no log', logs.includes('iniciada com acentuação'), logs)
  conferir(
    'ID, progresso e itens',
    logs.includes(semVm) && primeira.progresso === 100 && primeira.itens === 2,
    logs,
  )

  const orfao = await criar('orfao')
  await chamar('PUT', `automacoes/${orfao.automacaoId}/segredos`, { segredoIds: [segredo.id] })
  const infinita = await criar('infinita', { tempoLimiteMin: 1 })
  const node = await criar('ola-node', { comando: 'node index.mjs', cancelamentoCooperativo: true })
  const python = await criar('ola-python', {
    preparacao: 'uv sync',
    comando: 'uv run --no-sync python main.py',
  })
  const [idFalha, idOrfao, idInfinita, idNode, idPython] = await Promise.all([
    rodar(ps, { passos: 1, falhar: true }),
    rodar(orfao),
    rodar(infinita),
    rodar(node, { segundos: 60 }),
    rodar(python, { origem: 'e2e' }),
  ])

  const comOrfao = await chegar(idOrfao, 'concluida', 'falhou')
  const logsOrfao = await lerLogs(comOrfao)
  const pid = Number(/PID=(\d+)/.exec(logsOrfao)?.[1])
  await esperar(500)
  const vivo = (() => {
    try {
      return process.kill(pid, 0)
    } catch {
      return false
    }
  })()
  conferir('processo órfão é encerrado', pid > 0 && !vivo, `pid ${pid}`)
  conferir(
    'venv e credencial do worker não vazam',
    logsOrfao.includes('VENV=nenhum WORKER=nenhum'),
    logsOrfao,
  )
  conferir(
    'segredo entra e sai mascarado',
    logsOrfao.includes('SEGREDO=****** VARIAVEL=https://exemplo.test'),
    logsOrfao,
  )

  const comFalha = await chegar(idFalha, 'concluida', 'falhou')
  conferir(
    'falha repete e guarda o código',
    comFalha.estado === 'falhou' &&
      comFalha.tentativas.length === 2 &&
      comFalha.tentativas[1].codigoSaida === 7,
    JSON.stringify(comFalha),
  )
  const comPython = await chegar(idPython, 'concluida', 'falhou')
  conferir('Python com uv', comPython.estado === 'concluida', comPython.motivo)

  await chegar(idNode, 'em_execucao')
  await chamar('POST', `execucoes/${idNode}/cancelar`)
  const cancelada = await chegar(idNode, 'cancelada', 'falhou')
  conferir('cancelamento cooperativo', (await lerLogs(cancelada)).includes('encerrando com cuidado'))

  // Código baixado do Git, com token, sempre na versão mais nova
  const gitlabUrl = await ligarGit()
  const token = await chamar('PUT', 'segredos', { nome: 'TOKEN_GIT', valor: TOKEN_GIT })
  const doGit = { origemCodigo: 'git', gitlabUrl, diretorio: 'robo', gitSegredoId: token.id }
  const comGit = await criar('do-git', doGit)
  const versao1 = publicar('primeira')
  const execucao1 = await chegar(await rodar(comGit), 'concluida', 'falhou')
  const logs1 = await lerLogs(execucao1)
  conferir(
    'baixa o código do Git com token',
    logs1.includes('primeira') && execucao1.tentativas[0].commit === versao1,
    `${execucao1.motivo} ${logs1}`,
  )
  const versao2 = publicar('segunda')
  const [execucao2, execucao3] = await Promise.all(
    [await rodar(comGit), await rodar(await criar('do-git-2', doGit))].map((id) =>
      chegar(id, 'concluida', 'falhou'),
    ),
  )
  conferir(
    'usa a versão nova na execução seguinte',
    [execucao2, execucao3].every((e) => e.estado === 'concluida' && e.tentativas[0].commit === versao2),
    `${execucao2.motivo} ${execucao3.motivo}`,
  )
  const configuracoes = readdirSync(join(pasta, 'dados', 'codigo'), { recursive: true })
    .filter((arquivo) => arquivo.endsWith(join('.git', 'config')))
    .map((arquivo) => readFileSync(join(pasta, 'dados', 'codigo', arquivo), 'utf8'))
  conferir(
    'token não fica no log nem no disco',
    configuracoes.length === 3 && ![logs1, ...configuracoes].some((texto) => texto.includes(TOKEN_GIT)),
    String(configuracoes.length),
  )
  const semToken = await chegar(
    await rodar(await criar('do-git-sem-token', { ...doGit, gitSegredoId: null })),
    'concluida',
    'falhou',
  )
  conferir('sem token a falha é clara', semToken.motivo?.includes('recusou o acesso'), semToken.motivo)
  const semPreparo = await chegar(
    await rodar(
      await criar('infinita-2', {
        pastaLocal: pastaDe('infinita'),
        preparacao: 'node -e "process.exit(3)"',
      }),
    ),
    'concluida',
    'falhou',
  )
  conferir(
    'falha na preparação sai com 78',
    semPreparo.tentativas[0].codigoSaida === 78,
    JSON.stringify(semPreparo.tentativas),
  )

  // Reinício do worker e do servidor com uma execução em andamento
  const longa = await rodar(ps, { passos: 14 })
  await chegar(longa, 'em_execucao')
  await derrubar(worker)
  await derrubar(api)
  await esperar(2000)
  api = subir('api')
  await apiNoAr()
  worker = ligarWorker()
  const sobrevivente = await chegar(longa, 'concluida', 'falhou', 'interrompida')
  const passos = (await lerLogs(sobrevivente)).match(/^Passo \d+ de 14$/gm)?.length
  conferir(
    'sobrevive a reinício do worker e da API',
    sobrevivente.estado === 'concluida' && sobrevivente.tentativas.length === 1 && passos === 14,
    `${sobrevivente.estado} ${passos}`,
  )

  // Dias não úteis
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const calendario = await chamar('POST', 'calendarios', {
    nome: 'Feriados',
    bloqueiaFimDeSemana: false,
    dias: [{ dia: hoje, descricao: 'Feriado de teste' }],
  })
  const agenda = {
    nome: 'cada minuto',
    automacaoId: ps.automacaoId,
    poolId: pool.id,
    tipo: 'cron',
    cron: '* * * * *',
    parametros: { passos: 1 },
  }
  const noFeriado = await chamar('POST', 'agendamentos', {
    ...agenda,
    nome: 'no feriado',
    calendarioId: calendario.id,
  })
  const normal = await chamar('POST', 'agendamentos', agenda)
  // Execuções registradas com antecedência
  const proximasDe = async (id) =>
    (await chamar('GET', `execucoes?agendamentoId=${id}&periodo=proximas&porPagina=200`)).itens
  const futuras = await proximasDe(normal.id)
  conferir('salvar já registra as próximas', futuras.length === 200, String(futuras.length))
  const alvo = futuras.find((e) => Date.parse(e.previstoPara) > Date.now() + 5000)
  await chamar('POST', `execucoes/${alvo.id}/pular`, { motivo: 'teste' })
  await chamar('PUT', `agendamentos/${normal.id}`, { ...agenda, prioridade: 'alta' })
  conferir(
    'editar o agendamento mantém a pulada',
    (await proximasDe(normal.id)).find((e) => e.id === alvo.id)?.estado === 'ignorada',
  )
  const outra = (await proximasDe(normal.id)).at(-1)
  await chamar('POST', `execucoes/${outra.id}/pular`, {})
  await chamar('DELETE', `execucoes/${outra.id}/pular`)
  conferir('dá para desfazer o pulo', (await obter(outra.id)).estado === 'agendada')
  const previa = await chamar('GET', `agendamentos/${noFeriado.id}/previa`)
  conferir(
    'prévia mostra o feriado',
    previa[0].situacao === 'pulada' && previa[0].motivo.includes('Feriado de teste'),
    JSON.stringify(previa[0]),
  )
  const doAgendamento = (id) =>
    ate(
      'execução agendada',
      async () => {
        const { itens } = await chamar('GET', `execucoes?agendamentoId=${id}`)
        return itens.find((e) => e.id !== alvo.id && ['ignorada', 'concluida', 'falhou'].includes(e.estado))
      },
      135_000,
    )
  const [pulada, agendada] = await Promise.all([doAgendamento(noFeriado.id), doAgendamento(normal.id)])
  conferir(
    'feriado é pulado com motivo',
    pulada.estado === 'ignorada' && pulada.motivo.includes('Feriado de teste'),
    pulada.motivo,
  )
  conferir(
    'cron dispara sozinho',
    agendada.estado === 'concluida' && agendada.origem === 'agendada',
    agendada.estado,
  )
  const depois = await obter(alvo.id)
  conferir(
    'execução pulada não roda',
    depois.estado === 'ignorada' && depois.tentativas.length === 0,
    depois.estado,
  )
  conferir('tempo limite encerra', (await chegar(idInfinita, 'tempo_esgotado')).estado === 'tempo_esgotado')

  const painel = await chamar('GET', 'painel')
  conferir(
    'painel soma a economia',
    painel.concluidas30d >= 5 && painel.economia30dS > 0,
    JSON.stringify(painel),
  )
  const metricas = (await chamar('GET', 'agendamentos')).find((a) => a.id === ps.id).metricas
  conferir(
    'métricas do agendamento',
    metricas.concluidas === 2 && metricas.falhas === 1 && metricas.medianaS > 0,
    JSON.stringify(metricas),
  )
  await chamar('POST', `workers/${vm.id}/segredo`)
  conferir(
    'trocar o segredo derruba a VM',
    (await ate('VM fora', async () =>
      (await chamar('GET', 'workers')).find((w) => w.presenca !== 'online'),
    )) !== undefined,
  )
  await chamar('DELETE', 'sessao')
  conferir('sair encerra a sessão', (await statusDe(chamar('GET', 'sessao'))) === 401)
}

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
