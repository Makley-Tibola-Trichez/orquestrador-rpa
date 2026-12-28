import { type Agendamento, agendamentoEntradaSchema, FUSO_PADRAO } from '@repo/models'
import { z } from 'zod'
import { NENHUM } from '~/lib/opcoes'
import { parametrosTextoSchema } from '~/lib/parametros'

/** No formulário, os parâmetros são texto e "sem calendário" é uma opção da lista. */
export const agendamentoFormSchema = z
  .looseObject({ calendarioId: z.string(), parametros: parametrosTextoSchema })
  .transform(
    (dados) =>
      ({
        ...dados,
        calendarioId: dados.calendarioId === NENHUM ? null : dados.calendarioId,
      }) as unknown as z.input<typeof agendamentoEntradaSchema>,
  )
  .pipe(agendamentoEntradaSchema)

export const valoresIniciais = (editando: Agendamento | undefined, automacaoId: string | undefined) => ({
  nome: editando?.nome ?? '',
  automacaoId: editando?.automacaoId ?? automacaoId ?? '',
  poolId: editando?.poolId ?? '',
  tipo: editando?.tipo ?? 'cron',
  cron: editando?.cron || '0 8 * * 1-5',
  intervaloMin: editando?.intervaloMin || 30,
  inicioLocal: editando?.inicioLocal ?? '',
  fuso: editando?.fuso ?? FUSO_PADRAO,
  parametros: JSON.stringify(editando?.parametros ?? {}, null, 2),
  prioridade: editando?.prioridade ?? 0,
  sobreposicao: editando?.sobreposicao ?? 'ignorar_nova',
  politicaPerdidas: editando?.politicaPerdidas ?? 'so_ultima',
  toleranciaMin: editando?.toleranciaMin ?? 60,
  calendarioId: editando?.calendarioId ?? NENHUM,
  acaoDiaBloqueado: editando?.acaoDiaBloqueado ?? 'pular',
  pularVespera: editando?.pularVespera ?? false,
  ativo: editando?.ativo ?? true,
})
