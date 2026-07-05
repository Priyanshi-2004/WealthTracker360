-- ============================================================
-- WealthTracker 360 — Full Database Schema
-- Run this entire script in Supabase SQL Editor
-- ============================================================

-- ── Enums ────────────────────────────────────────────────────
CREATE TYPE public.app_role       AS ENUM ('admin','family_owner','family_member','individual');
CREATE TYPE public.account_type   AS ENUM ('individual','family');
CREATE TYPE public.investment_type AS ENUM ('mutual_fund','stock','fixed_deposit','ppf','nps','bond','gold','crypto','epf');
CREATE TYPE public.insurance_type  AS ENUM ('life','health','vehicle','property','term');
CREATE TYPE public.loan_type       AS ENUM ('home','personal','vehicle','education','business');
CREATE TYPE public.goal_type       AS ENUM ('emergency_fund','house','car','education','retirement','vacation','other');

-- ── updated_at helper ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- ── PROFILES ─────────────────────────────────────────────────
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT,
  email       TEXT,
  phone       TEXT,
  avatar_url  TEXT,
  account_type public.account_type,
  onboarded   BOOLEAN NOT NULL DEFAULT false,
  goals       TEXT[]  NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles: own read"   ON public.profiles FOR SELECT    TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles: own insert" ON public.profiles FOR INSERT    TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles: own update" ON public.profiles FOR UPDATE    TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── USER ROLES ────────────────────────────────────────────────
CREATE TABLE public.user_roles (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role       public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_roles: own read" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- Auto-create profile + role on sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.email
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'individual');
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── FAMILIES ──────────────────────────────────────────────────
CREATE TABLE public.families (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_families_updated BEFORE UPDATE ON public.families FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "families: read"        ON public.families FOR SELECT TO authenticated
  USING (owner_id = auth.uid());
CREATE POLICY "families: owner write" ON public.families FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── FAMILY MEMBERS ────────────────────────────────────────────
CREATE TABLE public.family_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name       TEXT NOT NULL,
  relationship    TEXT,
  email           TEXT,
  phone           TEXT,
  date_of_birth   DATE,
  occupation      TEXT,
  pan_number      TEXT,
  aadhaar_number  TEXT,
  nominee_details TEXT,
  avatar_url      TEXT,
  is_owner        BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (family_id, user_id)
);
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_family_members_updated BEFORE UPDATE ON public.family_members FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "family_members: read" ON public.family_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "family_members: owner manage" ON public.family_members FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.families f WHERE f.id = family_id AND f.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.families f WHERE f.id = family_id AND f.owner_id = auth.uid()));

-- Helper defined AFTER both families + family_members exist
CREATE OR REPLACE FUNCTION public.is_family_member(_family_id UUID, _user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.families      WHERE id = _family_id AND owner_id = _user_id
    UNION ALL
    SELECT 1 FROM public.family_members WHERE family_id = _family_id AND user_id = _user_id
  );
$$;

-- Now re-apply families read policy using the helper
DROP POLICY "families: read" ON public.families;
CREATE POLICY "families: read" ON public.families FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_family_member(id, auth.uid()));

-- Update family_members read policy to use helper too
DROP POLICY "family_members: read" ON public.family_members;
CREATE POLICY "family_members: read" ON public.family_members FOR SELECT TO authenticated
  USING (public.is_family_member(family_id, auth.uid()));

