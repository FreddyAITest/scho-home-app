import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/Spinner'

type Note = {
  id: string
  title: string
  body: string | null
  created_at: string
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function Dashboard({ session }: { session: Session }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const meta = session.user.user_metadata as {
    full_name?: string
    name?: string
    avatar_url?: string
  }

  const displayName = meta.full_name ?? meta.name ?? session.user.email ?? 'Unbekannt'
  const avatarUrl = meta.avatar_url

  const load = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    const { data, error: loadError } = await supabase
      .from('notes')
      .select('id, title, body, created_at')
      .order('created_at', { ascending: false })

    if (loadError) setError(loadError.message)
    else setNotes(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function addNote(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    const trimmed = title.trim()
    if (!trimmed) return

    setSaving(true)
    setError(null)

    const { data, error: insertError } = await supabase
      .from('notes')
      .insert({ title: trimmed, body: body.trim(), user_id: session.user.id })
      .select('id, title, body, created_at')
      .single()

    if (insertError) {
      setError(insertError.message)
    } else if (data) {
      setNotes((prev) => [data, ...prev])
      setTitle('')
      setBody('')
    }

    setSaving(false)
  }

  async function removeNote(id: string) {
    if (!supabase) return
    const { error: deleteError } = await supabase.from('notes').delete().eq('id', id)
    if (deleteError) setError(deleteError.message)
    else setNotes((prev) => prev.filter((note) => note.id !== id))
  }

  async function signOut() {
    await supabase?.auth.signOut()
  }

  return (
    <div className="min-h-full">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              s
            </div>
            <span className="font-semibold tracking-tight">scho-home</span>
          </div>

          <div className="flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-slate-200"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
                {displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight">{displayName}</p>
              <p className="text-xs text-slate-500">{session.user.email}</p>
            </div>
            <Link
              to="/nerd"
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100"
            >
              Nerd-Terminal
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Abmelden
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="grid gap-6 md:grid-cols-[1fr,1.2fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Neue Notiz</h2>
            <p className="mt-1 text-sm text-slate-500">
              Wird in Supabase gespeichert und ist nur für dich sichtbar.
            </p>

            <form onSubmit={addNote} className="mt-4 space-y-3">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Titel"
                maxLength={200}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Inhalt (optional)"
                rows={5}
                className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? 'Speichern …' : 'Notiz speichern'}
              </button>
            </form>

            {error ? (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            ) : null}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Deine Notizen</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {notes.length}
              </span>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <Spinner label="Lade Notizen …" />
              </div>
            ) : notes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Noch keine Notizen. Leg links die erste an.
              </div>
            ) : (
              <ul className="space-y-3">
                {notes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-medium">{note.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {formatDate(note.created_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeNote(note.id)}
                        className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        Löschen
                      </button>
                    </div>
                    {note.body ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{note.body}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
