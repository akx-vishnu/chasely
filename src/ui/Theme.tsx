import { useEffect, useState } from 'react'

export function Theme() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('chasely-theme')
    const prefers = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    setDark(saved ? saved === 'dark' : prefers)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return (
    <button className="btn ghost small" aria-pressed={dark} onClick={() => { setDark(!dark); localStorage.setItem('chasely-theme', !dark ? 'dark' : 'light') }}>
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
