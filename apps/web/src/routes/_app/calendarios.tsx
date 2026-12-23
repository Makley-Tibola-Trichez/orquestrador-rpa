import { createFileRoute } from '@tanstack/react-router'
import { TelaCalendarios } from '~/modules/cadastros/tela-calendarios'

export const Route = createFileRoute('/_app/calendarios')({ component: TelaCalendarios })
