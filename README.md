# scho-home Web-App

SPA mit Google-Login über Supabase Auth, geschütztem Dashboard und Notizen-CRUD
(Row Level Security: jeder sieht nur seine eigenen Notizen).

**Stack:** Vite 6 · React 18 · TypeScript · Tailwind 3 · Supabase (`@supabase/supabase-js`)

## 1. Lokal starten

```bash
npm install
copy .env.example .env      # Werte aus dem Supabase-Dashboard eintragen
npm run dev                 # http://localhost:5173
```

`.env`:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
```

Der `anon`-Key ist öffentlich (er landet im Browser) – das ist so vorgesehen, weil
alle Zugriffe über RLS abgesichert sind. **Niemals** den `service_role`-Key ins Frontend.

## 2. Supabase-Projekt

Bereits vorhanden: `stmjoypezudplmzwctzt` (Region `eu-central-1`).

Schema einspielen:

```bash
npx supabase link --project-ref <ref>
npx supabase db query --remote -f supabase/schema.sql --yes
```

Oder `supabase/schema.sql` im Dashboard unter **SQL Editor** einfügen und ausführen.

## 3. Google-Login

1. Google Cloud Console → Projekt `scho-home` → **Google Auth Platform**
2. Branding ausfüllen, Audience: `Extern`, Testnutzer = deine Gmail
3. **Clients → Webanwendung**
   - Autorisierte JavaScript-Ursprünge:
     `https://app.scho-home.de`, `http://localhost:5173`
   - Autorisierte Weiterleitungs-URI:
     `https://<project-ref>.supabase.co/auth/v1/callback`
4. Client-ID + Secret → **Supabase → Authentication → Providers → Google** (aktivieren)
5. **Supabase → Authentication → URL Configuration**
   - Site URL: `https://app.scho-home.de`
   - Redirect URLs: `https://app.scho-home.de/**`, `http://localhost:5173/**`
6. Google-App **veröffentlichen** (sonst laufen Refresh-Tokens nach 7 Tagen ab)

## 4. Deploy auf den VPS

Static Build, ausgeliefert von Caddy (Spur B, root):

```bash
npm run build
```

```powershell
.\deploy\deploy.ps1
```

Der Aufruf kopiert `dist/` nach `/srv/www/app` auf dem VPS und lädt Caddy neu.
Caddy-Snippet: `deploy/Caddyfile.snippet`.

## 5. Sicherheit

- Frontend enthält nur URL + `anon`-Key – beides öffentlich.
- Alle Tabellen haben RLS; Policies prüfen `auth.uid() = user_id`.
- `service_role`-Key existiert nur im Supabase-Dashboard, nie im Repo.
- Kein Secret im Repo: `.env`, `.secrets/` sind in `.gitignore`.

## 6. Nächste Ausbaustufen

- `profiles`-Tabelle für Anzeigenamen
- Rollen/Admin-Bereich über `app_metadata`
- Datei-Uploads via Supabase Storage
- Edge Function für serverseitige Aufgaben
