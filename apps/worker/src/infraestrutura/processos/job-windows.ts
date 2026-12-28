import { createRequire } from 'node:module'
import type Koffi from 'koffi'

const MATAR_AO_FECHAR = 0x2000
const LIMITES_ESTENDIDOS = 9
// JOBOBJECT_EXTENDED_LIMIT_INFORMATION em 64 bits; LimitFlags fica no byte 16
const TAMANHO = 144
const POSICAO_FLAGS = 16

/**
 * Coloca este processo num Job Object do Windows. Tudo o que ele iniciar entra no mesmo grupo e é
 * encerrado pelo sistema quando o executor sai, inclusive processos órfãos que o `taskkill` não acha.
 */
export const entrarNoJob = () => {
  if (process.platform !== 'win32') return false
  try {
    const koffi = createRequire(import.meta.url)('koffi') as typeof Koffi
    const kernel = koffi.load('kernel32.dll')
    const criar = kernel.func('void* __stdcall CreateJobObjectW(void* atributos, void* nome)')
    const configurar = kernel.func(
      'bool __stdcall SetInformationJobObject(void* job, int classe, void* dados, uint32_t tamanho)',
    )
    const atual = kernel.func('void* __stdcall GetCurrentProcess()')
    const incluir = kernel.func('bool __stdcall AssignProcessToJobObject(void* job, void* processo)')
    const job: unknown = criar(null, null)
    if (!job) return false
    const limites = Buffer.alloc(TAMANHO)
    limites.writeUInt32LE(MATAR_AO_FECHAR, POSICAO_FLAGS)
    return Boolean(configurar(job, LIMITES_ESTENDIDOS, limites, TAMANHO)) && Boolean(incluir(job, atual()))
  } catch {
    return false
  }
}
