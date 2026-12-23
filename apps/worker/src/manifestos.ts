import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, isAbsolute, join, relative, resolve } from 'node:path'
import { type Instalacao, type Manifesto, manifestoSchema } from '@repo/models'
import { z } from 'zod'
import { env } from './env'

const IGNORAR = new Set(['node_modules', '.git', '.venv', 'venv', '__pycache__', 'dist'])
const PROFUNDIDADE = 3
const PERMITIDOS = new Set(
  ['powershell', 'pwsh', 'py', 'python', 'uv', 'node', 'java', 'dotnet', ...env.WORKER_EXECUTAVEIS].map(
    (nome) => nome.toLowerCase().replace(/\.exe$/, ''),
  ),
)

const dentroDe = (pasta: string, alvo: string) => {
  const caminho = relative(realpathSync(pasta), realpathSync(alvo))
  return !caminho.startsWith('..') && !isAbsolute(caminho)
}

/** Confere o comando e devolve o caminho pronto para executar, sempre sem shell. */
export const resolverComando = (pasta: string, manifesto: Manifesto) => {
  const { executavel } = manifesto.comando
  const diretorio = resolve(pasta, manifesto.diretorio)
  if (!existsSync(diretorio) || !dentroDe(pasta, diretorio))
    throw new Error('"diretorio" precisa existir dentro da pasta da automação')
  if (/\.(cmd|bat)$/i.test(executavel))
    throw new Error('.cmd e .bat não são aceitos: chame-os de dentro de um script .ps1')
  if (!/[\\/]/.test(executavel)) {
    const nome = executavel.toLowerCase().replace(/\.exe$/, '')
    if (!PERMITIDOS.has(nome))
      throw new Error(
        `"${executavel}" não está na lista de programas permitidos nesta VM (WORKER_EXECUTAVEIS)`,
      )
    return { executavel, diretorio }
  }
  const caminho = resolve(pasta, executavel)
  if (!existsSync(caminho) || !statSync(caminho).isFile() || !dentroDe(pasta, caminho))
    throw new Error('O executável precisa existir dentro da pasta da automação')
  return { executavel: caminho, diretorio }
}

const ler = (pasta: string): Instalacao => {
  const texto = readFileSync(join(pasta, 'rpa.json'), 'utf8').replace(/^\uFEFF/, '')
  const base = {
    chave: basename(pasta),
    pasta,
    hash: createHash('sha256').update(texto).digest('hex').slice(0, 16),
  }
  try {
    const manifesto = manifestoSchema.parse(JSON.parse(texto))
    base.chave = manifesto.chave
    resolverComando(pasta, manifesto)
    return { ...base, manifesto, erro: null }
  } catch (erro) {
    const mensagem =
      erro instanceof z.ZodError ? z.prettifyError(erro) : String(erro instanceof Error ? erro.message : erro)
    return { ...base, manifesto: null, erro: mensagem.slice(0, 1000) }
  }
}

const procurar = (pasta: string, nivel: number): Instalacao[] => {
  try {
    if (existsSync(join(pasta, 'rpa.json'))) return [ler(pasta)]
    if (nivel === 0) return []
    return readdirSync(pasta, { withFileTypes: true })
      .filter((item) => item.isDirectory() && !IGNORAR.has(item.name))
      .flatMap((item) => procurar(join(pasta, item.name), nivel - 1))
  } catch {
    return []
  }
}

export const varrer = () => {
  const vistas = new Map<string, Instalacao>()
  for (const instalacao of env.WORKER_PASTAS.flatMap((pasta) => procurar(pasta, PROFUNDIDADE))) {
    const outra = vistas.get(instalacao.chave)
    vistas.set(
      instalacao.chave,
      outra
        ? { ...outra, manifesto: null, erro: `Chave repetida em ${outra.pasta} e ${instalacao.pasta}` }
        : instalacao,
    )
  }
  return [...vistas.values()]
}
