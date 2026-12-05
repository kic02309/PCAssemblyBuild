-- v34.29 토요 수당근무 (대체휴무 없는 추가 근무) — 12월 귀속월부터
-- 근무일 수에 넣지 않고 실적만 총량에 더함 · 토요 가산 25%는 유지 · 관리자가 확정/취소
-- 여러 번 실행해도 안전 (if not exists / create or replace / 문자열 치환은 한 번만 적용)

create table if not exists public.sat_pay (
  name    text not null,
  d       date not null,
  by_name text,
  at      timestamptz not null default now(),
  primary key (name, d)
);
alter table public.sat_pay enable row level security;
revoke all on public.sat_pay from anon, authenticated;

-- 관리자 전용 : 목록(후보 + 확정) / 지정 / 취소
create or replace function app.a_satpay(req jsonb) returns jsonb
language plpgsql as $f$
declare a public.users := app.only_admin(req); op text := coalesce(req->>'op', 'list');
        f date; t date; nm text; dt date; u public.users; pcs public.periods;
begin
  if op = 'set' then
    if a.readonly then perform app.fail('보기 전용 계정입니다 (볼 수만 있습니다)'); end if;
    nm := app.norm_name(coalesce(req->>'name', ''));
    begin dt := app.to_date(req->>'date'); exception when others then perform app.fail('날짜 형식 오류'); end;
    if extract(dow from dt)::int <> 6 then perform app.fail('토요일만 수당근무로 지정할 수 있습니다'); end if;
    pcs := app.period_of(dt);
    if pcs.ym is null or pcs.ym < '2026-12' then perform app.fail('2026년 12월 귀속부터 지정할 수 있습니다'); end if;
    select * into u from public.users where name = nm;
    if u.id is null then perform app.fail('가입한 이름이 아닙니다: ' || nm); end if;
    if coalesce(req->>'on', 'true') in ('false', '0') then
      delete from public.sat_pay where name = u.name and d = dt;
      update public.days set sum = sum - 'pay' where user_id = u.id and d = dt and sum ? 'pay';
    else
      insert into public.sat_pay(name, d, by_name, at) values (u.name, dt, a.name, now())
        on conflict (name, d) do update set by_name = excluded.by_name, at = excluded.at;
      update public.days set sum = sum || '{"pay":1}'::jsonb where user_id = u.id and d = dt and sum <> '{}'::jsonb;
    end if;
    return jsonb_build_object('name', u.name, 'date', app.ds(dt), 'on', not (coalesce(req->>'on', 'true') in ('false', '0')));
  end if;
  begin f := app.to_date(req->>'from'); t := app.to_date(req->>'to'); exception when others then perform app.fail('기간 형식 오류'); end;
  if t < f or t - f > 400 then perform app.fail('기간은 400일 이내'); end if;
  return jsonb_build_object(
    'pay', coalesce((select jsonb_agg(jsonb_build_array(s.name, app.ds(s.d), s.by_name, app.ts(s.at)) order by s.d, s.name)
                       from public.sat_pay s where s.d between f and t), '[]'::jsonb),
    -- 후보 : 토요일에 실적을 입력했는데 그날 토요근무 명단에 없고 아직 지정 안 한 사람
    'cand', coalesce((select jsonb_agg(jsonb_build_object('name', uu.name, 'date', app.ds(x.d), 'group', coalesce(nullif(r.grp, ''), uu.grp), 'e2', coalesce((x.sum->>'e2')::numeric, 0)) order by x.d, uu.name)
                        from public.days x join public.users uu on uu.id = x.user_id left join public.roster r on r.name = uu.name
                       where x.d between f and t and extract(dow from x.d)::int = 6 and x.sum <> '{}'::jsonb
                         and (app.period_of(x.d)).ym >= '2026-12'
                         and not exists (select 1 from public.sat_pay s where s.name = uu.name and s.d = x.d)
                         and not exists (select 1 from public.lv_duty l join public.lv_staff st on st.id = l.staff_id where st.name = uu.name and l.d = x.d)
                         and app.ds(x.d) not in (select coalesce(h->>'d', h#>>'{}') from jsonb_array_elements(app.hw_json()) h)), '[]'::jsonb));
end $f$;

-- public.api 연결 + 보기 전용 막기 목록에 satPay 추가 (한 번만)
do $$
declare d text;
begin
  d := pg_get_functiondef('public.api(jsonb)'::regprocedure);
  if d not like '%app.a_satpay%' then
    d := replace(d, E'      when ''attConfirm''      then app.a_attconfirm(req)', E'      when ''attConfirm''      then app.a_attconfirm(req)' || E'\n      when ''satPay''          then app.a_satpay(req)         -- v34.29 : 토요 수당근무');
    execute d;
  end if;
end $$;

-- 저장할 때 수당 표시 유지 (사원이 그날 다시 저장해도 pay 가 지워지지 않게)
do $$
declare d text;
begin
  d := pg_get_functiondef('app.a_saveday(jsonb)'::regprocedure);
  if d not like '%sat_pay%' then
    d := replace(d, E'  return jsonb_build_object(''savedAt'',', E'  if exists (select 1 from public.sat_pay sp where sp.name = t.name and sp.d = dt) then\r\n    update public.days set sum = sum || ''{"pay":1}''::jsonb where user_id = t.id and d = dt and sum <> ''{}''::jsonb;\r\n  end if;\r\n  return jsonb_build_object(''savedAt'',');
    execute d;
  end if;
end $$;

-- 한 달 · 기간 자료에 수당 표시 (원본 doc 으로 계산하는 화면용)
do $$
declare d text;
begin
  d := pg_get_functiondef('app.a_getmonth(jsonb)'::regprocedure);
  if d not like '%''pay''%' then
    d := replace(d, '''doc'', x.doc)', '''doc'', x.doc, ''pay'', coalesce((x.sum->>''pay'') = ''1'', false))');
    execute d;
  end if;
  d := pg_get_functiondef('app.a_getperioddays(jsonb)'::regprocedure);
  if d not like '%''pay''%' then
    d := replace(d, '''doc'', x.doc, ''at''', '''doc'', x.doc, ''pay'', coalesce((x.sum->>''pay'') = ''1'', false), ''at''');
    execute d;
  end if;
end $$;

-- 통계 : 수당근무 날 = 'p' (근무일에 넣지 않고 실적만 더함 · 토요 가산은 유지)
do $$
declare d text;
begin
  d := pg_get_functiondef('app.a_stats(jsonb)'::regprocedure);
  if d not like '%then ''p''%' then
    d := replace(d, E'when extract(dow from dd.d)::int = 6 then ''s''', E'when pr.ym >= ''2026-12'' and extract(dow from dd.d)::int = 6 and (dd.sum->>''pay'') = ''1'' then ''p'' when extract(dow from dd.d)::int = 6 then ''s''');
    execute d;
  end if;
end $$;
