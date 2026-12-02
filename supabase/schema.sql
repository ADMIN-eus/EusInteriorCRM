-- ==============================================================================
-- EUS INTERIOR CRM — PRODUCTION SUPABASE (POSTGRESQL) SCHEMA
-- ==============================================================================
-- Run this in your Supabase project: SQL Editor -> New Query -> Paste & Run.
-- This script safely creates all tables, indexes, and enables Realtime replication.
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. USERS & EXECUTIVES TABLE
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'sales_executive',
  phone TEXT,
  avatar TEXT,
  target NUMERIC DEFAULT 0,
  achieved NUMERIC DEFAULT 0,
  title TEXT,
  status TEXT DEFAULT 'active',
  permissions JSONB DEFAULT '{}'::jsonb,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. LEADS MASTER TABLE
CREATE TABLE IF NOT EXISTS public.leads (
  id TEXT PRIMARY KEY,
  lead_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  city TEXT DEFAULT 'Pune',
  locality TEXT NOT NULL,
  pune_zone TEXT,
  builder_society_name TEXT,
  possession_status TEXT,
  target_festival TEXT,
  society_work_hours TEXT,
  address TEXT,
  source TEXT NOT NULL DEFAULT 'Website',
  property_type TEXT NOT NULL DEFAULT '2 BHK',
  carpet_area NUMERIC DEFAULT 1000,
  project_type TEXT NOT NULL DEFAULT 'Full Home',
  budget NUMERIC NOT NULL DEFAULT 500000,
  expected_possession_date DATE,
  style_preference TEXT[] DEFAULT ARRAY[]::TEXT[],
  temperature TEXT NOT NULL DEFAULT 'warm',
  stage TEXT NOT NULL DEFAULT 'new_lead',
  phase TEXT NOT NULL DEFAULT 'enquiry',
  assigned_to TEXT,
  expected_value NUMERIC DEFAULT 500000,
  win_probability NUMERIC DEFAULT 50,
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  lost_reason TEXT,
  competitor_name TEXT,
  lost_notes TEXT,
  requirements_notes TEXT,
  site_visit_date TIMESTAMPTZ,
  site_visit_address TEXT,
  site_visit_status TEXT DEFAULT 'scheduled',
  site_visit_remarks TEXT,
  site_visit_feedback TEXT,
  site_visit_next_action TEXT,
  assigned_designer_id TEXT,
  token_amount NUMERIC DEFAULT 0,
  token_payment_mode TEXT,
  expected_start_date DATE,
  whatsapp_number TEXT,
  campaign_name TEXT,
  ad_set_name TEXT,
  ad_name TEXT,
  decision_maker TEXT,
  preferred_callback_time TEXT,
  required_services TEXT[] DEFAULT ARRAY[]::TEXT[],
  latest_remark_summary TEXT,
  latest_remark_date TIMESTAMPTZ,
  latest_remark_executive TEXT,
  latest_interest_level TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. CLIENT REMARKS & TIMELINE ACTIVITIES TABLE
CREATE TABLE IF NOT EXISTS public.activities (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- incoming_call, outgoing_call, whatsapp, office_meeting, site_visit, video_consultation, quotation_discussion, payment_discussion, note, other
  user_id TEXT,
  user_name TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  outcome TEXT,
  remark TEXT NOT NULL,
  customer_response TEXT,
  interest_level TEXT, -- ready_to_close, high, medium, low
  main_objection TEXT, -- price_budget, competitor_comparing, possession_delayed, family_approval, scope_clarity, timeline, none
  next_action TEXT,
  next_follow_up_date DATE,
  next_follow_up_time TEXT,
  attachment_name TEXT,
  attachment_url TEXT,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- 5. FOLLOW-UPS TABLE
CREATE TABLE IF NOT EXISTS public.follow_ups (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  lead_name TEXT NOT NULL,
  lead_phone TEXT,
  type TEXT NOT NULL DEFAULT 'call',
  due_date DATE NOT NULL,
  time TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, done, missed, rescheduled
  assigned_to TEXT,
  priority TEXT DEFAULT 'normal',
  pune_zone TEXT,
  society_name TEXT,
  outcome_summary TEXT,
  sentiment_score TEXT,
  reschedule_reason TEXT,
  rescheduled_count INT DEFAULT 0,
  completed_at TIMESTAMPTZ,
  completed_by TEXT,
  completed_by_name TEXT,
  stage_at_creation TEXT,
  stage_at_completion TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by TEXT,
  created_by_name TEXT
);

-- 6. QUOTATIONS & BOQ TABLE
CREATE TABLE IF NOT EXISTS public.quotations (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  lead_name TEXT NOT NULL,
  version INT DEFAULT 1,
  title TEXT NOT NULL,
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  discount_percent NUMERIC DEFAULT 0,
  discount_amount NUMERIC DEFAULT 0,
  discount_approval_status TEXT DEFAULT 'not_needed',
  discount_approved_by TEXT,
  discount_requested_note TEXT,
  gst_percent NUMERIC DEFAULT 18,
  gst_amount NUMERIC DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  valid_until DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by TEXT,
  pdf_url TEXT
);

-- 7. PROJECTS & HAUTE EXECUTION TABLE
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  lead_code TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  property_type TEXT,
  carpet_area NUMERIC,
  location TEXT,
  contract_value NUMERIC NOT NULL DEFAULT 0,
  token_received NUMERIC DEFAULT 0,
  total_paid NUMERIC DEFAULT 0,
  start_date DATE,
  target_handover_date DATE,
  actual_handover_date DATE,
  site_engineer TEXT,
  lead_designer TEXT,
  status TEXT NOT NULL DEFAULT 'planning',
  progress_percent NUMERIC DEFAULT 0,
  milestones JSONB DEFAULT '[]'::jsonb,
  payments JSONB DEFAULT '[]'::jsonb,
  site_updates JSONB DEFAULT '[]'::jsonb,
  checklist JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. INDEXES FOR LIGHTNING PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_leads_phone ON public.leads(phone);
CREATE INDEX IF NOT EXISTS idx_leads_stage ON public.leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_assigned ON public.leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_lead ON public.activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_activities_timestamp ON public.activities(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_followups_lead ON public.follow_ups(lead_id);
CREATE INDEX IF NOT EXISTS idx_followups_due_date ON public.follow_ups(due_date);
CREATE INDEX IF NOT EXISTS idx_followups_status ON public.follow_ups(status);
CREATE INDEX IF NOT EXISTS idx_quotations_lead ON public.quotations(lead_id);
CREATE INDEX IF NOT EXISTS idx_projects_lead ON public.projects(lead_id);

-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Idempotent Policies: Drop if already existing before creating (prevents 42710 errors)
DROP POLICY IF EXISTS "Allow public full access to users" ON public.users;
CREATE POLICY "Allow public full access to users" ON public.users FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public full access to leads" ON public.leads;
CREATE POLICY "Allow public full access to leads" ON public.leads FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public full access to activities" ON public.activities;
CREATE POLICY "Allow public full access to activities" ON public.activities FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public full access to follow_ups" ON public.follow_ups;
CREATE POLICY "Allow public full access to follow_ups" ON public.follow_ups FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public full access to quotations" ON public.quotations;
CREATE POLICY "Allow public full access to quotations" ON public.quotations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public full access to projects" ON public.projects;
CREATE POLICY "Allow public full access to projects" ON public.projects FOR ALL USING (true) WITH CHECK (true);

-- 10. ENABLE REALTIME REPLICATION (Instant updates & deletes for all team devices)
ALTER TABLE public.users REPLICA IDENTITY FULL;
ALTER TABLE public.leads REPLICA IDENTITY FULL;
ALTER TABLE public.activities REPLICA IDENTITY FULL;
ALTER TABLE public.follow_ups REPLICA IDENTITY FULL;
ALTER TABLE public.quotations REPLICA IDENTITY FULL;
ALTER TABLE public.projects REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'leads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'activities'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.activities;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'follow_ups'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.follow_ups;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'quotations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.quotations;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'projects'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'users'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
  END IF;
END $$;

