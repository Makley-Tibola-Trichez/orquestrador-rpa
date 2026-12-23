import { createContext } from 'react'

/** Permite ao campo pedir a abertura do popover quando ganha foco (`openOnFocus` do Autocomplete). */
export const AutocompleteFocusContext = createContext<(() => void) | null>(null)
