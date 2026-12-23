-- ============================================================================
-- NovaKeno / NovvaBet — Migration #10
-- 1. Pro-Admin Maintenance Controls RPC (atomic, bypasses missing INSERT RLS)
-- 2. Tier System (Bronze -> Gold -> Platinum -> Diamond -> Ace)
-- 3. Hidden Surprise Vault (1,000,000 IQD approved deposits -> 35,000 IQD claim)
-- 4. Unified Transactions RPC (deposits, withdrawals, bets, wins, promos, rewards)
-- ============================================================================
-- SECURITY GUARANTEES:
--   * No client direct writes to tier_surprise_claims, wallets, or ledger.
--   * claim_tier_surprise() locks wallets FOR UPDATE and enforces UNIQUE(user_id, milestone_index)
--     so double-taps or concurrent requests can NEVER double-pay.
--   * admin_set_maintenance_controls() requires is_pro_admin(auth.uid()).
--   * public.draw_twenty_numbers_csprng() fairness is completely untouched.
-- ============================================================================

-- 1) Ensure keno_maintenance column exists on public.config
ALTER TABLE public.config
  ADD COLUMN IF NOT EXISTS keno_maintenance boolean NOT NULL DEFAULT false;

-- 2) Expand public.ledger.entry_type CHECK constraint to include TIER_SURPRISE_BONUS
DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.ledger'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%entry_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.ledger DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;
END $$;

ALTER TABLE public.ledger
  ADD CONSTRAINT chk_ledger_entry_type CHECK (entry_type IN (
    'BET_PLACE',
    'BET_CANCEL_REFUND',
    'BET_WIN',
    'DEPOSIT',
    'WITHDRAW_HOLD',
    'WITHDRAW_REJECT_REFUND',
    'PROMO_BONUS',
    'TIER_SURPRISE_BONUS',
    'ADMIN_ADJUST',
    'USER_CREATE_GRANT',
    'MIGRATION_OPENING'
  ));

-- 3) Pro-Admin-only atomic Maintenance Mode Controls RPC
--    Fixes Apply Maintenance Status silently failing when PostgREST upsert hits missing INSERT policy
CREATE OR REPLACE FUNCTION public.admin_set_maintenance_controls(
  p_full     boolean,
  p_deposit  boolean,
  p_withdraw boolean,
  p_keno     boolean,
  p_note     text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_note text := left(trim(coalesce(p_note, '')), 240);
  v_row  public.config%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  UPDATE public.config
     SET maintenance_mode     = coalesce(p_full, false),
         deposit_maintenance  = coalesce(p_deposit, false),
         withdraw_maintenance = coalesce(p_withdraw, false),
         keno_maintenance     = coalesce(p_keno, false),
         maintenance_note     = v_note,
         updated_by           = v_uid,
         updated_at           = now()
   WHERE id = 'live_settings'
   RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CONFIG_NOT_FOUND';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'maintenance_mode',     v_row.maintenance_mode,
    'deposit_maintenance',  v_row.deposit_maintenance,
    'withdraw_maintenance', v_row.withdraw_maintenance,
    'keno_maintenance',     v_row.keno_maintenance,
    'maintenance_note',     v_row.maintenance_note,
    'updated_at',           v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_maintenance_controls(boolean, boolean, boolean, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_maintenance_controls(boolean, boolean, boolean, boolean, text) TO authenticated;

-- 4) Tier Surprise Vault Claims Table (append-only via claim_tier_surprise RPC)
CREATE TABLE IF NOT EXISTS public.tier_surprise_claims (
  id              bigserial PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  milestone_index bigint NOT NULL CHECK (milestone_index >= 1),
  reward_amount   bigint NOT NULL DEFAULT 35000 CHECK (reward_amount > 0 AND reward_amount <= 1000000),
  request_id      text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  claimed_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_tier_surprise_user_milestone UNIQUE (user_id, milestone_index)
);

CREATE INDEX IF NOT EXISTS idx_tier_surprise_claims_user_desc
  ON public.tier_surprise_claims (user_id, claimed_at DESC, id DESC);

ALTER TABLE public.tier_surprise_claims ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.tier_surprise_claims FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.tier_surprise_claims TO authenticated;

DROP POLICY IF EXISTS tier_surprise_claims_select ON public.tier_surprise_claims;
CREATE POLICY tier_surprise_claims_select
  ON public.tier_surprise_claims
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin(auth.uid()));

