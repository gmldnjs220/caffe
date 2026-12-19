-- 영업시간: 요일별 영업시간과 임시 휴무·단축 영업 날짜를 DB에 저장 (원래는 js/hours.js 에 직접 적혀 있었음)
-- 이미 schema.sql, admin-edit.sql 을 실행한 Supabase에 실행. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 Run
--
-- 표 두 개
-- 1) business_hours : 요일마다 한 줄, 딱 7줄. 여는 시각·닫는 시각. 둘 다 비우면 그 요일은 정기 휴무
-- 2) special_days   : 임시 휴무나 그날만 시간이 다른 날. 날짜마다 한 줄. 시각을 비우면 그날 휴무
-- 읽기는 누구나, 수정은 관리자만. 홈·공지·오시는 길 화면은 js/hours.js 가 이 표를 읽어서 그림
-- (DB에 연결하지 못하면 js/hours.js 에 적힌 기본값으로 보여요)

-- =========================================================
-- 1. 요일별 영업시간
--    day_of_week: 0=일 1=월 2=화 3=수 4=목 5=금 6=토 (자바스크립트 getDay() 와 같은 번호)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.business_hours (
  day_of_week SMALLINT PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6),
  open_time   TIME,
  close_time  TIME,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT business_hours_both_or_none CHECK ((open_time IS NULL) = (close_time IS NULL)),
  CONSTRAINT business_hours_order CHECK (open_time IS NULL OR open_time < close_time)
);

-- 처음 한 번만: 지금 js/hours.js 에 있는 값
INSERT INTO public.business_hours (day_of_week, open_time, close_time) VALUES
  (0, '11:00', '19:30'),
  (1, '11:30', '21:00'),
  (2, '11:30', '18:00'),
  (3, '11:30', '21:00'),
  (4, '11:30', '21:00'),
  (5, '11:30', '18:00'),
  (6, '11:00', '19:30')
ON CONFLICT (day_of_week) DO NOTHING;

-- =========================================================
-- 2. 임시 휴무·단축 영업 (지난 날짜는 화면에 안 나오니 그대로 둬도 괜찮아요)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.special_days (
  day        DATE PRIMARY KEY,
  open_time  TIME,
  close_time TIME,
  note       VARCHAR(60) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT special_days_both_or_none CHECK ((open_time IS NULL) = (close_time IS NULL)),
  CONSTRAINT special_days_order CHECK (open_time IS NULL OR open_time < close_time)
);

DROP TRIGGER IF EXISTS trg_business_hours_touch ON public.business_hours;
CREATE TRIGGER trg_business_hours_touch BEFORE UPDATE ON public.business_hours
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_special_days_touch ON public.special_days;
CREATE TRIGGER trg_special_days_touch BEFORE UPDATE ON public.special_days
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- 3. 보안 규칙: 읽기는 누구나, 수정은 관리자만
--    요일 표는 7줄 고정이라 관리자도 고치기(UPDATE)만 가능, 추가·삭제는 안 됨
-- =========================================================
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_days   ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "누구나 읽기" ON public.business_hours;
DROP POLICY IF EXISTS "관리자 수정" ON public.business_hours;
CREATE POLICY "누구나 읽기" ON public.business_hours FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "관리자 수정" ON public.business_hours FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "누구나 읽기" ON public.special_days;
DROP POLICY IF EXISTS "관리자 수정" ON public.special_days;
CREATE POLICY "누구나 읽기" ON public.special_days FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "관리자 수정" ON public.special_days FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON public.business_hours, public.special_days TO anon, authenticated;
GRANT UPDATE ON public.business_hours TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.special_days TO authenticated;
