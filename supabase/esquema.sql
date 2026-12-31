-- Trailrider: rànquing públic i dades del joc.
-- Ja està instal·lat al projecte de Supabase. Per muntar-lo de nou: enganxa tot això a SQL Editor i prem Run.
-- Es pot tornar a executar sense perdre res.
-- Les taules viuen a l'esquema privat "joc": des del web només es pot entrar per les funcions públiques d'aquí sota.

create schema if not exists joc;
revoke all on schema joc from public;

create table if not exists joc.fases (id text primary key, nom text not null, ordre int not null, llarg int not null, crono boolean not null default false);
insert into joc.fases values
  ('pla', 'El Pla', 1, 2000, false), ('montblanc', 'Camí de Montblanc', 2, 2300, false), ('poboleda', 'Priorat', 3, 2500, false),
  ('escaladei', 'Crono Scala Dei', 4, 2600, true), ('montgarri', 'Montgarri', 5, 2700, false), ('monegros', 'Monegros', 6, 3100, false), ('bonaigua', 'Port de la Bonaigua', 7, 2800, false),
  ('bruc', 'Coll del Bruc', 8, 3000, false), ('lilla', 'Crono Coll de Lilla', 9, 6300, true), ('viaverda', 'Via Verda dels Ports', 10, 3120, false), ('llessui', 'Llessui', 11, 3446, false), ('tor', 'Contrabandistes', 12, 2900, false), ('picnegre', 'Pic Negre', 13, 2500, false)
on conflict (id) do update set nom = excluded.nom, ordre = excluded.ordre, llarg = excluded.llarg, crono = excluded.crono;

create table if not exists joc.jugadors (
  id uuid primary key default gen_random_uuid(), nom text not null, clau_hash text not null,
  creat timestamptz not null default now(), ocult boolean not null default false);
create unique index if not exists jugadors_nom on joc.jugadors (lower(nom));

create table if not exists joc.partides (
  id bigint generated always as identity primary key, quan timestamptz not null default now(),
  jugador uuid references joc.jugadors on delete set null, -- buit: partida anònima, només compta per a les xifres
  fase text not null references joc.fases, moto text not null, casc text not null, punts int not null, temps numeric(7, 2) not null,
  metres int not null, arribat boolean not null, estrelles smallint not null, motiu text, mobil boolean not null, versio smallint not null,
  ref uuid not null unique); -- el posa el joc: evita duplicats i permet reclamar una partida anònima en registrar-se
create index if not exists partides_quan on joc.partides (quan);
create index if not exists partides_fase on joc.partides (fase, jugador);
create index if not exists partides_jugador on joc.partides (jugador);

create table if not exists joc.admins (id uuid primary key references auth.users on delete cascade);
-- Per donar accés al tauler: crea l'usuari a Authentication > Users i executa
--   insert into joc.admins select id from auth.users where email = 'el-correu';

alter table joc.fases enable row level security; alter table joc.jugadors enable row level security;
alter table joc.partides enable row level security; alter table joc.admins enable row level security;

-- ── Funcions internes ──
create or replace function joc.nom_net(p text) returns text language plpgsql immutable set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'));
begin
  if n !~ '^[[:alnum:]·ñçÀ-ÿ _.-]{3,14}$' then raise exception 'nom_invalid'; end if;
  return n;
end $$;

create or replace function joc.valida(p_id uuid, p_clau text) returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from joc.jugadors where id = p_id and clau_hash = encode(sha256(convert_to(coalesce(p_clau, ''), 'UTF8')), 'hex')) then raise exception 'jugador_desconegut'; end if;
end $$;

create or replace function joc.es_admin() returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from joc.admins where id = auth.uid()) then raise exception 'sense_permis' using errcode = '42501'; end if;
end $$;

-- Millor marca de cada jugador: temps a la crono, punts a la resta, i suma de punts al total
create or replace function joc.millors(p_fase text, p_des timestamptz) returns table (jugador uuid, valor numeric, moto text, quan timestamptz) language sql stable set search_path = '' as $$
  select * from (
    select distinct on (p.jugador) p.jugador, case when f.crono then p.temps else p.punts end, p.moto, p.quan
    from joc.partides p join joc.fases f on f.id = p.fase join joc.jugadors j on j.id = p.jugador and not j.ocult
    where p_fase <> 'total' and p.fase = p_fase and p.quan >= p_des and (p.arribat or not f.crono)
    order by p.jugador, case when f.crono then p.temps else -p.punts end, p.quan) a
  union all
  select m.jugador, sum(m.punts), null, max(m.quan) from (
    select p.jugador, p.fase, max(p.punts) punts, max(p.quan) quan from joc.partides p join joc.jugadors j on j.id = p.jugador and not j.ocult
    where p_fase = 'total' and p.quan >= p_des group by 1, 2) m group by 1
