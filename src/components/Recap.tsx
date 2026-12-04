import { useState } from 'react'
import { buildRecap, type RecapInput } from '../lib/recap'

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

export function Recap(props: Omit<RecapInput, 'since'>) {
  const [since, setSince] = useState(toLocalInput(new Date(Date.now() - 6 * 3600_000)))
  const [copied, setCopied] = useState(false)
  const text = buildRecap({ ...props, since: new Date(since) })
  const hours = (h: number) => setSince(toLocalInput(new Date(Date.now() - h * 3600_000)))

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <section className="panel">
      <h2>Episode recap</h2>
      <p className="muted">Built from your logged points, moments, bets and sales. Paste it straight into Discord.</p>
      <div className="row wrap">
        <label><small>Since</small><input type="datetime-local" value={since} onChange={(e) => setSince(e.target.value)} /></label>
        {[3, 6, 12, 24].map((h) => <button key={h} onClick={() => hours(h)}>Last {h}h</button>)}
      </div>
      <textarea className="recap-box" rows={16} readOnly value={text} />
      <button className="big-btn" onClick={() => void copy()}>{copied ? '✔ Copied' : '📋 Copy recap'}</button>
    </section>
  )
}
