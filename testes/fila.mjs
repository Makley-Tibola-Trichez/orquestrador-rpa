// Prova as automações do tipo Fila com Kafka, API, processo da fila e VMs de verdade.
// Uso: pnpm test:fila (precisa dos bancos e do Kafka ligados: pnpm fila:up)
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { ate, prepararAmbiente, statusDe } from './apoio.mjs'

const daApi = createRequire(resolve('apps/api/package.json'))
const pg = daApi('pg')
const { Kafka, logLevel } = daApi('@confluentinc/kafka-javascript').KafkaJS

// Grupos independentes, cada um com bancos, portas e tópicos próprios. Sem escolher um, rodam todos juntos
const GRUPOS = { fluxo: 3310, quedas: 3410, vms: 3510 }
const grupo = process.argv[2]
if (!GRUPOS[grupo]) {
  const codigos = await Promise.all(
    Object.keys(GRUPOS).map(
      (nome) =>
        new Promise((ok) => {
          const processo = spawn(process.execPath, [process.argv[1], nome])
          for (const fluxo of [processo.stdout, processo.stderr])
            fluxo.on('data', (d) => process.stdout.write(String(d).replaceAll(/^(?=.)/gm, `[${nome}] `)))
          processo.once('exit', ok)
        }),
    ),
  )
  process.exit(codigos.some((codigo) => codigo !== 0) ? 1 : 0)
}

const BROKERS = process.env.KAFKA_BROKERS || '127.0.0.1:9092'
const PREFIXO = `teste-${process.pid}`
const TOPICO = `${PREFIXO}.fila.itens.v1`
const teste = prepararAmbiente({
  nome: `fila_${grupo}`,
  porta: GRUPOS[grupo],
  extras: {
    KAFKA_BROKERS: BROKERS,
    KAFKA_PREFIXO_TOPICOS: PREFIXO,
    KAFKA_GRUPO: PREFIXO,
    FILA_PORT: String(GRUPOS[grupo] + 20),
  },
})
const { conferir, chamar, pasta } = teste
const kafka = new Kafka({ kafkaJS: { brokers: [BROKERS], logLevel: logLevel.ERROR } })

const FINAIS = ['concluido', 'falhou', 'em_revisao', 'cancelado']
const contar = (lista, chave) => lista.reduce((t, x) => ({ ...t, [x[chave]]: (t[x[chave]] ?? 0) + 1 }), {})
const inicios = () => {
  const arquivo = join(pasta, 'inicios.txt')
  return existsSync(arquivo) ? readFileSync(arquivo, 'utf8').trim().split('\n') : []
}
const anotado = (id) => JSON.parse(readFileSync(join(pasta, `${id}.json`), 'utf8'))

/** O que as VMs recebem do sistema operacional; o resto vem do orquestrador. */
const daVm = { TESTE_PASTA: pasta }

const gerarItens = (prefixo, total, dados = {}) =>
  Array.from({ length: total }, (_, i) => ({ referencia: `${prefixo}-${i + 1}`, dados }))
const grande = (tamanho) => [{ referencia: `grande-${tamanho}`, dados: { texto: 'x'.repeat(tamanho) } }]
const ordemDosInicios = (prefixo) =>
  inicios()
    .filter((r) => r.startsWith(prefixo))
    .join()

const conferirDlq = async () => {
  const consumidor = kafka.consumer({
    kafkaJS: { groupId: `${PREFIXO}-dlq`, fromBeginning: true, autoCommit: false },
  })
  const lidas = []
  await consumidor.connect()
  await consumidor.subscribe({ topics: [`${PREFIXO}.fila.dlq.v1`] })
  await consumidor.run({
    eachMessage: async ({ message }) => void lidas.push(JSON.parse(String(message.value))),
  })
  await ate('mensagem inválida na DLQ', async () => lidas.some((m) => m.motivo === 'Mensagem inválida'))
  conferir('7. mensagem inválida vai para a DLQ sem travar as outras', true)
  await consumidor.disconnect()
}