$$;

-- La cursa acabada més ràpida de cada jugador a una fase
create or replace function joc.rapids(p_fase text, p_des timestamptz) returns table (jugador uuid, temps numeric, moto text, quan timestamptz, partida bigint) language sql stable set search_path = '' as $$
  select distinct on (p.jugador) p.jugador, p.temps, p.moto, p.quan, p.id from joc.partides p join joc.jugadors j on j.id = p.jugador and not j.ocult
  where p.fase = p_fase and p.arribat and p.quan >= p_des order by p.jugador, p.temps, p.quan
$$;

-- ── Funcions públiques del joc ──
create or replace function public.registra(p_nom text) returns json language plpgsql security definer set search_path = '' as $$
declare n text := joc.nom_net(p_nom); c text := gen_random_uuid()::text; i uuid;
begin
  if (select count(*) from joc.jugadors where creat > now() - interval '1 minute') >= 30 then raise exception 'massa_peticions'; end if;
  insert into joc.jugadors (nom, clau_hash) values (n, encode(sha256(convert_to(c, 'UTF8')), 'hex')) returning id into i;
  return json_build_object('id', i, 'clau', c, 'nom', n);
exception when unique_violation then raise exception 'nom_ocupat';
end $$;

create or replace function public.canvia_nom(p_id uuid, p_clau text, p_nom text) returns json language plpgsql security definer set search_path = '' as $$
declare n text := joc.nom_net(p_nom);
begin
  perform joc.valida(p_id, p_clau); update joc.jugadors set nom = n where id = p_id;
  return json_build_object('nom', n);
exception when unique_violation then raise exception 'nom_ocupat';
end $$;

create or replace function public.esborra_jugador(p_id uuid, p_clau text) returns void language plpgsql security definer set search_path = '' as $$
begin perform joc.valida(p_id, p_clau); delete from joc.jugadors where id = p_id; end $$;

create or replace function public.desa_partida(p_id uuid, p_clau text, p jsonb) returns json language plpgsql security definer set search_path = '' as $$
declare f joc.fases; pt int := (p->>'punts')::int; t numeric := (p->>'temps')::numeric; ok boolean := (p->>'arribat')::boolean; m int := (p->>'metres')::int; r uuid := (p->>'ref')::uuid; v numeric; pos bigint; vt numeric; post bigint;
begin
  select * into f from joc.fases where id = p->>'fase';
  -- marques impossibles: massa punts per al temps jugat o més ràpid del que corre cap moto
  if f.id is null or r is null or pt is null or t is null or ok is null or m is null or pt < 0 or t <= 0 or t > 1200 or pt > 20000 + t * 3000 or m < 0 or m > f.llarg + 20 or m > t * 80 + 20 or (ok and m < f.llarg - 20)
    or coalesce(p->>'moto', '') !~ '^[a-z]{2,12}$' or coalesce(p->>'casc', '') !~ '^[a-z]{2,12}$' then raise exception 'partida_invalida'; end if;
  if p_id is not null then
    perform joc.valida(p_id, p_clau);
    if (select count(*) from joc.partides where jugador = p_id and quan > now() - interval '1 minute') >= 20 then raise exception 'massa_peticions'; end if;
  elsif (select count(*) from joc.partides where jugador is null and quan > now() - interval '1 minute') >= 300 then raise exception 'massa_peticions'; end if;
  insert into joc.partides (jugador, fase, moto, casc, punts, temps, metres, arribat, estrelles, motiu, mobil, versio, ref)
  values (p_id, f.id, p->>'moto', p->>'casc', pt, t, m, ok, least(3, greatest(0, coalesce((p->>'estrelles')::int, 0))),
    case when p->>'motiu' in ('vaca', 'cavall', 'cotxe', 'arbre', 'barranc', 'vida', 'temps', 'patrulla') then p->>'motiu' end, coalesce((p->>'mobil')::boolean, false), least(999, greatest(0, coalesce((p->>'versio')::int, 0))), r)
  on conflict (ref) do update set jugador = excluded.jugador where joc.partides.jugador is null and joc.partides.quan > now() - interval '1 day';
  if p_id is null then return null; end if;
  select valor into v from joc.millors(f.id, '-infinity') where jugador = p_id;
  if v is null then return null; end if;
  select count(*) + 1 into pos from joc.millors(f.id, '-infinity') where case when f.crono then valor < v else valor > v end;
  select temps into vt from joc.rapids(f.id, '-infinity') where jugador = p_id;
  select count(*) + 1 into post from joc.rapids(f.id, '-infinity') where temps < vt;
  return json_build_object('pos', pos, 'millor', case when f.crono then ok and t <= v else pt >= v end, 'pos_t', case when vt is not null then post end, 'millor_t', coalesce(ok and t <= vt, false));
