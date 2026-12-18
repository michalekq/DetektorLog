/*
# Create subscriptions table for DetektorLog accounts

1. Purpose
- Stores ONLY account/subscription data: e-mail, active plan status,
  subscription period start and a photo counter.
- Finds, photos, GPS coordinates and media stay exclusively on the device
  (IndexedDB / localStorage) and are NEVER uploaded.

2. New Tables
- `public.subscriptions`
  - `user_id` (uuid, primary key, defaults to the authenticated user, FK to auth.users)
  - `email` (text, not null) — account e-mail
  - `plan` (text, not null, default 'free') — active plan: free/start/pro/proplus
  - `period_started` (timestamptz, nullable) — when the current paid period started
  - `photo_counter` (integer, not null, default 0) — photos used in the current period
  - `trial_started` (timestamptz, nullable) — when the 3-day trial started
  - `updated_at` (timestamptz, default now())

3. Security
- RLS enabled on `subscriptions`.
- Owner-scoped CRUD for `authenticated` only (auth.uid() = user_id).
- No anon policies: guests never touch the table.
- Grants: SELECT, INSERT, UPDATE, DELETE to `authenticated` only.
*/

CREATE TABLE IF NOT EXISTS public.subscriptions (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  plan text NOT NULL DEFAULT 'free',
  period_started timestamptz,
  photo_counter integer NOT NULL DEFAULT 0,
  trial_started timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated;

DROP POLICY IF EXISTS "Users can read own subscription" ON public.subscriptions;
CREATE POLICY "Users can read own subscription"
ON public.subscriptions FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own subscription" ON public.subscriptions;
CREATE POLICY "Users can insert own subscription"
ON public.subscriptions FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own subscription" ON public.subscriptions;
CREATE POLICY "Users can update own subscription"
ON public.subscriptions FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own subscription" ON public.subscriptions;
CREATE POLICY "Users can delete own subscription"
ON public.subscriptions FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
