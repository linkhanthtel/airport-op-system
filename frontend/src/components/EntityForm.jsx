import { useState } from 'react'
import { labelize, toDateTimeInput } from '../lib/format'

/**
 * Config-driven form.
 * field: { name, label?, type: text|textarea|select|datetime|checkbox|email|password,
 *          options?: [{value, label?}], required?, numeric?, placeholder?, half? }
 */
function initialValues(fields, initial) {
  const v = {}
  for (const f of fields) {
    const raw = initial?.[f.name]
    if (f.type === 'checkbox') v[f.name] = raw ?? f.default ?? false
    else if (f.type === 'datetime') v[f.name] = toDateTimeInput(raw ?? f.default)
    else v[f.name] = raw ?? f.default ?? ''
  }
  return v
}

function toPayload(fields, values) {
  const out = {}
  for (const f of fields) {
    let v = values[f.name]
    if (f.type === 'checkbox') out[f.name] = !!v
    else if (v === '' || v === undefined) out[f.name] = null
    else out[f.name] = f.numeric ? Number(v) : v
  }
  return out
}

export default function EntityForm({ fields, initial, onSubmit, onCancel, onDelete, renderExtra, submitLabel = 'Save', error, busy }) {
  const [values, setValues] = useState(() => initialValues(fields, initial))
  const set = (name, value) => setValues((s) => ({ ...s, [name]: value }))
  const patch = (changes) => setValues((s) => ({ ...s, ...changes }))

  return (
    <form
      className="grid grid-cols-2 gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(toPayload(fields, values))
      }}
    >
      {fields.map((f) => {
        const id = `f-${f.name}`
        const common = {
          id,
          value: values[f.name],
          required: f.required,
          onChange: (e) => set(f.name, e.target.value),
          className: 'input',
          placeholder: f.placeholder,
        }
        let control
        if (f.type === 'select') {
          control = (
            <select {...common}>
              {!f.required && <option value="">— None —</option>}
              {f.required && values[f.name] === '' && <option value="">Select…</option>}
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label ?? labelize(String(o.value))}</option>
              ))}
            </select>
          )
        } else if (f.type === 'textarea') {
          control = <textarea rows={3} {...common} />
        } else if (f.type === 'checkbox') {
          control = (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
              {f.label ?? labelize(f.name)}
            </label>
          )
        } else {
          control = <input type={f.type === 'datetime' ? 'datetime-local' : f.type || 'text'} {...common} />
        }
        return (
          <div key={f.name} className={f.half ? 'col-span-2 sm:col-span-1' : 'col-span-2'}>
            {f.type !== 'checkbox' && (
              <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">
                {f.label ?? labelize(f.name)}
                {f.required && <span className="text-rose-500"> *</span>}
              </label>
            )}
            {control}
          </div>
        )
      })}
      {renderExtra && <div className="col-span-2">{renderExtra({ values, patch })}</div>}
      {error && (
        <p className="col-span-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error.message}</p>
      )}
      <div className="col-span-2 flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        {onDelete && <button type="button" className="btn-danger sm:mr-auto" onClick={onDelete}>Delete</button>}
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  )
}
