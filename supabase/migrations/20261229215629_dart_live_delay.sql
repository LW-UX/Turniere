do $$
declare
  definition text := pg_get_functiondef(
    'public.dart_live_save(text,text,integer,text[],uuid,integer,text,jsonb,integer)'::regprocedure
  );
  old_delay constant text := 'else interval ''15 seconds'' end';
  new_delay constant text := 'else interval ''10 seconds'' end';
begin
  if length(definition) - length(replace(definition, old_delay, '')) <> length(old_delay) then
    raise exception 'Erwartete Freigabeverzögerung in dart_live_save nicht eindeutig gefunden.';
  end if;

  execute replace(definition, old_delay, new_delay);
end;
$$;