-- 5) Helper RPC: Get User Tier & Hidden Surprise Vault status
--    Tiers by total APPROVED deposits (IQD):
--      Bronze:   0 - 999,999
--      Gold:     1,000,000 - 4,999,999
--      Platinum: 5,000,000 - 14,999,999
--      Diamond:  15,000,000 - 39,999,999
--      Ace:      40,000,000+
--    Milestone rule: every 1,000,000 IQD approved deposit unlocks 1 hidden 35,000 IQD surprise.
CREATE OR REPLACE FUNCTION public.get_user_tier_vault(
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller      uuid := auth.uid();
  v_target      uuid := coalesce(p_user_id, auth.uid());
  v_milestone   constant bigint := 1000000;
  v_reward      constant bigint := 35000;
  v_total_dep   bigint := 0;
  v_tier        text := 'Bronze';
  v_next_tier   text := 'Gold';
  v_tier_floor  bigint := 0;
  v_next_thresh bigint := 1000000;
  v_total_ms    bigint := 0;
  v_claimed_cnt bigint := 0;
  v_claimable   bigint := 0;
  v_claims      jsonb := '[]'::jsonb;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  IF v_target <> v_caller AND NOT public.is_pro_admin(v_caller) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT coalesce(sum(d.amount), 0)::bigint
    INTO v_total_dep
  FROM public.deposits d
  WHERE d.user_id = v_target
    AND d.status = 'APPROVED';

  IF v_total_dep >= 40000000 THEN
    v_tier := 'Ace';
    v_next_tier := NULL;
    v_tier_floor := 40000000;
    v_next_thresh := NULL;
  ELSIF v_total_dep >= 15000000 THEN
    v_tier := 'Diamond';
    v_next_tier := 'Ace';
    v_tier_floor := 15000000;
    v_next_thresh := 40000000;
  ELSIF v_total_dep >= 5000000 THEN
    v_tier := 'Platinum';
    v_next_tier := 'Diamond';
    v_tier_floor := 5000000;
    v_next_thresh := 15000000;
  ELSIF v_total_dep >= 1000000 THEN
    v_tier := 'Gold';
    v_next_tier := 'Platinum';
    v_tier_floor := 1000000;
    v_next_thresh := 5000000;
  ELSE
    v_tier := 'Bronze';
    v_next_tier := 'Gold';
    v_tier_floor := 0;
    v_next_thresh := 1000000;
  END IF;

  v_total_ms := floor(v_total_dep::numeric / v_milestone)::bigint;

  SELECT count(*)::bigint
    INTO v_claimed_cnt
  FROM public.tier_surprise_claims c
  WHERE c.user_id = v_target;

  v_claimable := greatest(0, v_total_ms - v_claimed_cnt);

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'milestone_index', c.milestone_index,
      'reward_amount', c.reward_amount,
      'claimed_at', c.claimed_at
    ) ORDER BY c.claimed_at DESC, c.id DESC
  ), '[]'::jsonb)
    INTO v_claims
  FROM (
    SELECT id, milestone_index, reward_amount, claimed_at
    FROM public.tier_surprise_claims
    WHERE user_id = v_target
    ORDER BY claimed_at DESC, id DESC
    LIMIT 25
  ) c;

  RETURN jsonb_build_object(
    'tier',                        v_tier,
    'next_tier',                   v_next_tier,
    'tier_floor',                  v_tier_floor,
    'next_tier_threshold',         v_next_thresh,
    'total_approved_deposits',     v_total_dep,
    'milestone_size',              v_milestone,
    'total_milestones',            v_total_ms,
    'claimed_count',               v_claimed_cnt,
    'claimable_count',             v_claimable,
    'has_unrevealed_surprise',     (v_claimable > 0),
    'progress_to_next_milestone',  (v_total_dep % v_milestone),
    'remaining_to_next_milestone', (v_milestone - (v_total_dep % v_milestone)),
    'claims',                      v_claims
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_user_tier_vault(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tier_vault(uuid) TO authenticated;

-- 6) Atomic Claim RPC: reveals & credits 1 accrued 35,000 IQD surprise milestone
CREATE OR REPLACE FUNCTION public.claim_tier_surprise(
  p_request_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_milestone   constant bigint := 1000000;
  v_reward      constant bigint := 35000;
  v_req_id      text := nullif(trim(coalesce(p_request_id, '')), '');
  v_wallet      record;
  v_total_dep   bigint := 0;
  v_total_ms    bigint := 0;
  v_next_idx    bigint := NULL;
  v_existing    public.tier_surprise_claims%ROWTYPE;
  v_email       text := '';
  v_delta       record;
  v_vault       jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  IF NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE';
  END IF;

  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT w.balance, w.version INTO v_wallet
  FROM public.wallets w
  WHERE w.user_id = v_uid
  FOR UPDATE;

  -- Idempotency check if client retries with same request_id
  IF v_req_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.tier_surprise_claims c
    WHERE c.user_id = v_uid
      AND c.request_id = v_req_id
    LIMIT 1;
    IF FOUND THEN
      v_vault := public.get_user_tier_vault(v_uid);
      RETURN jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'milestone_index', v_existing.milestone_index,
        'reward_amount', v_existing.reward_amount,
        'balance', v_wallet.balance,
        'wallet_version', v_wallet.version,
        'vault', v_vault
      );
    END IF;
  END IF;

  SELECT coalesce(sum(d.amount), 0)::bigint
    INTO v_total_dep
  FROM public.deposits d
  WHERE d.user_id = v_uid
    AND d.status = 'APPROVED';

  v_total_ms := floor(v_total_dep::numeric / v_milestone)::bigint;
  IF v_total_ms < 1 THEN
    RAISE EXCEPTION 'NO_SURPRISE_AVAILABLE';
  END IF;

  SELECT gs.idx INTO v_next_idx
  FROM generate_series(1, v_total_ms) AS gs(idx)
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.tier_surprise_claims c
    WHERE c.user_id = v_uid
      AND c.milestone_index = gs.idx
  )
  ORDER BY gs.idx ASC
  LIMIT 1;

  IF v_next_idx IS NULL THEN
    RAISE EXCEPTION 'NO_SURPRISE_AVAILABLE';
  END IF;

  INSERT INTO public.tier_surprise_claims (
    user_id, milestone_index, reward_amount, request_id
  ) VALUES (
    v_uid, v_next_idx, v_reward, coalesce(v_req_id, 'tier_' || v_next_idx::text)
  );

  SELECT coalesce(p.email, '') INTO v_email FROM public.profiles p WHERE p.id = v_uid;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'TIER_SURPRISE_BONUS',
    p_amount      := v_reward,
    p_ref_type    := 'tier_milestone',
    p_ref_id      := v_next_idx::text,
    p_request_id  := coalesce(v_req_id, 'tier_ms_' || v_next_idx::text),
    p_actor_id    := v_uid,
    p_actor_email := v_email,
    p_note        := format('Tier Surprise Vault reward (Milestone #%s)', v_next_idx),
    p_metadata    := jsonb_build_object('milestone_index', v_next_idx, 'reward_amount', v_reward)
  );

  v_vault := public.get_user_tier_vault(v_uid);

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'milestone_index', v_next_idx,
    'reward_amount', v_reward,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version,
    'vault', v_vault
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_tier_surprise(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_tier_surprise(text) TO authenticated;

-- 7) Unified Transactions RPC (deposits, withdrawals, bets, wins, promos, tier rewards)
CREATE OR REPLACE FUNCTION public.get_user_unified_transactions(
  p_type   text DEFAULT 'ALL',
  p_start  timestamptz DEFAULT NULL,
  p_end    timestamptz DEFAULT NULL,
  p_search text DEFAULT '',
  p_limit  integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_type    text := upper(trim(coalesce(p_type, 'ALL')));
  v_search  text := lower(left(trim(coalesce(p_search, '')), 60));
  v_limit   integer := greatest(1, least(100, coalesce(p_limit, 20)));
  v_offset  integer := greatest(0, coalesce(p_offset, 0));
  v_rows    jsonb := '[]'::jsonb;
  v_total   bigint := 0;
  v_sum_all bigint := 0;
  v_sum_app bigint := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF v_type NOT IN ('ALL', 'DEPOSIT', 'WITHDRAW', 'BET', 'WIN', 'PROMO', 'REWARD') THEN
    v_type := 'ALL';
  END IF;

  WITH unified AS (
    -- Deposits
    SELECT
      d.id::text AS id,
      coalesce(d.request_id, d.id::text) AS ref_id,
      'DEPOSIT'::text AS category,
      'DEPOSIT'::text AS tx_type,
      d.method_name::text AS label,
      d.status::text AS status,
      d.amount::bigint AS amount,
      d.amount::bigint AS signed_amount,
      d.note::text AS note,
      d.created_at AS created_at
    FROM public.deposits d
    WHERE d.user_id = v_uid
      AND (v_type IN ('ALL', 'DEPOSIT'))

    UNION ALL

    -- Withdrawals
    SELECT
      w.id::text AS id,
      coalesce(w.request_id, w.id::text) AS ref_id,
      'WITHDRAW'::text AS category,
      'WITHDRAW'::text AS tx_type,
      w.method_name::text AS label,
      w.status::text AS status,
      w.amount::bigint AS amount,
      (-w.amount)::bigint AS signed_amount,
      w.note::text AS note,
      w.created_at AS created_at
    FROM public.withdrawals w
    WHERE w.user_id = v_uid
      AND (v_type IN ('ALL', 'WITHDRAW'))

    UNION ALL

    -- Ledger entries (bets, wins, cancellations, promos, tier rewards, admin adjustments)
    SELECT
      ('led_' || l.id::text) AS id,
      coalesce(l.ref_id, l.request_id, l.id::text) AS ref_id,
      CASE l.entry_type
        WHEN 'BET_PLACE' THEN 'BET'
        WHEN 'BET_CANCEL_REFUND' THEN 'BET'
        WHEN 'BET_WIN' THEN 'WIN'
        WHEN 'PROMO_BONUS' THEN 'PROMO'
        WHEN 'TIER_SURPRISE_BONUS' THEN 'REWARD'
        ELSE 'REWARD'
      END AS category,
      l.entry_type::text AS tx_type,
      CASE l.entry_type
        WHEN 'BET_PLACE' THEN 'Live Keno Bet'
        WHEN 'BET_CANCEL_REFUND' THEN 'Bet Refund'
        WHEN 'BET_WIN' THEN 'Live Keno Win'
        WHEN 'PROMO_BONUS' THEN 'Promo Bonus'
        WHEN 'TIER_SURPRISE_BONUS' THEN 'Surprise Vault'
        WHEN 'ADMIN_ADJUST' THEN 'Balance Adjustment'
        WHEN 'USER_CREATE_GRANT' THEN 'Welcome Balance'
        WHEN 'MIGRATION_OPENING' THEN 'Opening Balance'
        ELSE l.entry_type
      END AS label,
      CASE
        WHEN l.entry_type = 'BET_CANCEL_REFUND' THEN 'REFUNDED'
        ELSE 'COMPLETED'
      END AS status,
      abs(l.amount)::bigint AS amount,
      l.amount::bigint AS signed_amount,
      l.note::text AS note,
      l.created_at AS created_at
    FROM public.ledger l
    WHERE l.user_id = v_uid
      AND l.entry_type IN (
        'BET_PLACE',
        'BET_CANCEL_REFUND',
        'BET_WIN',
        'PROMO_BONUS',
        'TIER_SURPRISE_BONUS',
        'ADMIN_ADJUST',
        'USER_CREATE_GRANT',
        'MIGRATION_OPENING'
      )
      AND (
        v_type = 'ALL'
        OR (v_type = 'BET' AND l.entry_type IN ('BET_PLACE', 'BET_CANCEL_REFUND'))
        OR (v_type = 'WIN' AND l.entry_type = 'BET_WIN')
        OR (v_type = 'PROMO' AND l.entry_type = 'PROMO_BONUS')
        OR (v_type = 'REWARD' AND l.entry_type IN ('TIER_SURPRISE_BONUS', 'ADMIN_ADJUST', 'USER_CREATE_GRANT', 'MIGRATION_OPENING'))
      )
  ),
  filtered AS (
    SELECT *
    FROM unified u
    WHERE (p_start IS NULL OR u.created_at >= p_start)
      AND (p_end IS NULL OR u.created_at <= p_end)
      AND (
        v_search = ''
        OR lower(u.label) LIKE ('%' || v_search || '%')
        OR lower(u.status) LIKE ('%' || v_search || '%')
        OR lower(u.ref_id) LIKE ('%' || v_search || '%')
        OR lower(u.note) LIKE ('%' || v_search || '%')
        OR lower(u.tx_type) LIKE ('%' || v_search || '%')
      )
  ),
  stats AS (
    SELECT
      count(*)::bigint AS total_cnt,
      coalesce(sum(f.amount), 0)::bigint AS total_amt,
      coalesce(sum(f.amount) FILTER (WHERE f.status IN ('APPROVED', 'COMPLETED')), 0)::bigint AS approved_amt
    FROM filtered f
  ),
  paged AS (
    SELECT *
    FROM filtered
    ORDER BY created_at DESC, id DESC
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT
    s.total_cnt,
    s.total_amt,
    s.approved_amt,
    coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'requestId', p.ref_id,
        'category', p.category,
        'type', p.tx_type,
        'method', p.label,
        'status', p.status,
        'amount', p.amount,
        'signedAmount', p.signed_amount,
        'note', p.note,
        'createdAt', p.created_at
      ) ORDER BY p.created_at DESC, p.id DESC)
      FROM paged p
    ), '[]'::jsonb)
  INTO v_total, v_sum_all, v_sum_app, v_rows
  FROM stats s;

  RETURN jsonb_build_object(
    'rows', v_rows,
    'totalCount', v_total,
    'summary', jsonb_build_object(
      'totalAmount', v_sum_all,
      'approvedAmount', v_sum_app,
      'count', v_total
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_user_unified_transactions(text, timestamptz, timestamptz, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_unified_transactions(text, timestamptz, timestamptz, text, integer, integer) TO authenticated;

-- 8) Refresh PostgREST schema cache so new RPC endpoints work immediately
NOTIFY pgrst, 'reload schema';
