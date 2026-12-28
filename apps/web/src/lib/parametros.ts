import { z } from 'zod'

const lerObjeto = (texto: string): Record<string, unknown> | undefined => {
  try {
    const valor: unknown = JSON.parse(texto.trim() || '{}')
    return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

/** Campo de texto com um objeto JSON. */
export const parametrosTextoSchema = z.string().transform((texto, ctx) => {
  const valor = lerObjeto(texto)
  if (valor) return valor
  ctx.addIssue({ code: 'custom', message: 'Escreva um objeto JSON válido, como {"mes": 12}' })
  return z.NEVER
})
