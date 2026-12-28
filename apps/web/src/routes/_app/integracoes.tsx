import { createFileRoute } from '@tanstack/react-router'
import { TelaIntegracoes } from '~/modules/cadastros/tela-integracoes'

export const Route = createFileRoute('/_app/integracoes')({ component: TelaIntegracoes })
