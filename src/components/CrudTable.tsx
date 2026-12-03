import { useState } from 'react'
import { supabase } from '../lib/supabase'

export type FieldType = 'text' | 'textarea' | 'number' | 'bool' | 'select' | 'tags' | 'json'
export interface Field {
  key: string
  label: string
  type: FieldType
  options?: { value: string; label: string }[]
  nullable?: boolean
  readOnly?: boolean
}

type Row = Record<string, unknown>

const toDraft = (f: Field, v: unknown): string | boolean => {
  if (f.type === 'bool') return Boolean(v)
  if (f.type === 'tags') return Array.isArray(v) ? v.join(', ') : ''
  if (f.type === 'json') return JSON.stringify(v ?? {})
  return v === null || v === undefined ? '' : String(v)
}

function fromDraft(f: Field, v: string | boolean): unknown {
  switch (f.type) {
    case 'bool': return Boolean(v)
    case 'number': return v === '' ? (f.nullable ? null : 0) : Number(v)
    case 'tags': return String(v).split(',').map((s) => s.trim()).filter(Boolean)
    case 'json': return JSON.parse(String(v) || '{}')
    case 'select': return v === '' && f.nullable ? null : v
    default: return v === '' && f.nullable ? null : v
  }
}

function Input({ f, value, onChange }: { f: Field; value: string | boolean; onChange: (v: string | boolean) => void }) {
  if (f.type === 'bool') return <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} disabled={f.readOnly} />
  if (f.type === 'select')
    return (
      <select value={String(value)} onChange={(e) => onChange(e.target.value)} disabled={f.readOnly}>
        {f.nullable && <option value="">—</option>}
        {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  if (f.type === 'textarea') return <textarea rows={2} value={String(value)} onChange={(e) => onChange(e.target.value)} readOnly={f.readOnly} />
  return <input type={f.type === 'number' ? 'number' : 'text'} value={String(value)} onChange={(e) => onChange(e.target.value)} readOnly={f.readOnly} />
}

function build(fields: Field[], draft: Record<string, string | boolean>): Row {
  const out: Row = {}
  for (const f of fields) {
    if (f.readOnly) continue
    out[f.key] = fromDraft(f, draft[f.key])
  }
  return out
}

function RowEditor({ table, pk, fields, row, reload, canDelete }: { table: string; pk: string; fields: Field[]; row: Row; reload: () => void; canDelete: boolean }) {
  const [draft, setDraft] = useState<Record<string, string | boolean>>(() => Object.fromEntries(fields.map((f) => [f.key, toDraft(f, row[f.key])])))
  const [err, setErr] = useState('')
  const [dirty, setDirty] = useState(false)

  const save = async () => {
    try {
      const { error } = await supabase.from(table).update(build(fields, draft)).eq(pk, row[pk] as string)
      if (error) throw error
      setErr('')
      setDirty(false)
      reload()
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  const del = async () => {
    if (!confirm('Delete this row?')) return
    const { error } = await supabase.from(table).delete().eq(pk, row[pk] as string)
    if (error) setErr(error.message)
    else reload()
  }

  return (
    <div className="crud-row">
      {fields.map((f) => (
        <label key={f.key} className={`f-${f.type}`}>
          <small>{f.label}</small>
          <Input f={f} value={draft[f.key]} onChange={(v) => { setDraft({ ...draft, [f.key]: v }); setDirty(true) }} />
        </label>
      ))}
      <div className="crud-actions">
        <button disabled={!dirty} onClick={save}>Save</button>
        {canDelete && <button className="danger" onClick={del}>Delete</button>}
      </div>
      {err && <div className="err">{err}</div>}
    </div>
  )
}

export function CrudTable<T extends object>({ table, rows, fields, defaults, reload, pk = 'id', canAdd = true, canDelete = true, title }: {
  table: string
  rows: T[]
  fields: Field[]
  defaults?: Row
  reload: () => void
  pk?: string
  canAdd?: boolean
  canDelete?: boolean
  title?: string
}) {
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, toDraft(f, defaults?.[f.key] ?? (f.type === 'select' && !f.nullable ? f.options?.[0]?.value : undefined))]))
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<Record<string, string | boolean>>(blank)
  const [err, setErr] = useState('')

  const add = async () => {
    try {
      const payload = build(fields.filter((f) => !f.readOnly), draft)
      const { error } = await supabase.from(table).insert(payload)
      if (error) throw error
      setDraft(blank())
      setAdding(false)
      setErr('')
      reload()
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <div className="crud">
      <div className="row between">
        {title && <h3>{title} <span className="muted">({rows.length})</span></h3>}
        {canAdd && <button onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : '+ Add'}</button>}
      </div>
      {adding && (
        <div className="crud-row new">
          {fields.filter((f) => !f.readOnly).map((f) => (
            <label key={f.key} className={`f-${f.type}`}>
              <small>{f.label}</small>
              <Input f={f} value={draft[f.key]} onChange={(v) => setDraft({ ...draft, [f.key]: v })} />
            </label>
          ))}
          <div className="crud-actions"><button onClick={add}>Create</button></div>
          {err && <div className="err">{err}</div>}
        </div>
      )}
      {rows.map((r) => (
        <RowEditor key={String((r as Row)[pk]) + JSON.stringify(r)} table={table} pk={pk} fields={fields} row={r as Row} reload={reload} canDelete={canDelete} />
      ))}
    </div>
  )
}