const executar = async () => {
  if (grupo === 'fluxo') await conferirMigracao()
  await teste.criarBancos()
  await teste.executarDaApi('topicos')
  let api = teste.subirApi()
  await teste.apiNoAr()
  let processoFila = teste.subirFila()
  await teste.entrar()

  // ---- Cadastros
  const area = await chamar('POST', 'areas', { nome: 'Testes' })
  const processo = await chamar('POST', 'processos', { nome: 'Testes', tempoManualMin: 5 })
  const criarPool = (nome, limitePorVm, limiteFilaPorVm) =>
    chamar('POST', 'pools', { nome, limitePorVm, limiteFilaPorVm })
  const duas = await criarPool('Duas VMs', 2, 5)
  const uma = await criarPool('Uma vaga', 1, 1)
  const criarVm = async (nome, pool) => ({
    nome,
    ...(await chamar('POST', 'workers', { nome, poolId: pool.id })),
  })
  const vmA = await criarVm('VM-A', duas)
  const vmB = await criarVm('VM-B', duas)
  const vmC = await criarVm('VM-C', uma)
  for (const vm of [vmA, vmB, vmC]) teste.ligarWorker(vm, vm.nome, daVm)
  await ate('VMs online', async () => (await chamar('GET', 'workers')).every((w) => w.presenca === 'online'))

  const criar = (nome, tipo, pool, extras = {}) =>
    chamar('POST', 'automacoes', {
      nome,
      tipo,
      poolId: pool?.id ?? null,
      origemCodigo: 'pasta',
      pastaLocal: resolve('testes/itens'),
      comando: 'node item.mjs $ItemJson',
      areaId: area.id,
      processoId: processo.id,
      ...(tipo === 'fila' ? { limite: null, tempoLimiteMin: null } : { limite: 10 }),
      ...extras,
    })
  const criarFila = (nome, pool, extras) => criar(nome, 'fila', pool, extras)
  const registrar = async (fila, itens) => (await chamar('POST', `filas/${fila.id}/itens`, { itens })).itens
  const listar = async (fila, filtro = '') =>
    (await chamar('GET', `filas/${fila.id}/itens?porPagina=100${filtro}`)).itens
  const obter = (fila, id) => chamar('GET', `filas/${fila.id}/itens/${id}`)
  const agir = (fila, id, acao) => chamar('POST', `filas/${fila.id}/itens/${id}/${acao}`, {})
  const terminar = (fila, total, ms = 60_000) =>
    ate(
      'itens terminarem',
      async () => {
        const lista = await listar(fila)
        const prontos = lista.filter((i) => FINAIS.includes(i.estado))
        return prontos.length === total ? prontos : JSON.stringify(contar(lista, 'estado'))
      },
      ms,
    )
  const emEstado = (fila, id, estado, ms) =>
    ate(
      `item ${estado}`,
      async () => {
        const item = await obter(fila, id)
        return item.estado === estado ? item : item.estado
      },
      ms,
    )
  const execucaoDe = async (item) => chamar('GET', `execucoes/${item.execucaoId}`)

  const pedir = async ({ id }, parametros) =>
    (await chamar('POST', `automacoes/${id}/executar`, { parametros })).id

  // ---- 1. Limite por VM, sem limite na automação
  const testarLimite = async () => {
    const fila = await criarFila('Limite', duas)
    await registrar(fila, gerarItens('limite', 11, { esperaS: 8 }))
    const rodando = await ate('10 itens rodando', async () => {
      const lista = await listar(fila, '&estado=em_andamento')
      const execucoes = await Promise.all(lista.map(execucaoDe))
      const ativas = execucoes.filter((e) => e.estado === 'em_execucao')
      return ativas.length === 10 ? ativas : `${ativas.length} rodando`
    })
    const porVm = contar(rodando, 'vm')
    conferir(
      '1. 5 itens em cada VM ao mesmo tempo',
      porVm['VM-A'] === 5 && porVm['VM-B'] === 5,
      JSON.stringify(porVm),
    )
    conferir('1. o 11º espera', (await listar(fila, '&estado=disponivel')).length === 1)
    const prontos = await terminar(fila, 11)
    conferir(
      '1. todos concluem',
      prontos.every((i) => i.estado === 'concluido'),
    )
    const { historico } = await obter(fila, prontos[0].id)
    conferir(
      '1. histórico completo',
      historico.map((h) => h.para).join() === 'recebido,disponivel,em_andamento,concluido',
      historico.map((h) => h.para).join(),
    )
  }

  // ---- 2 e 13. VM permitida e variáveis de cada VM
  const testarPermitidaEVariaveis = async () => {
    const gravar = (vm, valor) =>
      chamar('PUT', `workers/${vm.id}/variaveis`, {
        variaveis: [
          { nome: 'TESTE_DA_VM', valor },
          { nome: 'TESTE_SIGILOSA', valor: `segredo-${valor}`, sigilosa: true },
        ],
      })
    await gravar(vmA, 'da-vm-a')
    await gravar(vmB, 'da-vm-b')
    const { variaveis } = await chamar('GET', `workers/${vmA.id}/variaveis`)
    conferir('13. a tela não recebe a sigilosa', variaveis.find((v) => v.sigilosa).valor === null)
    await chamar('PUT', `workers/${vmA.id}/variaveis`, { variaveis })
    conferir(
      '13. desmarcar sigilosa sem informar o valor é recusado',
      (await statusDe(
        chamar('PUT', `workers/${vmA.id}/variaveis`, {
          variaveis: variaveis.map((v) => ({ ...v, sigilosa: false })),
        }),
      )) === 400,
    )
    for (const [vm, valor] of [
      [vmA, 'da-vm-a'],
      [vmB, 'da-vm-b'],
    ]) {
      const fila = await criarFila(`Só na ${vm.nome}`, duas, { vmIds: [vm.id] })
      await registrar(fila, gerarItens(vm.nome, 7, { esperaS: 1 }))
      const prontos = await terminar(fila, 7)
      const execucoes = await Promise.all(prontos.map(execucaoDe))
      conferir(
        `2. itens só na ${vm.nome}`,
        execucoes.every((e) => e.vm === vm.nome),
      )
      conferir(
        `13. variável da ${vm.nome}`,
        prontos.every((i) => anotado(i.id).ambiente.TESTE_DA_VM === valor),
      )
      const [e] = execucoes
      const log = await ate('log da execução', async () => {
        const linhas = await chamar('GET', `execucoes/${e.id}/logs?tentativaId=${e.tentativas[0].id}`)
        const texto = linhas.map((l) => l.texto).join('\n')
        return texto.includes('variáveis:') && { texto }
      })
      conferir('13. sigilosa escondida no log', !log.texto.includes('segredo-'), log.texto)
    }
    const daOutra = criarFila('VM errada', duas, { vmIds: [vmC.id] })
    conferir('2. VM de outro pool é recusada', (await statusDe(daOutra)) === 400)
  }

  // ---- 12. O conteúdo chega igual ao programa
  const testarConteudo = async () => {
    const dados = {
      aspas: `"duplas" e 'simples' \\" \\`,
      acentos: 'ação, coração 😀',
      linhas: 'uma\r\noutra\ttabulada',
      caminho: 'C:\\pasta com espaço\\',
      simbolos: '& | < > ^ % %PATH% ! ; = ( ) $env:PATH `',
      injecao: `'; Set-Content invadido.txt 1; ' & echo 1 > invadido.txt & "`,
      numeros: [1, -2.5, 1e30, null, true],
      'campo com espaço': { vazio: '' },
    }
    const comandos = { node: 'node item.mjs $ItemJson', cmd: '.\\item.cmd $ItemJson' }
    if (spawnSync('python', ['--version']).status === 0) comandos.python = 'python item.py $ItemJson'
    else console.log('AVISO python não encontrado: o caso dele não foi testado')
    for (const [nome, comando] of Object.entries(comandos)) {
      const fila = await criarFila(`Conteúdo ${nome}`, duas, { comando })
      const [{ id }] = await registrar(fila, [{ referencia: 'conteúdo', dados }])
      const [pronto] = await terminar(fila, 1)
      const recebido = pronto.estado === 'concluido' ? anotado(id) : { argumentos: [], item: {} }
      const igual = JSON.stringify(dados)
      const [argumento] = recebido.argumentos
      conferir(
        `12. ${nome} recebe $ItemJson igual`,
        recebido.argumentos.length === 1 && JSON.stringify(JSON.parse(argumento)) === igual,
        `${pronto.motivo} ${recebido.argumentos}`,
      )
      conferir(`12. ${nome} recebe o arquivo igual`, JSON.stringify(recebido.item.dados) === igual)
    }
    const criado = readdirSync('testes/itens').includes('invadido.txt')
    conferir('12. o conteúdo não executa comandos', !criado)

    const fila = await criarFila('Conteúdo grande', duas)
    conferir(
      '12. grande demais para argumento é recusado',
      (await statusDe(registrar(fila, grande(9000)))) === 400,
    )
    const soArquivo = await criarFila('Só arquivo', duas, { comando: 'node item.mjs' })
    const [{ id }] = await registrar(soArquivo, grande(60_000))
    await terminar(soArquivo, 1)
    conferir('12. até 64 KB pelo arquivo', anotado(id).item.dados.texto.length === 60_000)
    conferir('12. acima de 64 KB é recusado', (await statusDe(registrar(soArquivo, grande(70_000)))) === 400)
  }

  // ---- 7. Repetições
  const testarRepeticao = async () => {
    const fila = await criarFila('Repetição', duas)
    const pedido = [{ referencia: 'unica' }, { referencia: 'unica' }, { referencia: 'outra' }]
    const respostas = await Promise.all([1, 2, 3, 4].map(() => registrar(fila, pedido)))
    const ids = new Set(
      respostas
        .flat()
        .filter((i) => i.referencia === 'unica')
        .map((i) => i.id),
    )
    conferir('7. pedidos simultâneos criam um item só', ids.size === 1)
    conferir('7. só um não é repetido', respostas.flat().filter((i) => !i.repetido).length === 2)
    await terminar(fila, 2)

    const produtor = kafka.producer()
    await produtor.connect()
    await produtor.send({
      topic: TOPICO,
      messages: [
        ...[...ids, ...ids].map((itemId) => ({ key: itemId, value: JSON.stringify({ itemId }) })),
        { key: 'x', value: 'não é json' },
      ],
    })
    await produtor.disconnect()
    const [{ id: marcador }] = await registrar(fila, [{ referencia: 'depois' }])
    await emEstado(fila, marcador, 'concluido')
    conferir('7. mensagem repetida não roda de novo', inicios().filter((r) => r === 'unica').length === 1)
    await conferirDlq()
  }

  // ---- 10 e 4. Prioridade e cotas separadas, numa VM com uma vaga de cada
  const testarPrioridadeECotas = async () => {
    const fila = await criarFila('Prioridade', uma, { prioridade: 0 })
    const [{ id: primeiro }] = await registrar(fila, [{ referencia: 'p-primeiro', dados: { esperaS: 8 } }])
    await emEstado(fila, primeiro, 'em_andamento')
    await registrar(fila, [
      { referencia: 'p-zero' },
      { referencia: 'p-cinco', prioridade: 5 },
      { referencia: 'p-menos', prioridade: -1 },
    ])

    const criarSobDemanda = (nome, prioridade) =>
      criar(nome, 'execucao', uma, { prioridade, comando: 'node item.mjs' })
    const normal = await criarSobDemanda('Sob demanda', 0)
    const urgente = await criarSobDemanda('Sob demanda urgente', 9)
    const longa = await pedir(normal, { nome: 'd-primeira', esperaS: 6 })
    await ate('sob demanda rodando com a fila cheia', async () => {
      const [execucao, item] = await Promise.all([chamar('GET', `execucoes/${longa}`), obter(fila, primeiro)])
      return execucao.estado === 'em_execucao' && item.estado === 'em_andamento'
    })
    conferir('4. fila cheia não impede a sob demanda, nem o contrário', true)
    await pedir(normal, { nome: 'd-normal' })
    const ultima = await pedir(urgente, { nome: 'd-urgente' })
    await terminar(fila, 4)
    await ate('sob demanda terminar', async () => {
      const ordem = inicios().filter((r) => r.startsWith('d-'))
      return ordem.length === 3 && (await chamar('GET', `execucoes/${ultima}`)).encerradaEm !== null
    })
    conferir(
      '10. itens saem por prioridade',
      ordemDosInicios('p-') === 'p-primeiro,p-cinco,p-zero,p-menos',
      ordemDosInicios('p-'),
    )
    conferir(
      '10. sob demanda sai por prioridade',
      ordemDosInicios('d-') === 'd-primeira,d-urgente,d-normal',
      ordemDosInicios('d-'),
    )
  }

  // ---- 3. Muitos itens não atrasam as agendadas
  const testarVolume = async () => {
    const fila = await criarFila('Volume', uma)
    const inicio = Date.now()
    await Promise.all(
      Array.from({ length: 20 }, (_, lote) => registrar(fila, gerarItens(`v${lote}`, 500, { esperaS: 1 }))),
    )
    console.log(`      10 mil itens registrados em ${Date.now() - inicio} ms`)
    await ate(
      '10 mil itens disponíveis',
      async () => {
        const { contagem } = await chamar('GET', `filas/${fila.id}`)
        return contagem.recebido === 0 || `${contagem.recebido} recebidos`
      },
      60_000,
    )
    console.log(`      10 mil itens passaram pelo Kafka em ${Date.now() - inicio} ms`)
    const agendada = await criar('Agendada', 'agendada', undefined, { comando: 'node item.mjs' })
    const { id } = await chamar('POST', 'agendamentos', {
      nome: 'Todo minuto',
      automacaoId: agendada.id,
      poolId: uma.id,
      tipo: 'cron',
      cron: '* * * * *',
      parametros: { nome: 'agendada' },
    })
    const execucao = await ate(
      'agendada rodar',
      async () => {
        const { itens: lista } = await chamar('GET', `execucoes?agendamentoId=${id}&estado=concluida`)
        return lista.length > 0 && chamar('GET', `execucoes/${lista[0].id}`)
      },
      90_000,
    )
    const atraso = Date.parse(execucao.tentativas[0].iniciadaEm) - Date.parse(execucao.previstoPara)
    conferir('3. com 10 mil itens esperando, a agendada sai em até 5 s', atraso <= 5000, `${atraso} ms`)
    await chamar('DELETE', `agendamentos/${id}`)
    await chamar('POST', `filas/${fila.id}/pausar`)
    const { impedimento, contagem } = await chamar('GET', `filas/${fila.id}`)
    conferir('3. pausar segura a fila', impedimento.startsWith('Pausada') && contagem.disponivel > 9000)
  }

  // ---- 8. Falhas
  const testarFalhas = async () => {
    const fila = await criarFila('Falhas', duas, {
      retentativas: 1,
      esperaRetentativaS: 0,
      codigosSemRetentativa: '42',
    })
    const [repete, definitivo] = await registrar(fila, [
      { referencia: 'f-repete', dados: { codigo: 1 } },
      { referencia: 'f-definitivo', dados: { codigo: 42 } },
    ])
    await terminar(fila, 2)
    conferir('8. repete e depois falha', (await obter(fila, repete.id)).tentativas === 2)
    conferir('8. código definitivo não repete', (await obter(fila, definitivo.id)).tentativas === 1)

    const seguidas = await criarFila('Cinco falhas', duas, { retentativas: 0, limite: 1 })
    const marca = join(pasta, 'sistema-fora')
    writeFileSync(marca, '')
    await registrar(seguidas, gerarItens('s', 8, { falhaSeExiste: marca }))
    const pausada = await ate('fila pausar', async () => {
      const f = await chamar('GET', `filas/${seguidas.id}`)
      return f.pausada && f.contagem.em_andamento === 0 && f
    })
    conferir(
      '8. cinco falhas seguidas pausam a fila',
      pausada.contagem.falhou === 5 && pausada.contagem.disponivel === 3,
      JSON.stringify(pausada.contagem),
    )
    const eventos = await chamar('GET', 'eventos')
    const lista = Array.isArray(eventos) ? eventos : eventos.itens
    conferir(
      '8. a pausa vira evento',
      lista.some((e) => e.tipo === 'fila_pausada'),
    )
    rmSync(marca)
    await chamar('POST', `filas/${seguidas.id}/retomar`)
    for (const item of await listar(seguidas, '&estado=falhou')) await agir(seguidas, item.id, 'reabrir')
    const prontos = await terminar(seguidas, 8)
    conferir(
      '8. reabertos concluem',
      prontos.every((i) => i.estado === 'concluido'),
    )
  }

  // ---- 11. Tempo limite
  const testarTempoLimite = async () => {
    const fila = await criarFila('Tempo limite', duas, { tempoLimiteMin: 1 })
    const [{ id }] = await registrar(fila, [{ referencia: 'demorado', dados: { esperaS: 600 } }])
    const item = await emEstado(fila, id, 'em_revisao', 100_000)
    const execucao = await execucaoDe(item)
    conferir(
      '11. passou do limite: encerra e pede revisão',
      execucao.estado === 'tempo_esgotado',
      execucao.estado,
    )
    await agir(fila, id, 'concluir')
    conferir('11. uma pessoa conclui', (await obter(fila, id)).estado === 'concluido')
  }

  // ---- Cancelar
  const testarCancelar = async () => {
    const fila = await criarFila('Cancelar', duas)
    const [{ id }] = await registrar(fila, [{ referencia: 'cancelado', dados: { esperaS: 600 } }])
    await ate('programa começar', async () => inicios().includes('cancelado'))
    await agir(fila, id, 'cancelar')
    await emEstado(fila, id, 'em_revisao')
    conferir('cancelar o que começou encerra e pede revisão', true)
    const { execucaoId } = await obter(fila, id)
    conferir(
      'execução de item não é executada de novo à mão',
      (await statusDe(chamar('POST', `execucoes/${execucaoId}/reexecutar`, {}))) !== 200,
    )
    await chamar('POST', `filas/${fila.id}/pausar`)
    const [{ id: antes }] = await registrar(fila, [{ referencia: 'antes' }])
    await emEstado(fila, antes, 'disponivel')
    await agir(fila, antes, 'cancelar')
    conferir('cancelar antes de começar não pede revisão', (await obter(fila, antes)).estado === 'cancelado')
  }

  // ---- 9. Sistemas externos
  const testarIntegracoes = async () => {
    const [a, b] = [await criarFila('Integração A', duas), await criarFila('Integração B', duas)]
    const sistema = await chamar('POST', 'integracoes', { nome: 'ERP', filaIds: [a.id] })
    const pedirToken = async ({ clientId, clientSecret }, scope) => {
      const r = await fetch(`${teste.API}/auth/token`, {
        method: 'POST',
        headers: { authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}` },
        body: new URLSearchParams({ grant_type: 'client_credentials', ...(scope ? { scope } : {}) }),
      })
      return { status: r.status, token: (await r.json()).access_token }
    }
    const enviar = async (token, fila) => {
      const r = await fetch(`${teste.API}/api/filas/${fila.id}/itens`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ referencia: 'pedido-1', dados: {} }),
      })
      return r.status
    }
    const { token } = await pedirToken(sistema)
    conferir('9. sistema registra na fila dele', (await enviar(token, a)) === 202)
    conferir('9. e recebe 403 nas outras', (await enviar(token, b)) === 403)
    conferir('9. credencial de VM não registra', (await enviar((await pedirToken(vmA)).token, a)) === 403)
    conferir('9. sistema não pede escopo de VM', (await pedirToken(sistema, 'worker')).status === 400)
    conferir('9. token falso recebe 401', (await enviar('falso', a)) === 401)
    const leitura = await fetch(`${teste.API}/api/filas`, { headers: { authorization: `Bearer ${token}` } })
    conferir('9. sistema não lê as filas', leitura.status === 401)
    await chamar('PUT', `integracoes/${sistema.id}`, { nome: 'ERP', filaIds: [a.id], ativo: false })
    conferir('9. desativar vale na hora', (await enviar(token, a)) === 403)
  }

  // ---- Troca de tipo
  const testarTipos = async () => {
    const fila = await criarFila('Tipos', duas)
    const mudar = (id, tipo, extras) =>
      chamar('PUT', `automacoes/${id}`, {
        nome: 'Tipos',
        tipo,
        origemCodigo: 'pasta',
        pastaLocal: resolve('testes/itens'),
        comando: 'node item.mjs',
        areaId: area.id,
        processoId: processo.id,
        poolId: duas.id,
        ...extras,
      })
    const agendar = { nome: 'x', automacaoId: fila.id, poolId: duas.id, tipo: 'manual' }
    conferir('fila não aceita agendamento', (await statusDe(chamar('POST', 'agendamentos', agendar))) === 409)
    await mudar(fila.id, 'execucao')
    await mudar(fila.id, 'agendada')
    const { id } = await chamar('POST', 'agendamentos', agendar)
    conferir('com agendamento, o tipo não muda', (await statusDe(mudar(fila.id, 'execucao'))) === 409)
    await chamar('DELETE', `agendamentos/${id}`)
    await mudar(fila.id, 'fila')
    await registrar(fila, [{ referencia: 'x' }])
    await terminar(fila, 1)
    conferir('com histórico, não sai do tipo fila', (await statusDe(mudar(fila.id, 'execucao'))) === 409)
    const visiveis = await chamar('GET', 'agendamentos')
    conferir('agendamento do sistema não aparece', !visiveis.some((g) => g.tecnico))
  }

  // ---- 5 e 6. Quedas. Por último e sozinhos, porque derrubam o que os outros usam
  const testarQuedas = async () => {
    // Kafka fora: o processo da fila sobe sem conseguir falar com ele
    await teste.derrubar(processoFila)
    processoFila = teste.subirFila({ KAFKA_BROKERS: '127.0.0.1:1' })
    const fila = await criarFila('Quedas', duas)
    await registrar(fila, gerarItens('k', 20))
    const sobDemanda = await criar('Com Kafka fora', 'execucao', duas, { comando: 'node item.mjs' })
    const { id: execucaoId } = await chamar('POST', `automacoes/${sobDemanda.id}/executar`, {
      parametros: { nome: 'sem-kafka' },
    })
    await ate(
      'execução com o Kafka fora',
      async () => (await chamar('GET', `execucoes/${execucaoId}`)).estado === 'concluida',
    )
    const { contagem } = await chamar('GET', `filas/${fila.id}`)
    conferir(
      '5. Kafka fora: itens aceitos e o resto roda',
      contagem.recebido === 20,
      JSON.stringify(contagem),
    )
    await teste.derrubar(processoFila)
    processoFila = teste.subirFila()
    await terminar(fila, 20)
    conferir('5. Kafka volta: os itens seguem', true)

    // Processo da fila morto no meio do envio
    const morto = await criarFila('Processo morto', duas)
    await registrar(morto, gerarItens('m', 60))
    await teste.derrubar(processoFila)
    await esperar(500)
    processoFila = teste.subirFila()
    await terminar(morto, 60, 90_000)
    const vezes = inicios().filter((r) => r.startsWith('m-'))
    conferir(
      '6. processo da fila cai: nada se perde nem repete',
      vezes.length === 60 && new Set(vezes).size === 60,
      String(vezes.length),
    )

    // API derrubada com itens rodando
    const semApi = await criarFila('API morta', duas)
    await registrar(semApi, gerarItens('a', 10, { esperaS: 6 }))
    await ate('10 começarem', async () => inicios().filter((r) => r.startsWith('a-')).length === 10)
    await teste.derrubar(api)
    await esperar(7000)
    api = teste.subirApi()
    await teste.apiNoAr()
    const prontos = await terminar(semApi, 10, 90_000)
    conferir(
      '6. API cai: os itens concluem',
      prontos.every((i) => i.estado === 'concluido'),
      JSON.stringify(contar(prontos, 'estado')),
    )
    conferir('6. API cai: nenhum repete', inicios().filter((r) => r.startsWith('a-')).length === 10)
  }

  // ---- 6. Quedas de VM, cada uma com a própria VM
  const montar = async (nome, extras) => {
    const pool = await criarPool(nome, 1, 1)
    const vm = await criarVm(nome, pool)
    const worker = teste.ligarWorker(vm, nome, daVm)
    const fila = await criarFila(nome, pool, extras)
    const [{ id }] = await registrar(fila, [{ referencia: nome, dados: { esperaS: 10 } }])
    await ate('item começar na VM', async () => inicios().includes(nome))
    return { fila, id, worker, religar: () => teste.ligarWorker(vm, nome, daVm) }
  }
  const testarVms = async () => {
    // Só o serviço do worker reinicia: o programa continua
    const reinicio = async () => {
      const { fila, id, worker, religar } = await montar('Worker reiniciado')
      await teste.derrubar(worker)
      religar()
      await emEstado(fila, id, 'concluido')
      const vezes = inicios().filter((r) => r === 'Worker reiniciado').length
      conferir('6. worker reinicia: o item conclui sem repetir', vezes === 1, String(vezes))
    }

    const queda = async (nome, repetirInterrompida, esperado, tentativas) => {
      const { fila, id, worker, religar } = await montar(nome, { repetirInterrompida, esperaRetentativaS: 0 })
      // Com /T cai também o programa: é a VM desligando
      spawnSync('taskkill', ['/PID', String(worker.pid), '/T', '/F'])
      await teste.derrubar(worker)
      religar()
      // O worker espera 60 s sem sinal do programa antes de dar a execução como interrompida
      const item = await emEstado(fila, id, esperado, 110_000)
      conferir(`6. ${nome}: ${esperado}`, item.tentativas === tentativas, String(item.tentativas))
    }
    await Promise.all([
      reinicio(),
      queda('VM cai', false, 'em_revisao', 1),
      queda('VM cai e a fila repete', true, 'concluido', 2),
    ])
  }

  if (grupo === 'quedas') await testarQuedas()
  else if (grupo === 'vms') await testarVms()
  else {
    await testarLimite()
    await Promise.all([
      testarPermitidaEVariaveis().then(testarConteudo),
      testarPrioridadeECotas().then(testarVolume),
      testarRepeticao(),
      testarFalhas(),
      testarTempoLimite(),
      testarCancelar(),
      testarIntegracoes(),
      testarTipos(),
    ])
  }
  await apagarTopicos()
}

const apagarTopicos = async () => {
  const admin = kafka.admin()
  await admin.connect()
  await admin.deleteTopics({ topics: [TOPICO, `${PREFIXO}.fila.dlq.v1`] })
  await admin.disconnect()
}

/** 14. A migração troca "normal" e "alta" por números sem perder os agendamentos. */
const conferirMigracao = async () => {
  await teste.criarBancos()
  const banco = new pg.Client({ connectionString: teste.bancoUrl })
  await banco.connect()
  const migracoes = readdirSync('apps/api/drizzle')
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .toSorted()
  const aplicar = async (arquivos) => {
    for (const arquivo of arquivos) await banco.query(readFileSync(join('apps/api/drizzle', arquivo), 'utf8'))
  }
  await aplicar(migracoes.filter((m) => m < '0005'))
  // Sem conferir as chaves estrangeiras: aqui só interessa a coluna
  await banco.query('set session_replication_role = replica')
  for (const [nome, prioridade] of [
    ['a', 'alta'],
    ['b', 'normal'],
  ])
    await banco.query(
      `insert into agendamentos (nome, automacao_id, pool_id, tipo, fuso, prioridade, sobreposicao, politica_perdidas, ancora)
       values ($1, gen_random_uuid(), gen_random_uuid(), 'manual', 'America/Sao_Paulo', $2, 'enfileirar', 'ignorar', now())`,
      [nome, prioridade],
    )
  await banco.query('set session_replication_role = default')
  await banco.query('alter table agendamentos disable trigger all')
  await aplicar(migracoes.filter((m) => m >= '0005'))
  const { rows } = await banco.query(
    'select nome, prioridade, tecnico from agendamentos order by prioridade desc',
  )
  conferir(
    '14. alta e normal viram 1 e 0',
    JSON.stringify(rows.map((r) => [r.nome, r.prioridade])) === '[["a",1],["b",0]]',
    JSON.stringify(rows),
  )
  await banco.end()
}

await teste.rodar(executar)
