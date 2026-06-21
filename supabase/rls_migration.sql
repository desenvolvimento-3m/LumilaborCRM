-- ============================================================
-- WhatsOp — RLS Security Migration
-- Run this in Supabase SQL Editor (Settings > SQL Editor)
-- ============================================================
-- After running, every table enforces account isolation at the
-- database level. Even direct API calls with the anon key
-- cannot read or modify another account's data.
-- ============================================================

-- ── Helper: check if current user is admin ───────────────────
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM accounts WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- ── accounts ─────────────────────────────────────────────────
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;

-- User reads/updates only their own row
CREATE POLICY "accounts_own_read" ON accounts
  FOR SELECT
  USING (id = auth.uid() OR is_admin());

CREATE POLICY "accounts_own_update" ON accounts
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Only admin can update any account (e.g. set active flag)
CREATE POLICY "accounts_admin_update" ON accounts
  FOR UPDATE
  USING (is_admin())
  WITH CHECK (is_admin());

-- ── groups ───────────────────────────────────────────────────
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "groups_account" ON groups
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── tasks ────────────────────────────────────────────────────
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tasks_account" ON tasks
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── task_groups ──────────────────────────────────────────────
-- No direct account_id column — ownership derived via tasks table.
ALTER TABLE task_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "task_groups_account" ON task_groups
  USING (
    task_id IN (SELECT id FROM tasks WHERE account_id = auth.uid())
  )
  WITH CHECK (
    task_id IN (SELECT id FROM tasks WHERE account_id = auth.uid())
  );

-- ── campaigns ────────────────────────────────────────────────
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaigns_account" ON campaigns
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── campaign_contacts ────────────────────────────────────────
ALTER TABLE campaign_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_contacts_account" ON campaign_contacts
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── campaign_executions ──────────────────────────────────────
ALTER TABLE campaign_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_executions_account" ON campaign_executions
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── crm_people ───────────────────────────────────────────────
ALTER TABLE crm_people ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_people_account" ON crm_people
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── crm_funnels ──────────────────────────────────────────────
ALTER TABLE crm_funnels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_funnels_account" ON crm_funnels
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── crm_funnel_stages ────────────────────────────────────────
ALTER TABLE crm_funnel_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_funnel_stages_account" ON crm_funnel_stages
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── crm_funnel_leads ─────────────────────────────────────────
ALTER TABLE crm_funnel_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_funnel_leads_account" ON crm_funnel_leads
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ── evolution_instances ──────────────────────────────────────
-- If this table exists (post-localStorage migration):
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'evolution_instances') THEN
    EXECUTE 'ALTER TABLE evolution_instances ENABLE ROW LEVEL SECURITY';
    EXECUTE '
      CREATE POLICY "evolution_instances_account" ON evolution_instances
        USING (account_id = auth.uid())
        WITH CHECK (account_id = auth.uid())
    ';
  END IF;
END $$;

-- ── invites ──────────────────────────────────────────────────
-- Public SELECT allowed: invite token (UUID) acts as capability secret.
-- INSERT/UPDATE/DELETE restricted to the owner.
ALTER TABLE invites ENABLE ROW LEVEL SECURITY;

-- Anyone (anon or authenticated) can read an invite — token is the secret
CREATE POLICY "invites_public_read" ON invites
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Only the invite owner can create / update / delete
CREATE POLICY "invites_owner_write" ON invites
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "invites_owner_update" ON invites
  FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "invites_owner_delete" ON invites
  FOR DELETE
  USING (owner_id = auth.uid());

-- ── shares ───────────────────────────────────────────────────
ALTER TABLE shares ENABLE ROW LEVEL SECURITY;

-- Owner can manage shares they created
CREATE POLICY "shares_owner_all" ON shares
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Recipient can see shares granted to them
CREATE POLICY "shares_received_read" ON shares
  FOR SELECT
  USING (shared_with = auth.uid());

-- ── tags (if table exists) ───────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tags') THEN
    EXECUTE 'ALTER TABLE tags ENABLE ROW LEVEL SECURITY';
    -- Adjust column name if not account_id
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'tags' AND column_name = 'account_id'
    ) THEN
      EXECUTE '
        CREATE POLICY "tags_account" ON tags
          USING (account_id = auth.uid())
          WITH CHECK (account_id = auth.uid())
      ';
    END IF;
  END IF;
END $$;

-- ============================================================
-- VERIFY: Run this query to confirm RLS is active on all tables
-- ============================================================
-- SELECT schemaname, tablename, rowsecurity
-- FROM pg_tables
-- WHERE schemaname = 'public'
-- ORDER BY tablename;
