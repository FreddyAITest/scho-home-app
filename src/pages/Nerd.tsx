import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type FeedItem = {
  id: string
  source: string
  title: string
  url: string | null
  summary: string | null
  published_at: string | null
  created_at: string
}

type ServiceStatus = {
  name: string
  ok: boolean
  latency_ms: number | null
  detail: string | null
  checked_at: string
}

type Iss = {
  latitude: number
  longitude: number
  altitude: number
  velocity: number
  visibility: string
}

type Weather = {
  temperature_2m: number
  wind_speed_10m: number
  weather_code: number
}

type Repo = {
  full_name: string
  stargazers_count: number
  forks_count: number
  open_issues_count: number
  pushed_at: string
  default_branch: string
}

const WEATHER_CODES: Record<number, string> = {
  0: 'klar',
  1: 'überwiegend klar',
  2: 'teils bewölkt',
  3: 'bedeckt',
  45: 'nebel',
  48: 'reifnebel',
  51: 'leichter niesel',
  53: 'niesel',
  55: 'starker niesel',
  61: 'leichter regen',
  63: 'regen',
  65: 'starker regen',
  71: 'leichter schnee',
  73: 'schnee',
  75: 'starker schnee',
  80: 'schauer',
  81: 'schauer',
  82: 'heftige schauer',
  95: 'gewitter',
  96: 'gewitter mit hagel',
  99: 'schweres gewitter',
}

function Panel({
  title,
  meta,
  children,
}: {
  title: string
  meta?: string
  children: React.ReactNode
}) {
  return (
    <section className="border border-emerald-900/60 bg-slate-950/80">
      <header className="flex items-center justify-between border-b border-emerald-900/60 px-3 py-1.5">
        <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
          {title}
        </span>
        {meta ? <span className="text-[10px] text-emerald-700">{meta}</span> : null}
      </header>
      <div className="px-3 py-3 text-sm">{children}</div>
    </section>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-emerald-700">{label}</span>
      <span className="truncate text-right text-emerald-200">{value}</span>
    </div>
  )
}

function IssWidget() {
  const [iss, setIss] = useState<Iss | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544')
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as Iss
        if (alive) {
          setIss(data)
          setError(null)
        }
      } catch {
        if (alive) setError('keine Verbindung')
      }
    }
    void load()
    const timer = setInterval(load, 10000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  return (
    <Panel title="ISS" meta="10s">
      {error ? <p className="text-red-400">{error}</p> : null}
      {iss ? (
        <>
          <Row label="lat" value={iss.latitude.toFixed(4)} />
          <Row label="lon" value={iss.longitude.toFixed(4)} />
          <Row label="alt" value={`${iss.altitude.toFixed(0)} km`} />
          <Row label="speed" value={`${iss.velocity.toFixed(0)} km/h`} />
          <Row label="sichtbar" value={iss.visibility} />
        </>
      ) : (
        <p className="text-emerald-700">lade …</p>
      )}
    </Panel>
  )
}

function WeatherWidget() {
  const [data, setData] = useState<Weather | null>(null)

  useEffect(() => {
    let alive = true
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.405&current=temperature_2m,wind_speed_10m,weather_code',
    )
      .then((res) => res.json())
      .then((json: { current: Weather }) => {
        if (alive) setData(json.current)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  return (
    <Panel title="Wetter Berlin">
      {data ? (
        <>
          <Row label="temp" value={`${data.temperature_2m.toFixed(1)} °C`} />
          <Row label="wind" value={`${data.wind_speed_10m.toFixed(0)} km/h`} />
          <Row label="lage" value={WEATHER_CODES[data.weather_code] ?? 'unbekannt'} />
        </>
      ) : (
        <p className="text-emerald-700">lade …</p>
      )}
    </Panel>
  )
}

function GithubWidget() {
  const [repo, setRepo] = useState<Repo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('https://api.github.com/repos/FreddyAITest/scho-home-app')
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.json()
      })
      .then((json: Repo) => setRepo(json))
      .catch(() => setError('Repo nicht erreichbar'))
  }, [])

  return (
    <Panel title="GitHub">
      {error ? <p className="text-red-400">{error}</p> : null}
      {repo ? (
        <>
          <Row label="repo" value={repo.full_name} />
          <Row label="stars" value={repo.stargazers_count} />
          <Row label="forks" value={repo.forks_count} />
          <Row label="issues" value={repo.open_issues_count} />
          <Row label="push" value={new Date(repo.pushed_at).toLocaleString('de-DE')} />
        </>
      ) : !error ? (
        <p className="text-emerald-700">lade …</p>
      ) : null}
    </Panel>
  )
}