end $$;

-- Els 50 primers i, si no hi ets, la teva fila. p_dies buit = de sempre
create or replace function public.ranking(p_fase text, p_dies int default null, p_id uuid default null)
returns table (pos bigint, nom text, valor numeric, moto text, jo boolean) language sql stable security definer set search_path = '' as $$
  with r as (
    select rank() over (order by case when coalesce((select crono from joc.fases where id = p_fase), false) then m.valor else -m.valor end) pos, j.nom, m.valor, m.moto, coalesce(j.id = p_id, false) jo, m.quan
    from joc.millors(p_fase, case when p_dies is null then '-infinity' else now() - make_interval(days => p_dies) end) m join joc.jugadors j on j.id = m.jugador)
  select r.pos, r.nom, r.valor, r.moto, r.jo from (select *, row_number() over (order by r0.pos, r0.quan) n from r r0) r where r.n <= 50 or r.jo order by r.n
$$;

-- ── Reptes entre amics ──
-- Un repte guarda la cursa d'un jugador (posicions cada 0,1 s) perquè els altres hi corrin en contra. Caduquen als 90 dies.
create table if not exists joc.reptes (
  codi text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8), jugador uuid not null references joc.jugadors on delete cascade, creat timestamptz not null default now(),
  fase text not null references joc.fases, moto text not null, casc text not null, jaqueta text not null, pantalo text not null,
  temps numeric(7, 2) not null, punts int not null, llarg int not null, auto boolean not null default false, gravacio jsonb not null); -- auto: el desa el joc quan et poses el primer del rànquing
create index if not exists reptes_jugador on joc.reptes (jugador, fase);
create index if not exists reptes_creat on joc.reptes (creat);
create table if not exists joc.respostes (
  codi text not null references joc.reptes on delete cascade, jugador uuid not null references joc.jugadors on delete cascade, quan timestamptz not null default now(),
  temps numeric(7, 2) not null, metres int not null, arribat boolean not null, intents int not null default 1, primary key (codi, jugador));
create index if not exists respostes_jugador on joc.respostes (jugador);
alter table joc.reptes enable row level security; alter table joc.respostes enable row level security;

create or replace function joc.taula(p_codi text, p_id uuid) returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nom', x.nom, 'temps', x.temps, 'metres', x.metres, 'arribat', x.arribat, 'jo', x.jo, 'autor', x.autor) order by x.arribat desc, case when x.arribat then x.temps end, x.metres desc, x.quan), '[]') from (
    select distinct on (y.jugador) j.nom, y.temps, y.metres, y.arribat, coalesce(j.id = p_id, false) jo, y.jugador = y.de autor, y.quan from (
      select jugador, temps, llarg metres, true arribat, creat quan, jugador de from joc.reptes where codi = p_codi
      union all select r.jugador, r.temps, r.metres, r.arribat, r.quan, q.jugador from joc.respostes r join joc.reptes q using (codi) where r.codi = p_codi) y
    join joc.jugadors j on j.id = y.jugador and not j.ocult
    order by y.jugador, y.arribat desc, case when y.arribat then y.temps end, y.metres desc limit 200) x
$$;

