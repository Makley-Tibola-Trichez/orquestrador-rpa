export interface StepperProps {
  /** Títulos das etapas, na ordem. */
  steps: string[]
  /** Índice da etapa atual (começa em 0). As anteriores aparecem como concluídas. */
  current: number
}
