-- FIX: the database itself returns only rows owned by the signed-in user.
grant select on invoices to authenticated;
alter table invoices enable row level security;

create policy "Users read their own invoices"
  on invoices for select to authenticated
  using ((select auth.uid()) = user_id);
