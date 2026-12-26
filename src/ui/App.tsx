import { useEffect, useState, type ReactNode } from 'react'
import { Theme } from './Theme.js'
import { Chase } from './Chase.js'
import { Clients } from './Clients.js'
import { DemoProvider, money, useDemo } from './demo.js'
import { Footer } from './Footer.js'
import { Forecast } from './Forecast.js'
import { Landing } from './Landing.js'
import { Logo } from './Logo.js'
import { Overview } from './Overview.js'
import { Settings } from './Settings.js'

export const TABS = ['overview', 'chase', 'clients', 'forecast', 'settings'] as const
export type Tab = (typeof TABS)[number]
const LABEL: Record<Tab, string> = { overview: 'Overview', chase: 'Chase queue', clients: 'Clients', forecast: 'Forecast', settings: 'Settings' }

export function parseHash(hash: string): { page: 'landing' } | { page: 'app'; tab: Tab } {
  const m = /^#\/app(?:\/(\w+))?/.exec(hash)
  if (!m) return { page: 'landing' }
  return { page: 'app', tab: TABS.find((t) => t === m[1]) ?? 'overview' }
}

function useHash(): [string, (h: string) => void] {
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash))
  useEffect(() => {
    const on = (): void => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [hash, (h) => { location.hash = h; setHash(h) }]
}

function Shell({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  const { state } = useDemo()
  const body: Record<Tab, ReactNode> = {
    overview: <Overview go={go} />,
    chase: <Chase />,
    clients: <Clients />,
    forecast: <Forecast />,
    settings: <Settings />,
  }
  return (
    <div className="shell">
      <aside className="side noprint">
        <a href="#/" className="brand"><Logo /></a>
        <p className="clinic">{state.settings.company}</p>
        <nav aria-label="App">
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'on' : ''} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>{LABEL[t]}</button>
          ))}
        </nav>
        <div className="recovered" aria-live="polite"><span>Recovered by chasing</span><b>{money(state.recovered)}</b></div>
        <Theme />
      </aside>
      <main className="main">
        <h1 className="sr-only">{LABEL[tab]}</h1>
        {body[tab]}
      </main>
    </div>
  )
}

export function App() {
  const [hash, setHash] = useHash()
  const route = parseHash(hash)
  return (
    <DemoProvider>
      <div className="page">
        {route.page === 'landing' ? <Landing open={() => setHash('#/app/overview')} /> : <Shell tab={route.tab} go={(t) => setHash(`#/app/${t}`)} />}
        <Footer />
      </div>
    </DemoProvider>
  )
}
