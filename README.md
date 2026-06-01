# LSPD Akademia

Kompletna platforma szkoleniowa do nauki i egzaminów LSPD z kursami BASIC i BASIC+, lekcjami, fiszkami, quizami, egzaminem próbnym, statystykami oraz panelami Administratora i Ownera.

## Stack

- Next.js 15 App Router
- TypeScript
- Tailwind CSS
- Shadcn UI style components
- Supabase + PostgreSQL
- React Query
- Zustand
- Recharts
- Framer Motion
- bcrypt + JWT
- Zod

## Uruchomienie projektu

```bash
cd C:\Users\jkalo\Downloads\strona
npm install
npm run seed:build
npm run dev
```

Aplikacja będzie dostępna pod adresem:

```text
http://localhost:3000
```

Build produkcyjny:

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

## Supabase

1. Wejdź na https://supabase.com i utwórz darmowy projekt.
2. Otwórz `SQL Editor`.
3. Wklej i uruchom cały plik `supabase/schema.sql`.
4. Wklej i uruchom cały plik `supabase/seed.sql`.
5. W `Project Settings -> API` skopiuj:
   - Project URL
   - anon public key
   - service_role key

`schema.sql` tworzy tabele, indeksy, triggery i RLS. `seed.sql` jest generowany z `content/basic.txt` oraz `content/basicplus.txt` i zawiera kursy, lekcje, fiszki, quizy oraz domyślne konto Owner.

## Zmienne środowiskowe

Skopiuj `.env.example` do `.env.local`:

```bash
copy .env.example .env.local
```

Ustaw wartości:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
JWT_SECRET=replace-with-a-long-random-secret-minimum-32-characters
OWNER_LOGIN=ziomeczz
OWNER_PASSWORD=ziomeczz
```

`JWT_SECRET` musi mieć minimum 32 znaki. Klucza `SUPABASE_SERVICE_ROLE_KEY` nie wolno udostępniać po stronie klienta.

## Logowanie

Domyślne konto Owner:

```text
login: ziomeczz
hasło: ziomeczz
```

Konto Owner jest tworzone automatycznie przy pierwszej próbie logowania, jeśli jeszcze nie istnieje. Jest też zapisane w `seed.sql` z hasłem zahashowanym bcrypt.

## Weryfikacja

Projekt został sprawdzony komendami:

```bash
npm run seed:build
npm run typecheck
npm run lint
npm run build
```
