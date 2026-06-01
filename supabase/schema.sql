create extension if not exists pgcrypto;
create extension if not exists citext;

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name in ('Owner', 'Administrator', 'Instruktor', 'Użytkownik')),
  description text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  login citext not null unique,
  display_name text not null,
  password_hash text not null,
  role_id uuid not null references public.roles(id) on delete restrict,
  created_by uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  level text not null,
  accent text not null default '#0b3d91',
  source_file text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  slug text not null,
  order_index integer not null,
  content text not null,
  highlights jsonb not null default '[]'::jsonb,
  remember jsonb not null default '[]'::jsonb,
  summary text not null,
  subsections jsonb not null default '[]'::jsonb,
  estimated_minutes integer not null default 8,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(course_id, slug),
  unique(course_id, order_index)
);

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  front text not null,
  back text not null,
  difficulty integer not null default 2 check (difficulty between 1 and 5),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  title text not null,
  description text not null,
  kind text not null default 'lesson' check (kind in ('lesson', 'course', 'exam')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  type text not null check (type in ('abcd', 'true_false', 'multiple')),
  explanation text not null,
  order_index integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  body text not null,
  is_correct boolean not null default false,
  order_index integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode integer not null check (mode in (25, 50, 100)),
  score numeric(5,2) not null check (score between 0 and 100),
  correct_count integer not null,
  total_questions integer not null,
  duration_seconds integer not null,
  answers jsonb not null default '{}'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  quiz_id uuid references public.quizzes(id) on delete cascade,
  flashcard_id uuid references public.flashcards(id) on delete cascade,
  status text not null default 'started' check (status in ('started', 'completed', 'review')),
  score numeric(5,2) check (score between 0 and 100),
  time_spent_seconds integer not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  constraint user_progress_target check (lesson_id is not null or quiz_id is not null or flashcard_id is not null)
);

create unique index if not exists user_progress_user_lesson_unique
on public.user_progress(user_id, lesson_id)
where lesson_id is not null;

create unique index if not exists user_progress_user_quiz_unique
on public.user_progress(user_id, quiz_id)
where quiz_id is not null;

create unique index if not exists user_progress_user_flashcard_unique
on public.user_progress(user_id, flashcard_id)
where flashcard_id is not null;

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_profiles_updated_at on public.profiles;
create trigger touch_profiles_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists touch_courses_updated_at on public.courses;
create trigger touch_courses_updated_at before update on public.courses
for each row execute function public.touch_updated_at();

drop trigger if exists touch_lessons_updated_at on public.lessons;
create trigger touch_lessons_updated_at before update on public.lessons
for each row execute function public.touch_updated_at();

drop trigger if exists touch_flashcards_updated_at on public.flashcards;
create trigger touch_flashcards_updated_at before update on public.flashcards
for each row execute function public.touch_updated_at();

drop trigger if exists touch_quizzes_updated_at on public.quizzes;
create trigger touch_quizzes_updated_at before update on public.quizzes
for each row execute function public.touch_updated_at();

create or replace function public.jwt_role()
returns text
language sql
stable
as $$
  select coalesce(coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb ->> 'role', '');
$$;

create or replace function public.jwt_profile_id()
returns uuid
language sql
stable
as $$
  select nullif(coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb ->> 'sub', '')::uuid;
$$;

alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.flashcards enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.user_progress enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists "roles read authenticated" on public.roles;
create policy "roles read authenticated" on public.roles for select to authenticated using (true);

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select to authenticated using (id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator', 'Instruktor'));

drop policy if exists "profiles admin write" on public.profiles;
create policy "profiles admin write" on public.profiles for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "courses read authenticated" on public.courses;
create policy "courses read authenticated" on public.courses for select to authenticated using (true);

drop policy if exists "courses admin write" on public.courses;
create policy "courses admin write" on public.courses for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "lessons read authenticated" on public.lessons;
create policy "lessons read authenticated" on public.lessons for select to authenticated using (true);

drop policy if exists "lessons admin write" on public.lessons;
create policy "lessons admin write" on public.lessons for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "flashcards read authenticated" on public.flashcards;
create policy "flashcards read authenticated" on public.flashcards for select to authenticated using (true);

drop policy if exists "flashcards admin write" on public.flashcards;
create policy "flashcards admin write" on public.flashcards for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "quiz read authenticated" on public.quizzes;
create policy "quiz read authenticated" on public.quizzes for select to authenticated using (true);

drop policy if exists "quiz admin write" on public.quizzes;
create policy "quiz admin write" on public.quizzes for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "questions read authenticated" on public.questions;
create policy "questions read authenticated" on public.questions for select to authenticated using (true);

drop policy if exists "questions admin write" on public.questions;
create policy "questions admin write" on public.questions for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "answers read authenticated" on public.answers;
create policy "answers read authenticated" on public.answers for select to authenticated using (true);

drop policy if exists "answers admin write" on public.answers;
create policy "answers admin write" on public.answers for all to authenticated using (public.jwt_role() in ('Owner', 'Administrator')) with check (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "attempts own read" on public.exam_attempts;
create policy "attempts own read" on public.exam_attempts for select to authenticated using (user_id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator', 'Instruktor'));

drop policy if exists "attempts own insert" on public.exam_attempts;
create policy "attempts own insert" on public.exam_attempts for insert to authenticated with check (user_id = public.jwt_profile_id());

drop policy if exists "progress own read" on public.user_progress;
create policy "progress own read" on public.user_progress for select to authenticated using (user_id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator', 'Instruktor'));

drop policy if exists "progress own write" on public.user_progress;
create policy "progress own write" on public.user_progress for all to authenticated using (user_id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator')) with check (user_id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "logs owner read" on public.activity_logs;
create policy "logs owner read" on public.activity_logs for select to authenticated using (public.jwt_role() in ('Owner', 'Administrator'));

drop policy if exists "logs system insert" on public.activity_logs;
create policy "logs system insert" on public.activity_logs for insert to authenticated with check (actor_id = public.jwt_profile_id() or public.jwt_role() in ('Owner', 'Administrator'));

insert into public.roles(name, description)
values
  ('Owner', 'Pełny dostęp do platformy, administratorów, logów i statystyk systemowych.'),
  ('Administrator', 'Zarządzanie użytkownikami, treściami szkoleniowymi i wynikami.'),
  ('Instruktor', 'Dostęp instruktorski do kursów, quizów i statystyk grupowych.'),
  ('Użytkownik', 'Dostęp szkoleniowy do lekcji, fiszek, quizów i egzaminów próbnych.')
on conflict (name) do update set description = excluded.description;
