// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App, TABS, parseHash } from '../src/ui/App.js'

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
})
afterEach(() => cleanup())

// jsdom has no fetch to /api, so the client falls back to the in-browser code path.
const open = (hash: string): void => {
  location.hash = hash
}

describe('parseHash', () => {
  it('routes to the landing page by default', () => {
    expect(parseHash('')).toEqual({ page: 'landing' })
    expect(parseHash('#/nope')).toEqual({ page: 'landing' })
  })
  it('routes to each app tab and defaults to overview', () => {
    for (const t of TABS) expect(parseHash(`#/app/${t}`)).toEqual({ page: 'app', tab: t })
    expect(parseHash('#/app')).toEqual({ page: 'app', tab: 'overview' })
    expect(parseHash('#/app/unknown')).toEqual({ page: 'app', tab: 'overview' })
  })
})

describe('landing page', () => {
  it('sells the product and carries the credit footer', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/paid sooner/i)
    const credit = screen.getByRole('link', { name: 'Akshaj V Nair' })
    expect(credit.getAttribute('href')).toBe('https://akshajvnair.vercel.app')
    expect(credit.getAttribute('target')).toBe('_blank')
    const gh = screen.getByRole('link', { name: /akx-vishnu/ })
    expect(gh.getAttribute('href')).toBe('https://github.com/akx-vishnu')
    expect(gh.getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('link', { name: 'Hire me' }).getAttribute('target')).toBe('_blank')
  })
  it('shows pricing and updates the ROI calculator', () => {
    render(<App />)
    expect(screen.getByText('Simple pricing')).toBeTruthy()
    const before = document.body.textContent
    fireEvent.change(screen.getByLabelText(/Average invoice/), { target: { value: '9000' } })
    expect(document.body.textContent).not.toBe(before)
  })
  it('opens the demo from the call to action', () => {
    render(<App />)
    fireEvent.click(screen.getAllByRole('button', { name: /open the (live )?demo/i })[0]!)
    expect(location.hash).toBe('#/app/overview')
  })
})

describe('app shell', () => {
  it('shows the overview with receivables numbers', () => {
    open('#/app/overview')
    render(<App />)
    expect(screen.getByText('$437,200')).toBeTruthy()
    expect(screen.getByText('$197,050')).toBeTruthy()
    expect(screen.getByText(/Who owes you, by age/)).toBeTruthy()
  })
  it('navigates between tabs', async () => {
    open('#/app/overview')
    render(<App />)
    const nav = screen.getByRole('navigation')
    fireEvent.click(within(nav).getByRole('button', { name: 'Forecast' }))
    expect(location.hash).toBe('#/app/forecast')
    expect(await screen.findByText(/Cash-flow forecast/)).toBeTruthy()
  })
  it('runs the autopilot from the overview and logs activity', async () => {
    open('#/app/overview')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Run chase autopilot/ }))
    expect(await screen.findByText(/Client replies are simulated/)).toBeTruthy()
  })
  it('skips ahead in time', () => {
    open('#/app/overview')
    render(<App />)
    const before = screen.getByText(/books as of/).textContent
    fireEvent.click(screen.getByRole('button', { name: /Skip ahead 7 days/ }))
    expect(screen.getByText(/books as of/).textContent).not.toBe(before)
  })
})

describe('chase queue flow', () => {
  it('drafts a message, edits the tone and sends a reminder', async () => {
    open('#/app/chase')
    render(<App />)
    const body = (await screen.findByLabelText('Message body')) as HTMLTextAreaElement
    await waitFor(() => expect(body.value.length).toBeGreaterThan(20))
    const friendly = body.value
    fireEvent.click(screen.getByRole('radio', { name: 'Final notice' }))
    await waitFor(() => expect((screen.getByLabelText('Message body') as HTMLTextAreaElement).value).not.toBe(friendly))
    const dueBefore = screen.getByRole('button', { name: /Send all \d+ due reminders/ }).textContent
    fireEvent.click(screen.getByRole('button', { name: /Send reminder/ }))
    expect(await screen.findByText(/Reminder sent \(simulated\)/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Send all \d+ due reminders/ }).textContent).not.toBe(dueBefore)
  })
  it('marks an invoice paid', async () => {
    open('#/app/chase')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Mark paid' }))
    expect(await screen.findByText('Marked as paid.')).toBeTruthy()
  })
  it('filters the queue with the chips', async () => {
    open('#/app/chase')
    render(<App />)
    const tabs = await screen.findAllByRole('tab')
    expect(tabs.length).toBe(4)
    fireEvent.click(tabs.find((t) => /Needs a call/.test(t.textContent ?? ''))!)
    expect(tabs.find((t) => /Needs a call/.test(t.textContent ?? ''))!.getAttribute('aria-selected')).toBe('true')
  })
})

describe('other screens', () => {
  it('lists clients with reliability scores', async () => {
    open('#/app/clients')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Clients' })).toBeTruthy()
    expect(document.body.textContent).toMatch(/Nimbus Cloud Labs/)
  })
  it('re-forecasts when the slider moves', async () => {
    open('#/app/forecast')
    render(<App />)
    const slider = (await screen.findByRole('slider')) as HTMLInputElement
    const before = document.body.textContent
    fireEvent.change(slider, { target: { value: '0.7' } })
    await waitFor(() => expect(document.body.textContent).not.toBe(before))
  })
  it('shows editable settings', async () => {
    open('#/app/settings')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Settings' })).toBeTruthy()
    expect(document.body.textContent).toMatch(/Northlight Studio/)
  })
  it('keeps demo state in localStorage', async () => {
    open('#/app/chase')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /Send all \d+ due reminders/ }))
    await waitFor(() => expect(localStorage.getItem('chasely-v1')).toMatch(/reminders/))
  })
})
