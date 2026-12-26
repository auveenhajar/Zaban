alter table public.ai_usage
  drop constraint ai_usage_purpose_check,
  add constraint ai_usage_purpose_check check (
    purpose in ('legacy', 'word_lookup', 'daily_readings', 'persian_name',
      'practice_grade', 'practice_transcription', 'practice_audio')
  );

create or replace function public.reserve_ai_usage(p_user uuid, p_cents int, p_purpose text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare reservation uuid;
begin
  if p_purpose is null or p_purpose not in ('word_lookup', 'daily_readings',
    'practice_grade', 'practice_transcription', 'practice_audio') then
    raise exception 'Invalid usage purpose';
  end if;
  reservation := public.reserve_ai(p_user, p_cents);
  update public.ai_usage set purpose = p_purpose where id = reservation;
  return reservation;
end
$$;
