// Prova, com automações reais em Playwright, que o orquestrador executa, respeita os limites e trata erros.
// Uso: pnpm test:automacoes (precisa dos bancos ligados, do Edge e de internet)
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { ate, prepararAmbiente } from './apoio.mjs'

const teste = prepararAmbiente({ nome: 'automacoes', porta: 3210 })
const { conferir, chamar } = teste

/** Maior número de execuções abertas no mesmo instante, pelos horários que a VM informou. */
const maximoJuntas = (execucoes) => {
  const intervalos = execucoes
    .flatMap((e) => e.tentativas)
    .map((t) => [t.iniciadaEm, t.encerradaEm].map(Date.parse))
  return Math.max(
    ...intervalos.map(([inicio]) => intervalos.filter(([i, f]) => i <= inicio && inicio < f).length),
  )
}
const todasCertas = (execucoes) => execucoes.every((e) => e.estado === 'concluida')
const resumir = (execucoes) => JSON.stringify(execucoes.map((e) => [e.estado, e.motivo, e.vm]))

const executar = async () => {
  await teste.criarBancos()
  teste.subirApi()
  await teste.apiNoAr()
  await teste.entrar()

  // ---- Cadastros: um pool com duas VMs folgadas e outro em que cada VM roda uma por vez
  const area = await chamar('POST', 'areas', { nome: 'Testes' })
  const processo = await chamar('POST', 'processos', { nome: 'Testes', tempoManualMin: 5 })
  const folgado = await chamar('POST', 'pools', { nome: 'Folgado', limitePorVm: 8 })
  const umaPorVez = await chamar('POST', 'pools', { nome: 'Uma por vez', limitePorVm: 1 })
  for (const [nome, pool] of [
    ['VM-01', folgado],
    ['VM-02', folgado],
    ['VM-03', umaPorVez],
    ['VM-04', umaPorVez],
  ]) {
    const vm = await chamar('POST', 'workers', { nome, poolId: pool.id })
    teste.ligarWorker(vm, nome)
  }
  await ate('quatro VMs online', async () =>
    (await chamar('GET', 'workers')).every((w) => w.presenca === 'online'),
  )

  const criar = async (nome, arquivo, automacao = {}, agendamento = {}) => {
    const { id } = await chamar('POST', 'automacoes', {
      nome,
      origemCodigo: 'pasta',
      pastaLocal: resolve('testes/automacoes'),
      preparacao: 'npm install --no-audit --no-fund',
      comando: `node ${arquivo}`,
      areaId: area.id,
      processoId: processo.id,
      ...automacao,
    })
    return chamar('POST', 'agendamentos', {
      nome,
      automacaoId: id,
      poolId: folgado.id,
      tipo: 'manual',
      ...agendamento,
    })
  }
  const obter = (id) => chamar('GET', `execucoes/${id}`)
  const rodar = async (agendamento, parametros) =>
    (await chamar('POST', `agendamentos/${agendamento.id}/executar`, { parametros })).id
  const terminar = (id) =>
    ate(
      'execução terminar',
      async () => {
        const e = await obter(id)
        return ['concluida', 'falhou', 'tempo_esgotado', 'interrompida', 'ignorada'].includes(e.estado)
          ? e
          : e.estado
      },
      120_000,
    )
  const lerLog = async (e, tentativa = e.tentativas.at(-1)) =>
    (await chamar('GET', `execucoes/${e.id}/logs?tentativaId=${tentativa.id}`)).map((l) => l.texto).join('\n')

  // ---- 1. Busca no navegador, e várias ao mesmo tempo até o limite
  const testarBusca = async () => {
    const busca = await criar('Busca', 'busca.mjs', { limite: 3 })
    const uma = await terminar(await rodar(busca, { termo: 'Santos Dumont' }))
    const log = uma.tentativas.length > 0 ? await lerLog(uma) : ''
    conferir(
      '1. busca no navegador funciona',
      uma.estado === 'concluida' && log.includes('Santos'),
      `${uma.motivo} ${log}`,
    )
    conferir('1. itens tratados aparecem', uma.itens > 0, String(uma.itens))

    const termos = ['Brasil', 'Lisboa', 'Python', 'Café', 'Futebol', 'Música']
    const ids = await Promise.all(termos.map((termo) => rodar(busca, { termo, esperaS: 5 })))
    const esperando = await ate('alguma esperar o limite', async () =>
      (await Promise.all(ids.map(obter))).find((e) => e.motivo?.startsWith('Limite de execuções')),
    )
    conferir('1. a que passa do limite espera na fila', esperando.estado === 'na_fila', esperando.estado)
    const juntas = await Promise.all(ids.map(terminar))
    conferir('1. as 6 terminam', todasCertas(juntas), resumir(juntas))
    conferir(
      '1. rodam 3 juntas, nem mais nem menos',
      maximoJuntas(juntas) === 3,
      String(maximoJuntas(juntas)),
    )
  }

  // O mesmo com horário: a do minuto seguinte começa sem esperar a anterior
  const testarHorario = async () => {
    const agendamento = await criar(
      'Busca com horário',
      'busca.mjs',
      { limite: 2 },
      { tipo: 'cron', cron: '* * * * *', sobreposicao: 'simultanea', parametros: { esperaS: 70 } },
    )
    const rodando = await ate(
      'duas do mesmo agendamento rodando',
      async () => {
        const { itens } = await chamar('GET', `execucoes?agendamentoId=${agendamento.id}&estado=em_execucao`)
        return itens.length === 2 && itens
      },
      140_000,
    )
    conferir(
      '1. agendamento com horário também roda junto',
      rodando.every((e) => e.origem === 'agendada'),
    )
  }

  // ---- 2. Limite 1: nunca duas ao mesmo tempo
  const testarExclusiva = async () => {
    const exclusiva = await criar('Exclusiva', 'exclusiva.mjs', { limite: 1 })
    const ids = await Promise.all([1, 2, 3, 4].map(() => rodar(exclusiva, { chave: String(process.pid) })))
    const execucoes = await Promise.all(ids.map(terminar))
    conferir('2. limite 1: as 4 terminam, uma após a outra', todasCertas(execucoes), resumir(execucoes))
    conferir('2. limite 1: nunca duas juntas, mesmo com 2 VMs livres', maximoJuntas(execucoes) === 1)
  }
  const testarUmaPorVm = async () => {
    const livre = await criar('Uma por VM', 'busca.mjs', { limite: 4 }, { poolId: umaPorVez.id })
    const ids = await Promise.all([1, 2, 3, 4].map(() => rodar(livre, { esperaS: 4 })))
    const execucoes = await Promise.all(ids.map(terminar))
    const porVm = ['VM-03', 'VM-04'].map((vm) => execucoes.filter((e) => e.vm === vm))
    conferir('2. uma por worker: as 4 terminam', todasCertas(execucoes), resumir(execucoes))
    conferir(
      '2. uma por worker: cada VM roda uma por vez, e as duas trabalham juntas',
      porVm.every((lista) => lista.length > 0 && maximoJuntas(lista) === 1) && maximoJuntas(execucoes) === 2,
      resumir(execucoes),
    )
  }

  // ---- 3. Erro no meio da automação
  const testarErro = async () => {
    const avisos = []
    const webhook = createServer((req, res) => {
      let corpo = ''
      req.on('data', (parte) => (corpo += parte))
      req.on('end', () => {
        avisos.push(JSON.parse(corpo).text)
        res.end()
      })
    })
    await new Promise((ok) => webhook.listen(0, '127.0.0.1', ok))
    webhook.unref()
    const url = `http://127.0.0.1:${webhook.address().port}`
    await chamar('POST', 'alertas', { nome: 'Teste', url, eventos: ['execucao_falhou'] })

    const comErro = await criar('Com erro', 'com-erro.mjs', { retentativas: 1, esperaRetentativaS: 1 })
    const e = await terminar(await rodar(comErro))
    conferir(
      '3. erro termina como falha, com o código',
      e.estado === 'falhou' && e.tentativas.at(-1).codigoSaida === 1,
      resumir([e]),
    )
    conferir('3. tentou de novo antes de desistir', e.tentativas.length === 2, String(e.tentativas.length))
    const log = await lerLog(e)
    conferir(
      '3. o log mostra o erro do Playwright',
      log.includes('TimeoutError') && log.includes('Emitir nota'),
      log,
    )
    conferir(
      '3. o alerta chega ao webhook',
      (await ate('alerta', async () => avisos.length > 0 && avisos)).some((texto) =>
        texto.includes('Com erro'),
      ),
      avisos.join(),
    )
    const corrigida = await terminar(await rodar(comErro, { corrigida: true }))
    conferir('3. depois da correção, volta a funcionar', corrigida.estado === 'concluida', corrigida.motivo)
  }

  // As partes não dependem umas das outras, então rodam juntas
  await Promise.all([testarBusca(), testarHorario(), testarExclusiva(), testarUmaPorVm(), testarErro()])
}

await teste.rodar(executar)
