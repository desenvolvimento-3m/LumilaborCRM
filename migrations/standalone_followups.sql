-- Create ai_followups table (agent_id nullable for standalone follow-ups)
CREATE TABLE IF NOT EXISTS ai_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  agent_id uuid REFERENCES ai_agents(id) ON DELETE CASCADE,
  evolution_instance_id uuid REFERENCES evolution_instances(id),
  phone text NOT NULL,
  contact_name text,
  message text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled', 'failed')),
  sent_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE ai_followups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own followups"
  ON ai_followups FOR ALL
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());
