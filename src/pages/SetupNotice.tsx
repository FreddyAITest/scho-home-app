export function SetupNotice() {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-16">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <h1 className="text-xl font-semibold text-amber-900">Supabase ist noch nicht verbunden</h1>
        <p className="mt-2 text-sm text-amber-800">
          Es fehlen die Umgebungsvariablen. Lege im Projektordner eine Datei <code>.env</code> an:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-white p-4 text-xs text-slate-700">
          {`VITE_SUPABASE_URL=https://<project-ref>.supabase.co\nVITE_SUPABASE_ANON_KEY=<anon-public-key>`}
        </pre>
        <p className="mt-4 text-sm text-amber-800">
          Danach den Dev-Server neu starten (<code>npm run dev</code>) oder neu bauen (<code>npm run build</code>).
        </p>
      </div>
    </div>
  )
}
