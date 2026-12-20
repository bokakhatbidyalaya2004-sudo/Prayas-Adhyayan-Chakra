begin;

revoke all on function public.place_amar_pather_order(jsonb, text, text, text, text, text, text, text)
  from public, anon, authenticated;

commit;