-- ── FAMILY INVITES ────────────────────────────────────────────
CREATE TABLE public.family_invites (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id  UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  invited_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.family_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invites: owner manage" ON public.family_invites FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.families f WHERE f.id = family_id AND f.owner_id = auth.uid()))
  WITH CHECK (invited_by = auth.uid());

-- ── PROFESSIONAL CONTACTS ─────────────────────────────────────
CREATE TABLE public.professional_contacts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  name                TEXT NOT NULL,
  profession          TEXT NOT NULL,
  company_name        TEXT,
  phone               TEXT,
  email               TEXT,
  address             TEXT,
  registration_number TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.professional_contacts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_prof_contacts_updated BEFORE UPDATE ON public.professional_contacts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "prof_contacts: own" ON public.professional_contacts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ── BANK ACCOUNTS ─────────────────────────────────────────────
CREATE TABLE public.bank_accounts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  bank_name           TEXT NOT NULL,
  account_type        TEXT,
  account_number      TEXT,
  ifsc_code           TEXT,
  balance             NUMERIC(18,2) NOT NULL DEFAULT 0,
  notes               TEXT,
  advisor_id          UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL,
  advisor_notes       TEXT,
  advisor_commission  NUMERIC(18,2),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_bank_accounts_updated BEFORE UPDATE ON public.bank_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "bank_accounts: read" ON public.bank_accounts FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "bank_accounts: write" ON public.bank_accounts FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── INVESTMENTS ───────────────────────────────────────────────
CREATE TABLE public.investments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  type                public.investment_type NOT NULL,
  name                TEXT NOT NULL,
  provider            TEXT,
  folio_number        TEXT,
  quantity            NUMERIC(18,4),
  average_price       NUMERIC(18,4),
  current_price       NUMERIC(18,4),
  invested_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
  current_value       NUMERIC(18,2) NOT NULL DEFAULT 0,
  sip_amount          NUMERIC(18,2),
  interest_rate       NUMERIC(6,3),
  maturity_date       DATE,
  investment_date     DATE,
  nominee             TEXT,
  notes               TEXT,
  advisor_id          UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL,
  advisor_notes       TEXT,
  advisor_commission  NUMERIC(18,2),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_investments_updated BEFORE UPDATE ON public.investments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "investments: read" ON public.investments FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "investments: write" ON public.investments FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── INSURANCE POLICIES ────────────────────────────────────────
CREATE TABLE public.insurance_policies (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  type                public.insurance_type NOT NULL,
  policy_name         TEXT NOT NULL,
  provider            TEXT,
  policy_number       TEXT,
  sum_assured         NUMERIC(18,2) NOT NULL DEFAULT 0,
  premium             NUMERIC(18,2) NOT NULL DEFAULT 0,
  premium_frequency   TEXT DEFAULT 'yearly',
  start_date          DATE,
  renewal_date        DATE,
  maturity_date       DATE,
  nominee             TEXT,
  notes               TEXT,
  advisor_id          UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL,
  advisor_notes       TEXT,
  advisor_commission  NUMERIC(18,2),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.insurance_policies ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_insurance_updated BEFORE UPDATE ON public.insurance_policies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "insurance: read" ON public.insurance_policies FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "insurance: write" ON public.insurance_policies FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── PROPERTIES ────────────────────────────────────────────────
CREATE TABLE public.properties (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id            UUID REFERENCES public.families(id) ON DELETE SET NULL,
  name                 TEXT NOT NULL,
  property_type        TEXT,
  purchase_value       NUMERIC(18,2) NOT NULL DEFAULT 0,
  current_value        NUMERIC(18,2) NOT NULL DEFAULT 0,
  address              TEXT,
  ownership_percentage NUMERIC(5,2) DEFAULT 100,
  rental_income        NUMERIC(18,2) DEFAULT 0,
  loan_id              UUID,
  notes                TEXT,
  advisor_id           UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL,
  advisor_notes        TEXT,
  advisor_commission   NUMERIC(18,2),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_properties_updated BEFORE UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "properties: read" ON public.properties FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "properties: write" ON public.properties FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── VEHICLES ──────────────────────────────────────────────────
CREATE TABLE public.vehicles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  name                TEXT NOT NULL,
  registration_number TEXT,
  purchase_date       DATE,
  purchase_value      NUMERIC(18,2) DEFAULT 0,
  current_value       NUMERIC(18,2) DEFAULT 0,
  insurance_id        UUID,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_vehicles_updated BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "vehicles: read" ON public.vehicles FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "vehicles: write" ON public.vehicles FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── LOANS ─────────────────────────────────────────────────────
CREATE TABLE public.loans (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id           UUID REFERENCES public.families(id) ON DELETE SET NULL,
  type                public.loan_type NOT NULL,
  lender              TEXT NOT NULL,
  principal           NUMERIC(18,2) NOT NULL DEFAULT 0,
  outstanding         NUMERIC(18,2) NOT NULL DEFAULT 0,
  emi                 NUMERIC(18,2) NOT NULL DEFAULT 0,
  interest_rate       NUMERIC(6,3),
  tenure_months       INTEGER,
  start_date          DATE,
  next_due_date       DATE,
  notes               TEXT,
  advisor_id          UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL,
  advisor_notes       TEXT,
  advisor_commission  NUMERIC(18,2),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_loans_updated BEFORE UPDATE ON public.loans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "loans: read" ON public.loans FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "loans: write" ON public.loans FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── EXPENSES ──────────────────────────────────────────────────
CREATE TABLE public.expenses (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id  UUID REFERENCES public.families(id) ON DELETE SET NULL,
  category   TEXT NOT NULL,
  amount     NUMERIC(18,2) NOT NULL,
  spent_on   DATE NOT NULL DEFAULT CURRENT_DATE,
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "expenses: read" ON public.expenses FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "expenses: write" ON public.expenses FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── GOALS ─────────────────────────────────────────────────────
CREATE TABLE public.goals (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id      UUID REFERENCES public.families(id) ON DELETE SET NULL,
  type           public.goal_type NOT NULL,
  name           TEXT NOT NULL,
  target_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
  current_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  target_date    DATE,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_goals_updated BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "goals: read" ON public.goals FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "goals: write" ON public.goals FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── DOCUMENTS ─────────────────────────────────────────────────
CREATE TABLE public.documents (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id  UUID REFERENCES public.families(id) ON DELETE SET NULL,
  folder     TEXT NOT NULL DEFAULT 'other',
  name       TEXT NOT NULL,
  file_path  TEXT NOT NULL,
  mime_type  TEXT,
  size_bytes BIGINT,
  tags       TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "documents: read" ON public.documents FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR (family_id IS NOT NULL AND public.is_family_member(family_id, auth.uid())));
CREATE POLICY "documents: write" ON public.documents FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ── NOTIFICATIONS ─────────────────────────────────────────────
CREATE TABLE public.notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT,
  kind       TEXT NOT NULL DEFAULT 'info',
  link       TEXT,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications: own" ON public.notifications FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ── Tighten function permissions ──────────────────────────────
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role)  FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_family_member(uuid, uuid)     FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user()                FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at()                 FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.has_role(uuid, public.app_role)  TO authenticated;
GRANT  EXECUTE ON FUNCTION public.is_family_member(uuid, uuid)     TO authenticated;

-- ── Storage bucket for documents ─────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents', 'documents', false, 52428800,
  ARRAY['image/jpeg','image/png','image/webp','application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "documents storage: upload own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "documents storage: read own"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "documents storage: delete own"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);