function StatusWidget() {
  const [rows, setRows] = useState<ServiceStatus[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    if (!supabase) return
    const { data } = await supabase
      .from('service_status')
      .select('name, ok, latency_ms, detail, checked_at')
      .order('name')
    setRows((data ?? []) as ServiceStatus[])
    setLoaded(true)
  }, [])

  useEffect(() => {
    void load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [load])

  return (
    <Panel title="Dienste" meta="60s">
      {!loaded ? <p className="text-emerald-700">lade …</p> : null}
      {loaded && rows.length === 0 ? (
        <p className="text-emerald-700">Collector hat noch nichts geschrieben.</p>
      ) : null}
      {rows.map((row) => (
        <Row
          key={row.name}
          label={row.name}
          value={
            <span className={row.ok ? 'text-emerald-300' : 'text-red-400'}>
              {row.ok ? 'UP' : 'DOWN'} {row.latency_ms != null ? `${row.latency_ms}ms` : ''}
            </span>
          }
        />
      ))}
    </Panel>
  )
}

function FeedWidget() {
  const [items, setItems] = useState<FeedItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let alive = true

    client
      .from('feed_items')
      .select('id, source, title, url, summary, published_at, created_at')
      .order('created_at', { ascending: false })
      .limit(15)
      .then(({ data }) => {
        if (!alive) return
        setItems((data ?? []) as FeedItem[])
        setLoaded(true)
      })

    const channel = client
      .channel('feed-items')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'feed_items' },
        (payload) => {
          setItems((prev) => [payload.new as FeedItem, ...prev].slice(0, 15))
        },
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      alive = false
      if (channelRef.current) void client.removeChannel(channelRef.current)
    }
  }, [])

  return (
    <Panel title="Feed" meta="live">
      {!loaded ? <p className="text-emerald-700">lade …</p> : null}
      {loaded && items.length === 0 ? (
        <p className="text-emerald-700">Noch keine Einträge – der Collector läuft alle 15 Minuten.</p>
      ) : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="border-l border-emerald-800 pl-2">
            <a
              href={item.url ?? '#'}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-emerald-200 hover:text-emerald-100 hover:underline"
            >
              {item.title}
            </a>
            <span className="text-[10px] uppercase tracking-wider text-emerald-700">
              {item.source} · {new Date(item.created_at).toLocaleString('de-DE')}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function PresenceWidget({ userId }: { userId: string }) {
  const [online, setOnline] = useState(1)

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    const channel = client.channel('online', {
      config: { presence: { key: userId } },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        setOnline(Object.keys(channel.presenceState()).length)
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void channel.track({ at: Date.now() })
      })

    return () => {
      void client.removeChannel(channel)
    }
  }, [userId])

  return (
    <Panel title="Online">
      <Row label="clients" value={online} />
      <Row label="realtime" value="websocket" />
    </Panel>
  )
}

export function Nerd({ session }: { session: Session }) {
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="min-h-full bg-slate-950 font-mono text-emerald-200">
      <header className="border-b border-emerald-900/60 px-4 py-2">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-emerald-400">scho-home</span>
            <span className="text-emerald-700">:: nerd-terminal</span>
            <span className="hidden text-emerald-600 sm:inline">
              {clock.toLocaleString('de-DE')}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/app" className="text-emerald-500 hover:text-emerald-300">
              [notes]
            </Link>
            <span className="text-emerald-800">{session.user.email}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-4">
        <p className="mb-4 text-xs text-emerald-700">
          <span className="text-emerald-400">$</span> tail -f /var/log/scho-home.log
          <span className="ml-1 inline-block h-3 w-2 animate-pulse bg-emerald-400 align-middle" />
        </p>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <IssWidget />
          <WeatherWidget />
          <GithubWidget />
          <StatusWidget />
          <PresenceWidget userId={session.user.id} />
          <Panel title="Host">
            <Row label="vps" value="87.106.176.66" />
            <Row label="runtime" value="docker + caddy" />
            <Row label="db" value="supabase eu-central-1" />
          </Panel>
        </div>

        <div className="mt-3">
          <FeedWidget />
        </div>
      </main>
    </div>
  )
}
