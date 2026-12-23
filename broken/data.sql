-- BUG: every signed-in user may read the table, and row level security was
-- never enabled, so each customer sees everyone's invoices.
grant select on invoices to authenticated;
