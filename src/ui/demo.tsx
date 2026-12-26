import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { initialState, reducer, type Action, type State } from '../domain/store.js'

export { money, shortDate } from '../domain/time.js'

const KEY = 'chasely-v1'
interface Ctx {
  state: State
  dispatch: Dispatch<Action>
}
const DemoContext = createContext<Ctx | null>(null)

function load(): State {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as State
      if (Array.isArray(s.invoices) && s.settings && typeof s.today === 'string') return s
    }
  } catch {
    /* fall through to a fresh demo */
  }
  return initialState()
}

export function DemoProvider({ children, initial }: { children: ReactNode; initial?: State }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => initial ?? load())
  useEffect(() => {
    if (initial) return
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage can be full or blocked; the demo still works */
    }
  }, [state, initial])
  const value = useMemo(() => ({ state, dispatch }), [state])
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo(): Ctx {
  const c = useContext(DemoContext)
  if (!c) throw new Error('useDemo must be used inside DemoProvider')
  return c
}
