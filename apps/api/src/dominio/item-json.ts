/** Tamanho máximo do argumento montado: o `cmd.exe`, por onde passam os programas `.cmd`, aceita 8.191. */
export const MAX_ARGUMENTO = 8000

/** O comando pede os dados do item como argumento? No PowerShell, maiúsculas não fazem diferença. */
export const usaItemJson = (comando: string) => /\$(ItemJson\b|\{ItemJson\})/i.test(comando)

const emUnicode = (texto: string) =>
  [...Array(texto.length).keys()]
    .map((i) => `\\u${texto.charCodeAt(i).toString(16).padStart(4, '0')}`)
    .join('')

const CURTOS: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }

/**
 * JSON em um único argumento de linha de comando, igual ao passar pelo PowerShell 5.1 e pelo `cmd.exe`.
 *
 * Só ficam como estão letras, números e a pontuação do próprio JSON. Todo o resto vira `\uXXXX`, que qualquer
 * leitor de JSON entende: não sobra espaço para dividir o argumento, nem símbolo que possa iniciar outro
 * comando. As aspas levam uma barra porque o PowerShell 5.1 as perderia ao chamar um programa.
 */
export const montarArgumento = (dados: unknown) =>
  JSON.stringify(dados)
    .replace(/\\(u[0-9a-f]{4}|.)/g, (escape, codigo: string) =>
      codigo.length > 1 ? escape : emUnicode(CURTOS[codigo] ?? codigo),
    )
    .replace(/\\u[0-9a-f]{4}|[^A-Za-z0-9{}[\]":,._+-]/g, (trecho) =>
      trecho.length > 1 ? trecho : emUnicode(trecho),
    )
    .replaceAll('"', '\\"')

/** Define `$ItemJson` antes do comando. As aspas simples são seguras: o argumento nunca as contém. */
export const comItemJson = (comando: string, dados: unknown) =>
  usaItemJson(comando) ? `$ItemJson = '${montarArgumento(dados)}'\r\n${comando}` : comando
