-- Allow the standard 11:30 PM "last call" reminder (slot 3) in notification history.
alter table public.notification_history drop constraint if exists notification_history_slot_check;
alter table public.notification_history
  add constraint notification_history_slot_check check (slot between 0 and 3);
