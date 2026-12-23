import { createFileRoute } from '@tanstack/react-router'
import { TelaAlertas } from '~/modules/cadastros/tela-alertas'

export const Route = createFileRoute('/_app/alertas')({ component: TelaAlertas })