create or replace function public.crea_repte(p_id uuid, p_clau text, p jsonb) returns json language plpgsql security definer set search_path = '' as $$
declare f joc.fases; t numeric := (p->>'temps')::numeric; pt int := (p->>'punts')::int; g jsonb := p->'gravacio'; a boolean := coalesce((p->>'auto')::boolean, false); n int; c text;
begin
  perform joc.valida(p_id, p_clau);
  if (select count(*) from joc.reptes where jugador = p_id and creat > now() - interval '1 minute') >= 6 or (select count(*) from joc.reptes where jugador = p_id and creat > now() - interval '1 day') >= 100
    or (select count(*) from joc.reptes where creat > now() - interval '1 minute') >= 120 then raise exception 'massa_peticions'; end if;
  select * into f from joc.fases where id = p->>'fase';
  if f.id is null or t is null or pt is null or pt < 0 or pt > 20000 + t * 3000 or t <= 0 or t > 400 or f.llarg > t * 80 + 20 or jsonb_typeof(g) is distinct from 'array' or length(g::text) > 160000 then raise exception 'repte_invalid'; end if;
  foreach c in array array['moto', 'casc', 'jaqueta', 'pantalo'] loop if coalesce(p->>c, '') !~ '^[a-z]{2,12}$' then raise exception 'repte_invalid'; end if; end loop;
  -- sis enters per mostra i tantes mostres com dura la cursa
  n := jsonb_array_length(g);
  if n % 6 <> 0 or abs(n / 6 - t * 10) > 12 or exists (select 1 from jsonb_array_elements(g) e where jsonb_typeof(e) <> 'number' or abs(e::text::numeric) > 200000) then raise exception 'repte_invalid'; end if;
  delete from joc.reptes where creat < now() - interval '90 days' and not auto;
  if a then update joc.reptes set auto = false where jugador = p_id and fase = f.id and auto; end if; -- l'antic pot estar compartit: caduca com els altres
  insert into joc.reptes (jugador, fase, moto, casc, jaqueta, pantalo, temps, punts, llarg, auto, gravacio)
  values (p_id, f.id, p->>'moto', p->>'casc', p->>'jaqueta', p->>'pantalo', t, pt, f.llarg, a, g) returning codi into c;
  return json_build_object('codi', c);
end $$;

create or replace function public.obre_repte(p_codi text, p_id uuid default null) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('codi', r.codi, 'nom', j.nom, 'meu', coalesce(r.jugador = p_id, false), 'fase', r.fase, 'moto', r.moto, 'casc', r.casc, 'jaqueta', r.jaqueta, 'pantalo', r.pantalo,
    'temps', r.temps, 'punts', r.punts, 'llarg', r.llarg, 'gravacio', r.gravacio, 'taula', joc.taula(r.codi, p_id))
  from joc.reptes r join joc.jugadors j on j.id = r.jugador and not j.ocult where r.codi = p_codi
$$;

-- Desa el teu resultat (només el millor) i torna la taula del repte
create or replace function public.respon_repte(p_id uuid, p_clau text, p_codi text, p jsonb) returns json language plpgsql security definer set search_path = '' as $$
declare r joc.reptes; t numeric := (p->>'temps')::numeric; m int := (p->>'metres')::int; ok boolean := (p->>'arribat')::boolean;
begin
  perform joc.valida(p_id, p_clau);
  select * into r from joc.reptes where codi = p_codi;
  if r.codi is null then raise exception 'repte_desconegut'; end if;
  if t is null or m is null or ok is null or t <= 0 or t > 1200 or m < 0 or m > r.llarg + 20 or m > t * 80 + 20 or (ok and m < r.llarg - 20) then raise exception 'partida_invalida'; end if;
  if r.jugador <> p_id and (exists (select 1 from joc.respostes where codi = p_codi and jugador = p_id) or (select count(*) from joc.respostes where codi = p_codi) < 200) then
    insert into joc.respostes as v (codi, jugador, temps, metres, arribat) values (p_codi, p_id, t, m, ok)
    on conflict (codi, jugador) do update set intents = v.intents + 1,
      temps = case when (excluded.arribat and (not v.arribat or excluded.temps < v.temps)) or (not v.arribat and excluded.metres > v.metres) then excluded.temps else v.temps end,
      metres = greatest(v.metres, excluded.metres), arribat = v.arribat or excluded.arribat;
  end if;
  return joc.taula(p_codi, p_id);
end $$;

-- La cursa guardada del número 1 d'una fase, si n'hi ha
create or replace function public.repte_primer(p_fase text) returns text language sql stable security definer set search_path = '' as $$
  select r.codi from joc.reptes r where r.fase = p_fase and r.auto and r.jugador = (
    select m.jugador from joc.millors(p_fase, '-infinity') m order by case when (select crono from joc.fases where id = p_fase) then m.valor else -m.valor end, m.quan limit 1) limit 1
$$;

-- La cursa més ràpida d'un jugador en una fase, per reptar els amics des del mapa
create or replace function public.meva_cursa(p_id uuid, p_clau text, p_fase text) returns json language plpgsql stable security definer set search_path = '' as $$
declare q bigint;
begin
  perform joc.valida(p_id, p_clau);
  select r.partida into q from joc.rapids(p_fase, '-infinity') r where r.jugador = p_id;
  return case when q is null then null else public.fantasma(q) end;
end $$;
revoke execute on function public.meva_cursa(uuid, text, text) from public;
grant execute on function public.meva_cursa(uuid, text, text) to anon, authenticated;

revoke execute on function public.crea_repte(uuid, text, jsonb), public.obre_repte(text, uuid), public.respon_repte(uuid, text, text, jsonb), public.repte_primer(text) from public;
grant execute on function public.crea_repte(uuid, text, jsonb), public.obre_repte(text, uuid), public.respon_repte(uuid, text, text, jsonb), public.repte_primer(text) to anon, authenticated;

