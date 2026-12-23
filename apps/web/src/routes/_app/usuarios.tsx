import { createFileRoute } from '@tanstack/react-router'
import { TelaUsuarios } from '~/modules/cadastros/tela-usuarios'

export const Route = createFileRoute('/_app/usuarios')({ component: TelaUsuarios })
