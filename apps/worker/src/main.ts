import { hostname } from 'node:os'
import { EnviarAndamento } from './aplicacao/enviar-andamento'
import { IniciarTentativa } from './aplicacao/iniciar-tentativa'
import { LimparCodigo } from './aplicacao/limpar-codigo'
import type { Registrador } from './aplicacao/portas'
import { TentativasEmAndamento } from './aplicacao/tentativas-em-andamento'
import { TratarMensagem } from './aplicacao/tratar-mensagem'
import { ConexaoComServidor } from './infraestrutura/api/conexao'
import { configuracao } from './infraestrutura/configuracao'
import { ArmazemEmDisco } from './infraestrutura/disco/armazem-em-disco'
import { TentativasEmDisco } from './infraestrutura/disco/tentativas-em-disco'
import { LancadorDeProcesso } from './infraestrutura/processos/lancador'

/*
 * Programa que fica ligado em cada VM. Ele não executa automações: recebe ordens, abre um `executor` para
 * cada uma e leva os logs e o resultado de volta ao servidor.
 *
 *   servidor ──ordem──> worker ──abre──> executor ──roda──> automação
 *      ^                  ^                  │
 *      └──logs e fim──────┴──lê os arquivos──┘   (dados/tentativas/<id>)
 *
 * As camadas, de dentro para fora:
 *   dominio/         regras, sem disco nem rede
 *   aplicacao/       casos de uso, que falam com o mundo por meio das interfaces de `portas.ts`
 *   infraestrutura/  implementação dessas interfaces: disco, processos, git e WebSocket
 *
 * Este arquivo só liga as peças.
 */

const VERSAO = '0.3.0'
const ENVIO_MS = 300
const LIMPEZA_MS = 6 * 60 * 60_000

const registrar: Registrador = (mensagem) => console.log(`${new Date().toISOString()} ${mensagem}`)

const repositorio = new TentativasEmDisco(configuracao.WORKER_DADOS)
const servidor = new ConexaoComServidor(configuracao, registrar)
// Retoma o que ficou em andamento antes de um reinício
const emAndamento = new TentativasEmAndamento(repositorio)

const iniciarTentativa = new IniciarTentativa(
  repositorio,
  emAndamento,
  new LancadorDeProcesso(repositorio),
  registrar,
)
const tratarMensagem = new TratarMensagem(servidor, repositorio, emAndamento, iniciarTentativa, registrar)
const enviarAndamento = new EnviarAndamento(emAndamento, servidor)
const limparCodigo = new LimparCodigo(new ArmazemEmDisco(configuracao.WORKER_DADOS))

/** Um erro numa rodada é registrado e a próxima tenta de novo. */
const repetir = (ms: number, tarefa: string, executar: () => void) =>
  setInterval(() => {
    try {
      executar()
    } catch (erro) {
      registrar(`Falha ao ${tarefa}: ${erro instanceof Error ? erro.message : String(erro)}`)
    }
  }, ms)

repetir(ENVIO_MS, 'enviar o andamento', () => enviarAndamento.executar())
repetir(LIMPEZA_MS, 'limpar versões antigas', () => limparCodigo.executar())

servidor.iniciar({
  apresentar: () => ({
    tipo: 'ola',
    versao: VERSAO,
    maquina: hostname(),
    tentativas: emAndamento.ids,
  }),
  receber: (mensagem) => tratarMensagem.executar(mensagem),
})