-- ── Nom i PIN: el mateix jugador a tot arreu ──
-- Amb el nom i 4 xifres s'entra des de qualsevol navegador o mòbil. Cada lloc té la seva clau i el progrés (punts, estrelles, garatge) es desa aquí.
alter table joc.jugadors add column if not exists pin_hash text, add column if not exists pin_lliure timestamptz, -- pin_lliure: l'administrador l'ha esborrat i el primer que entri n'hi posa un de nou
  add column if not exists errades int not null default 0, add column if not exists bloquejat timestamptz, add column if not exists progres jsonb;
create table if not exists joc.claus (clau_hash text primary key, jugador uuid not null references joc.jugadors on delete cascade, creat timestamptz not null default now());
create index if not exists claus_jugador on joc.claus (jugador);
alter table joc.claus enable row level security;

create or replace function joc.empremta(p text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex') $$;
create or replace function joc.valida(p_id uuid, p_clau text) returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from joc.jugadors where id = p_id and clau_hash = joc.empremta(p_clau)) and not exists (select 1 from joc.claus where jugador = p_id and clau_hash = joc.empremta(p_clau)) then raise exception 'jugador_desconegut'; end if;
end $$;

-- Una sola porta: crea el jugador, li canvia el nom o el PIN, o hi entra des d'un lloc nou.
-- Els errors tornen com a { error } i no com a excepció, perquè els intents fallats quedin apuntats.
-- Si en aquest lloc ja hi ha un altre jugador torna { tria }: cal repetir la crida dient si s'ajunten (p_ajunta) o no.
create or replace function public.entra(p_nom text, p_pin text, p_id uuid default null, p_clau text default null, p_ajunta boolean default null) returns json language plpgsql security definer set search_path = '' as $$
declare n text := joc.nom_net(p_nom); j joc.jugadors; jo joc.jugadors; c text := gen_random_uuid()::text; r json;
begin
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then return json_build_object('error', 'pin_invalid'); end if;
  if p_id is not null then perform joc.valida(p_id, p_clau); select * into jo from joc.jugadors where id = p_id; end if;
  select * into j from joc.jugadors where lower(nom) = lower(n) for update;
  if j.id is null or j.id = jo.id then
    if jo.id is null then
      r := public.registra(n); jo.id := (r->>'id')::uuid; c := r->>'clau';
    else c := p_clau; update joc.jugadors set nom = n where id = jo.id; end if;
    update joc.jugadors set pin_hash = joc.empremta(jo.id || ':' || p_pin), pin_lliure = null, errades = 0, bloquejat = null where id = jo.id;
    return json_build_object('id', jo.id, 'clau', c, 'nom', n);
  end if;
  if j.bloquejat > now() then return json_build_object('error', 'pin_bloquejat'); end if;
  if j.pin_hash is null then
    if j.pin_lliure is null or j.pin_lliure < now() then return json_build_object('error', 'nom_sense_pin'); end if;
    if jo.id is null or p_ajunta is not null then update joc.jugadors set pin_hash = joc.empremta(j.id || ':' || p_pin), pin_lliure = null where id = j.id; end if;
  elsif j.pin_hash <> joc.empremta(j.id || ':' || p_pin) then
    update joc.jugadors set errades = case when errades >= 4 then 0 else errades + 1 end, bloquejat = case when errades >= 4 then now() + interval '15 minutes' end where id = j.id;
    return json_build_object('error', case when j.errades >= 4 then 'pin_bloquejat' else 'pin_dolent' end);
  end if;
  if jo.id is not null then
    if p_ajunta is null then return json_build_object('tria', true, 'nom', j.nom); end if;
    if p_ajunta then perform joc.ajunta(jo.id, j.id); elsif jo.pin_hash is null then return json_build_object('error', 'primer_pin'); end if;
  end if;
  update joc.jugadors set errades = 0, bloquejat = null where id = j.id;
  insert into joc.claus (clau_hash, jugador) values (joc.empremta(c), j.id);
  delete from joc.claus where jugador = j.id and clau_hash not in (select clau_hash from joc.claus where jugador = j.id order by creat desc limit 20);
  return json_build_object('id', j.id, 'clau', c, 'nom', j.nom);
end $$;

create or replace function public.carrega_progres(p_id uuid, p_clau text) returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform joc.valida(p_id, p_clau);
  return (select json_build_object('nom', nom, 'pin', pin_hash is not null, 'progres', progres) from joc.jugadors where id = p_id);
