import { delimiter, join } from 'node:path'

// Variáveis que fariam a automação usar o ambiente de outra pessoa (o conflito de venv do Prefect)
// e as credenciais do próprio worker
const REMOVER =
  /^(VIRTUAL_ENV.*|CONDA_.*|PYTHON.*|UV_.*|PIP_.*|POETRY_.*|NODE_OPTIONS|NODE_PATH|NODE_ENV|NPM_.*|PNPM_.*|BUN_.*|INIT_CWD|TURBO_.*|WORKER_.*|ORQUESTRADOR_URL|AUTH_URL)$/i

/** Ambiente entregue à automação: o do usuário do Windows, sem restos de venv ou de ferramentas. */
export const ambienteLimpo = (origem: NodeJS.ProcessEnv): Record<string, string> => {
  const venvs = [origem.VIRTUAL_ENV, origem.CONDA_PREFIX]
    .filter((pasta) => pasta !== undefined)
    .flatMap((pasta) => [pasta, join(pasta, 'Scripts'), join(pasta, 'bin')])
    .map((pasta) => pasta.toLowerCase())
  const limpo: Record<string, string> = {}
  for (const [nome, valor] of Object.entries(origem)) {
    if (valor === undefined || REMOVER.test(nome)) continue
    limpo[nome] =
      nome.toUpperCase() === 'PATH'
        ? valor
            .split(delimiter)
            .filter((p) => !venvs.includes(p.toLowerCase().replace(/[\\/]+$/, '')))
            .join(delimiter)
        : valor
  }
  return limpo
}
