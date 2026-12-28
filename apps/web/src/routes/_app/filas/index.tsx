import { createFileRoute } from '@tanstack/react-router'
import { TelaFilas } from '~/modules/filas/tela-filas'

export const Route = createFileRoute('/_app/filas/')({ component: TelaFilas })
