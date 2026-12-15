ALTER TABLE public.boletins DROP CONSTRAINT boletins_horario_check;

ALTER TABLE public.boletins
  ADD CONSTRAINT boletins_horario_check
  CHECK (horario IN (
    '00:00 as 06:00',
    '06:00 as 12:00',
    '12:00 as 18:00',
    '18:00 as 24:00',
    '06:00 as 14:00',
    '14:00 as 22:00',
    '22:00 as 06:00'
  ));