-- 난초밭의 파수꾼: 함께 마을 저장소 (Supabase SQL Editor에 통째로 붙여 넣고 Run)
-- 마을 하나 = 마을 열쇠 하나. 열쇠를 아는 기기만 그 마을을 읽고 쓸 수 있어요.
-- 표는 공개 키(anon)로 직접 열 수 없고, 아래 두 함수로만 열쇠를 대고 읽고 씁니다.

create table if not exists public.nancho_villages (
  village_key text not null check (char_length(village_key) between 16 and 80),
  doc         text not null check (char_length(doc) <= 80),
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (village_key, doc)
);

alter table public.nancho_villages enable row level security;
-- 정책을 하나도 두지 않아서, 공개 키로는 표를 직접 읽거나 쓸 수 없어요.
revoke all on public.nancho_villages from anon, authenticated;

create or replace function public.get_village(p_key text, p_doc text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select value from public.nancho_villages where village_key = p_key and doc = p_doc;
$$;

create or replace function public.put_village(p_key text, p_doc text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_key is null or char_length(p_key) < 16 then
    raise exception '마을 열쇠가 너무 짧아요';
  end if;
  if pg_column_size(p_value) > 4000000 then
    raise exception '저장이 너무 커요';
  end if;
  -- 낯선 사람이 마을을 마구 만들지 못하게, 마을은 열쇠 다섯 개까지만 생겨요
  if not exists (select 1 from public.nancho_villages where village_key = p_key)
     and (select count(distinct village_key) from public.nancho_villages) >= 5 then
    raise exception '새 마을을 더 만들 수 없어요';
  end if;
  insert into public.nancho_villages (village_key, doc, value, updated_at)
  values (p_key, p_doc, p_value, now())
  on conflict (village_key, doc) do update set value = excluded.value, updated_at = now();
end;
$$;

revoke all on function public.get_village(text, text) from public;
revoke all on function public.put_village(text, text, jsonb) from public;
grant execute on function public.get_village(text, text) to anon;
grant execute on function public.put_village(text, text, jsonb) to anon;
