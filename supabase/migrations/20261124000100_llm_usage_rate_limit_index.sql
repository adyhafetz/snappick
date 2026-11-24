-- Migration 20261124000100: index for the per-user SnapBot rate limit.
-- snapbot-chat counts a user's llm_usage rows in the last hour before it calls the language model.
create index if not exists llm_usage_user_created_idx
  on public.llm_usage (user_id, created_at desc);