end $$;
create or replace function public.desa_progres(p_id uuid, p_clau text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform joc.valida(p_id, p_clau);
  if jsonb_typeof(p) is distinct from 'object' or length(p::text) > 8000 then raise exception 'progres_invalid'; end if;
  update joc.jugadors set progres = p where id = p_id;
end $$;

-- Tauler: si algú oblida el PIN, l'administrador l'esborra i durant 2 dies el primer que posi aquell nom en tria un de nou
create or replace function public.esborra_pin(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform joc.es_admin(); update joc.jugadors set pin_hash = null, pin_lliure = now() + interval '2 days', errades = 0, bloquejat = null where id = p_id; end $$;

revoke execute on function public.entra(text, text, uuid, text, boolean), public.carrega_progres(uuid, text), public.desa_progres(uuid, text, jsonb), public.esborra_pin(uuid) from public, anon;
grant execute on function public.entra(text, text, uuid, text, boolean), public.carrega_progres(uuid, text), public.desa_progres(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.esborra_pin(uuid) to authenticated;
-- el codi d'un sol ús de la versió 23, que el PIN substitueix
drop function if exists public.crea_codi(uuid, text, jsonb); drop function if exists public.usa_codi(text, uuid, text);
drop table if exists joc.codis; drop table if exists joc.errades;

-- ── Fantasmes: la cursa més ràpida de cada jugador a cada fase ──
create table if not exists joc.fantasmes (
  jugador uuid not null references joc.jugadors on delete cascade, fase text not null references joc.fases, partida bigint not null references joc.partides on delete cascade,
  jaqueta text not null, pantalo text not null, gravacio jsonb not null, primary key (jugador, fase));
create index if not exists fantasmes_partida on joc.fantasmes (partida);
alter table joc.fantasmes enable row level security;

-- La gravació s'accepta si quadra amb la partida més ràpida del jugador (durada i metres); la moto, el casc i la marca surten d'aquella partida
create or replace function public.desa_fantasma(p_id uuid, p_clau text, p_fase text, p_gravacio jsonb, p_jaqueta text, p_pantalo text) returns boolean language plpgsql security definer set search_path = '' as $$
declare q joc.partides; n int;
begin
  perform joc.valida(p_id, p_clau);
  if jsonb_typeof(p_gravacio) is distinct from 'array' or length(p_gravacio::text) > 160000 or coalesce(p_jaqueta, '') !~ '^[a-z]{2,12}$' or coalesce(p_pantalo, '') !~ '^[a-z]{2,12}$' then return false; end if;
  select * into q from joc.partides where jugador = p_id and fase = p_fase and arribat order by temps, quan limit 1;
  n := jsonb_array_length(p_gravacio);
  if q.id is null or n < 60 or n % 6 <> 0 or exists (select 1 from jsonb_array_elements(p_gravacio) e where jsonb_typeof(e) <> 'number' or abs(e::text::numeric) > 200000)
    or abs(n / 6 - q.temps * 10) > 6 or abs((p_gravacio->>(n - 6))::numeric / 20 - q.metres) > 20 then return false; end if;
  insert into joc.fantasmes values (p_id, p_fase, q.id, p_jaqueta, p_pantalo, p_gravacio)
  on conflict (jugador, fase) do update set partida = excluded.partida, jaqueta = excluded.jaqueta, pantalo = excluded.pantalo, gravacio = excluded.gravacio;
  return true;
end $$;

-- El rival de cada fase: el més ràpid, o el segon si el més ràpid ets tu (primer = true)
drop function if exists public.fantasmes(uuid);
create or replace function public.fantasmes(p_id uuid default null) returns table (fase text, nom text, temps numeric, punts int, metres int, arribat boolean, partida bigint, pos bigint, primer boolean) language sql stable security definer set search_path = '' as $$
  select distinct on (f.ordre) f.id, j.nom, p.temps, p.punts, p.metres, p.arribat, p.id, r.pos, exists (select 1 from joc.rapids(f.id, '-infinity') m where m.jugador = p_id and m.temps <= r.temps)
  from joc.fases f cross join lateral (select x.*, rank() over (order by x.temps) pos from joc.rapids(f.id, '-infinity') x) r join joc.partides p on p.id = r.partida join joc.jugadors j on j.id = r.jugador
  where r.jugador is distinct from p_id order by f.ordre, r.temps, r.quan
$$;
revoke execute on function public.fantasmes(uuid) from public;
grant execute on function public.fantasmes(uuid) to anon, authenticated;
-- La cursa d'una partida. Si no es va gravar, torna de plantilla la millor gravació de la fase (aprox) i el joc l'ajusta al temps i als metres reals
create or replace function public.fantasma(p_partida bigint) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('partida', p.id, 'fase', p.fase, 'nom', j.nom, 'temps', p.temps, 'punts', p.punts, 'metres', p.metres, 'arribat', p.arribat, 'moto', p.moto, 'casc', p.casc,
    'jaqueta', coalesce(g.jaqueta, 'teva'), 'pantalo', coalesce(g.pantalo, 'teus'), 'aprox', g.partida is null, 'gravacio', coalesce(g.gravacio, (
      select x.gravacio from joc.fantasmes x join joc.partides q on q.id = x.partida where x.fase = p.fase and q.arribat order by q.moto = p.moto desc, abs(q.temps - p.temps) limit 1)))
  from joc.partides p join joc.jugadors j on j.id = p.jugador and not j.ocult left join joc.fantasmes g on g.partida = p.id where p.id = p_partida
$$;
revoke execute on function public.fantasma(bigint) from public;
grant execute on function public.fantasma(bigint) to anon, authenticated;
-- en ajuntar dos jugadors, el bo es queda els fantasmes que no tenia o que són millors
create or replace function joc.ajunta(p_vell uuid, p_bo uuid) returns void language plpgsql set search_path = '' as $$
begin
  delete from joc.fantasmes n using joc.fantasmes v, joc.partides pn, joc.partides pv where n.jugador = p_bo and v.jugador = p_vell and v.fase = n.fase and pn.id = n.partida and pv.id = v.partida and pv.temps < pn.temps;
  update joc.fantasmes v set jugador = p_bo where v.jugador = p_vell and not exists (select 1 from joc.fantasmes n where n.fase = v.fase and n.jugador = p_bo);
  delete from joc.fantasmes where jugador = p_vell;
  update joc.partides set jugador = p_bo where jugador = p_vell;
  update joc.reptes r set auto = false where r.jugador = p_vell and r.auto and exists (select 1 from joc.reptes x where x.jugador = p_bo and x.fase = r.fase and x.auto);
  update joc.reptes set jugador = p_bo where jugador = p_vell;
  delete from joc.respostes n using joc.respostes v where n.jugador = p_bo and v.jugador = p_vell and v.codi = n.codi
    and ((v.arribat and (not n.arribat or v.temps < n.temps)) or (not v.arribat and not n.arribat and v.metres > n.metres));
  update joc.respostes v set jugador = p_bo where v.jugador = p_vell and not exists (select 1 from joc.respostes n where n.codi = v.codi and n.jugador = p_bo);
  delete from joc.jugadors where id = p_vell;
end $$;

revoke execute on function public.desa_fantasma(uuid, text, text, jsonb, text, text) from public;
grant execute on function public.desa_fantasma(uuid, text, text, jsonb, text, text) to anon, authenticated;
-- els fantasmes automàtics de les versions 21 a 24 passen a la taula nova
insert into joc.fantasmes select distinct on (r.jugador, r.fase) r.jugador, r.fase, p.id, r.jaqueta, r.pantalo, r.gravacio from joc.reptes r join joc.partides p on p.jugador = r.jugador and p.fase = r.fase and p.temps = r.temps and p.punts = r.punts where r.auto order by r.jugador, r.fase, p.id
on conflict do nothing;

-- Classificació per temps d'una fase: els 50 més ràpids i, si no hi ets, la teva fila
create or replace function public.ranking_temps(p_fase text, p_dies int default null, p_id uuid default null)
returns table (pos bigint, nom text, valor numeric, moto text, jo boolean) language sql stable security definer set search_path = '' as $$
  with r as (select rank() over (order by m.temps) pos, j.nom, m.temps valor, m.moto, coalesce(j.id = p_id, false) jo, row_number() over (order by m.temps, m.quan) n
    from joc.rapids(p_fase, case when p_dies is null then '-infinity' else now() - make_interval(days => p_dies) end) m join joc.jugadors j on j.id = m.jugador)
  select r.pos, r.nom, r.valor, r.moto, r.jo from r where r.n <= 50 or r.jo order by r.n
$$;
revoke execute on function public.ranking_temps(text, int, uuid) from public;
grant execute on function public.ranking_temps(text, int, uuid) to anon, authenticated;

-- Campionat: punts segons el lloc per temps a cada fase (25, 20, 16... fins al 15è)
create or replace function public.campionat(p_id uuid default null) returns table (pos bigint, nom text, valor numeric, fases bigint, victories bigint, jo boolean) language sql stable security definer set search_path = '' as $$
  with l as (select m.jugador, m.temps, rank() over (partition by f.id order by m.temps) lloc from joc.fases f cross join lateral joc.rapids(f.id, '-infinity') m),
  s as (select l.jugador, sum(coalesce((array[25,20,16,13,11,10,9,8,7,6,5,4,3,2,1])[l.lloc], 0))::numeric v, count(*) n, count(*) filter (where l.lloc = 1) g from l group by l.jugador),
  r as (select rank() over (order by s.v desc, s.g desc) pos, j.nom, s.v, s.n, s.g, coalesce(j.id = p_id, false) jo, row_number() over (order by s.v desc, s.g desc, j.nom) i from s join joc.jugadors j on j.id = s.jugador)
  select r.pos, r.nom, r.v, r.n, r.g, r.jo from r where r.i <= 50 or r.jo order by r.i
$$;
revoke execute on function public.campionat(uuid) from public;
grant execute on function public.campionat(uuid) to anon, authenticated;

-- ── Funcions del tauler (només administradors) ──
create or replace function public.dades(p_dies int default 30) returns json language plpgsql stable security definer set search_path = '' as $$
declare avui date := (now() at time zone 'Europe/Madrid')::date; d0 date; d1 date;
begin
  perform joc.es_admin();
  p_dies := least(365, greatest(1, p_dies)); d0 := avui - p_dies + 1; d1 := d0 - p_dies;
  return (
    with p as (select *, (quan at time zone 'Europe/Madrid')::date dia from joc.partides where quan >= (d1::timestamp at time zone 'Europe/Madrid')),
    a as (select * from p where dia >= d0), b as (select * from p where dia < d0)
    select json_build_object(
      'ara', (select json_build_object('partides', count(*), 'jugadors', count(distinct jugador), 'arribades', count(*) filter (where arribat), 'minuts', coalesce(round(sum(temps) / 60), 0), 'mobil', count(*) filter (where mobil)) from a),
      'abans', (select json_build_object('partides', count(*), 'jugadors', count(distinct jugador), 'arribades', count(*) filter (where arribat), 'minuts', coalesce(round(sum(temps) / 60), 0)) from b),
      'nous', (select count(*) from joc.jugadors where (creat at time zone 'Europe/Madrid')::date >= d0),
      'dies', (select json_agg(json_build_object('dia', x.d, 'partides', (select count(*) from a where dia = x.d)) order by x.d) from (select d0 + g d from generate_series(0, p_dies - 1) g) x),
      'fases', (select json_agg(json_build_object('nom', f.nom, 'partides', (select count(*) from a where fase = f.id), 'arribades', (select count(*) from a where fase = f.id and arribat), 'punts', (select round(avg(punts)) from a where fase = f.id and arribat)) order by f.ordre) from joc.fases f),
      'motius', (select coalesce(json_agg(json_build_object('id', motiu, 'n', n) order by n desc), '[]') from (select motiu, count(*) n from a where motiu is not null and not arribat group by 1) x),
      'motos', (select coalesce(json_agg(json_build_object('id', moto, 'n', n) order by n desc), '[]') from (select moto, count(*) n from a group by 1) x),
      'cascs', (select coalesce(json_agg(json_build_object('id', casc, 'n', n) order by n desc), '[]') from (select casc, count(*) n from a group by 1) x),
      'jugadors', (select coalesce(json_agg(x order by x.darrera desc nulls last), '[]') from (select j.id, j.nom, j.ocult, j.pin_hash is not null pin, j.creat, count(q.id) partides, max(q.quan) darrera, coalesce(max(q.punts), 0) millor from joc.jugadors j left join joc.partides q on q.jugador = j.id group by j.id order by max(q.quan) desc nulls last limit 200) x)
    ));
end $$;

create or replace function public.amaga_jugador(p_id uuid, p_ocult boolean) returns void language plpgsql security definer set search_path = '' as $$
begin perform joc.es_admin(); update joc.jugadors set ocult = p_ocult where id = p_id; end $$;

revoke execute on function public.registra(text), public.canvia_nom(uuid, text, text), public.esborra_jugador(uuid, text), public.desa_partida(uuid, text, jsonb), public.ranking(text, int, uuid), public.dades(int), public.amaga_jugador(uuid, boolean) from public;
grant execute on function public.registra(text), public.canvia_nom(uuid, text, text), public.esborra_jugador(uuid, text), public.desa_partida(uuid, text, jsonb), public.ranking(text, int, uuid) to anon, authenticated;
revoke execute on function public.dades(int), public.amaga_jugador(uuid, boolean) from anon;
grant execute on function public.dades(int), public.amaga_jugador(uuid, boolean) to authenticated;
