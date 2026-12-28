import type { AvisoPainel } from '@repo/models'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

const AFETADOS: Record<AvisoPainel['recurso'], string[]> = {
  execucoes: ['execucoes', 'automacoes', 'agendamentos', 'pools', 'workers', 'painel'],
  filas: ['filas', 'execucoes'],
  workers: ['workers', 'pools', 'automacoes', 'painel'],
  eventos: ['eventos', 'painel'],
  logs: [],
}
const AGRUPAR_MS = 700

/** Escuta o servidor e recarrega só o que mudou, agrupando rajadas de avisos. */
export const useAvisos = () => {
  const cliente = useQueryClient()

  useEffect(() => {
    let encerrado = false
    let socket: WebSocket | undefined
    let falhas = 0
    let religar: number | undefined
    const pendentes = new Map<string, string[]>()

    const relogio = window.setInterval(() => {
      for (const chave of pendentes.values()) void cliente.invalidateQueries({ queryKey: chave })
      pendentes.clear()
    }, AGRUPAR_MS)

    const conectar = () => {
      socket = new WebSocket(`${window.location.origin.replace(/^http/, 'ws')}/ws/painel`)
      socket.addEventListener('open', () => {
        // O que mudou durante a queda não gerou aviso
        if (falhas > 0) void cliente.invalidateQueries()
        falhas = 0
      })
      socket.addEventListener('message', (evento) => {
        const aviso = JSON.parse(String(evento.data)) as AvisoPainel
        for (const recurso of AFETADOS[aviso.recurso]) pendentes.set(recurso, [recurso])
        if (aviso.recurso === 'logs' && aviso.id) pendentes.set(aviso.id, ['logs', aviso.id])
      })
      socket.addEventListener('close', () => {
        if (encerrado) return
        religar = window.setTimeout(conectar, Math.min(30_000, 1000 * 2 ** falhas))
        falhas = Math.min(falhas + 1, 5)
      })
    }
    conectar()

    return () => {
      encerrado = true
      window.clearInterval(relogio)
      window.clearTimeout(religar)
      socket?.close()
    }
  }, [cliente])
}
