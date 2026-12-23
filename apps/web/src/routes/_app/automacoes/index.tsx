import { createFileRoute } from '@tanstack/react-router'
import { TelaAutomacoes } from '~/modules/automacoes/tela-automacoes'

export const Route = createFileRoute('/_app/automacoes/')({ component: TelaAutomacoes })
