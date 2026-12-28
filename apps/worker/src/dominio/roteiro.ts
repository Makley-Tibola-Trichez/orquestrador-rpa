import { createHash } from 'node:crypto'
import { CODIGO_AMBIENTE, type Comando } from '@repo/models'

interface Partes extends Pick<Comando, 'preparacao' | 'comando'> {
  /** Pasta do código, onde o script roda. */
  pasta: string
}

/**
 * Monta o script PowerShell de uma execução a partir do que foi digitado na tela.
 *
 * Em volta dos dois campos entram os cuidados que antes cada automação precisava repetir: parar no
 * primeiro erro, acentos corretos e o código de saída do último programa chamado.
 */
export const montarRoteiro = ({ preparacao, comando, pasta }: Partes) => {
  const inicio = [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false',
    '$global:LASTEXITCODE = 0',
  ]
  return [
    ...inicio,
    ...(preparacao ? prepararUmaPorVez(preparacao, pasta) : []),
    '# Comando',
    comando,
    'exit $LASTEXITCODE',
    '',
  ].join('\r\n')
}

/**
 * Execuções simultâneas da mesma versão usam a mesma pasta. A trava impede que duas instalem as
 * dependências ao mesmo tempo e uma estrague a da outra; o comando principal roda em paralelo.
 */
const prepararUmaPorVez = (preparacao: string, pasta: string) => {
  const nome = createHash('sha256').update(pasta.toLowerCase()).digest('hex').slice(0, 16)
  return [
    '# Preparação',
    `$travaRpa = New-Object System.Threading.Mutex($false, 'rpa-${nome}')`,
    // Se a dona da trava morreu, o Windows avisa com este erro, mas já entrega a trava
    'try { [void]$travaRpa.WaitOne() } catch [System.Threading.AbandonedMutexException] { }',
    'try {',
    preparacao,
    '} finally { $travaRpa.ReleaseMutex() }',
    `if ($LASTEXITCODE -ne 0) { exit ${CODIGO_AMBIENTE} }`,
    '$global:LASTEXITCODE = 0',
  ]
}
