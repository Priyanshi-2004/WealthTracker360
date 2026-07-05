-- Professional Contacts table
CREATE TABLE IF NOT EXISTS public.professional_contacts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id     UUID REFERENCES public.families(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  profession    TEXT NOT NULL,
  company_name  TEXT,
  phone         TEXT,
  email         TEXT,
  address       TEXT,
  registration_number TEXT,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own contacts"
  ON public.professional_contacts
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- advisor_id column on every financial table
ALTER TABLE public.investments        ADD COLUMN IF NOT EXISTS advisor_id UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL;
ALTER TABLE public.investments        ADD COLUMN IF NOT EXISTS advisor_notes TEXT;
ALTER TABLE public.investments        ADD COLUMN IF NOT EXISTS advisor_commission NUMERIC(18,2);

ALTER TABLE public.insurance_policies ADD COLUMN IF NOT EXISTS advisor_id UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL;
ALTER TABLE public.insurance_policies ADD COLUMN IF NOT EXISTS advisor_notes TEXT;
ALTER TABLE public.insurance_policies ADD COLUMN IF NOT EXISTS advisor_commission NUMERIC(18,2);

ALTER TABLE public.properties         ADD COLUMN IF NOT EXISTS advisor_id UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL;
ALTER TABLE public.properties         ADD COLUMN IF NOT EXISTS advisor_notes TEXT;
ALTER TABLE public.properties         ADD COLUMN IF NOT EXISTS advisor_commission NUMERIC(18,2);

ALTER TABLE public.loans              ADD COLUMN IF NOT EXISTS advisor_id UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL;
ALTER TABLE public.loans              ADD COLUMN IF NOT EXISTS advisor_notes TEXT;
ALTER TABLE public.loans              ADD COLUMN IF NOT EXISTS advisor_commission NUMERIC(18,2);

ALTER TABLE public.bank_accounts      ADD COLUMN IF NOT EXISTS advisor_id UUID REFERENCES public.professional_contacts(id) ON DELETE SET NULL;
ALTER TABLE public.bank_accounts      ADD COLUMN IF NOT EXISTS advisor_notes TEXT;
ALTER TABLE public.bank_accounts      ADD COLUMN IF NOT EXISTS advisor_commission NUMERIC(18,2);

-- updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER trg_professional_contacts_updated_at
  BEFORE UPDATE ON public.professional_contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
