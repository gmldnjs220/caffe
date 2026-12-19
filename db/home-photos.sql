-- 홈 사진 관리: 홈 화면 맨 위에 넘어가는 사진을 관리자 화면에서 추가·삭제·순서 변경
-- 이미 schema.sql, admin-edit.sql 을 실행한 Supabase에 실행. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 Run
--
-- 이 파일이 하는 일
-- 1) 사진 파일을 올릴 Storage 버킷(home-photos)을 만듦. 누구나 볼 수 있고, 올리기·지우기는 관리자만
-- 2) 홈 사진 목록과 순서를 저장하는 테이블(home_photos)을 만듦
-- 3) 지금 index.html 에 있는 사진 9장을 처음 한 번만 목록에 넣음
--    (기존 사진은 사이트의 img/main 파일을 그대로 가리켜서 따로 올릴 필요 없음)
-- 4) 순서 바꾸기를 한 번에 저장하는 함수(save_home_photo_order)를 만듦

-- =========================================================
-- 1. 사진 파일 저장소 (Storage 버킷)
--    public = true: 사진 주소를 아는 사람은 누구나 볼 수 있음 (홈 화면에 보여야 하니까)
--    한 장에 최대 5MB, jpg/png/webp만
-- =========================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('home-photos', 'home-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "홈 사진 올리기" ON storage.objects;
DROP POLICY IF EXISTS "홈 사진 바꾸기" ON storage.objects;
DROP POLICY IF EXISTS "홈 사진 지우기" ON storage.objects;
CREATE POLICY "홈 사진 올리기" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'home-photos' AND public.is_admin());
CREATE POLICY "홈 사진 바꾸기" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'home-photos' AND public.is_admin())
  WITH CHECK (bucket_id = 'home-photos' AND public.is_admin());
CREATE POLICY "홈 사진 지우기" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'home-photos' AND public.is_admin());

-- =========================================================
-- 2. 홈 사진 목록
--    image_url    : 사진 주소. 기존 사진은 'img/main/hero-03.webp' 같은 사이트 안 경로,
--                   새로 올린 사진은 Storage 공개 주소
--    storage_path : Storage에 올린 사진이면 그 파일 경로 (지울 때 파일도 같이 지우려고). 기존 사진은 NULL
--    focus        : 사진을 잘라 보여 줄 때 기준점 (CSS object-position, 예: '50% 45%')
--    sort_order   : 작은 숫자부터 먼저 보임
-- =========================================================
CREATE TABLE IF NOT EXISTS public.home_photos (
  id           SERIAL PRIMARY KEY,
  image_url    TEXT NOT NULL,
  storage_path TEXT,
  alt          VARCHAR(120) NOT NULL DEFAULT '',
  focus        VARCHAR(20) NOT NULL DEFAULT '50% 50%',
  sort_order   INT NOT NULL DEFAULT 0,
  created_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS home_photos_sort_idx ON public.home_photos (sort_order, id);

-- 처음 한 번만: 지금 index.html 의 순서 그대로 (hero-02, hero-09 는 지금도 안 쓰고 있어서 뺌)
INSERT INTO public.home_photos (image_url, alt, focus, sort_order)
SELECT t.image_url, t.alt, t.focus, t.sort_order
  FROM (VALUES
    ('img/main/hero-03.webp', '통창과 원목 테이블이 있는 홀',              '50% 50%', 1),
    ('img/main/hero-01.webp', '통창 너머로 벚꽃이 보이는 카페 내부',        '50% 45%', 2),
    ('img/main/hero-04.webp', '빔프로젝터 영상이 비치는 벽 앞의 팔레트 테이블', '50% 55%', 3),
    ('img/main/hero-05.webp', '전구 조명이 켜진 밤의 잔디 테라스',          '50% 60%', 4),
    ('img/main/hero-06.webp', '벚꽃이 핀 나무와 테라스 난간',               '50% 45%', 5),
    ('img/main/hero-07.webp', '벚꽃이 늘어선 카페 옆 산책로',               '50% 50%', 6),
    ('img/main/hero-08.webp', '벚꽃이 내려다보이는 테라스 좌석',            '50% 50%', 7),
    ('img/main/hero-10.webp', '초록 나무가 보이는 테라스의 흰 의자',        '50% 55%', 8),
    ('img/main/hero-11.webp', '테라스 지붕 너머로 보이는 저녁 하늘',        '50% 60%', 9)
  ) AS t(image_url, alt, focus, sort_order)
 WHERE NOT EXISTS (SELECT 1 FROM public.home_photos);

DROP TRIGGER IF EXISTS trg_home_photos_touch ON public.home_photos;
CREATE TRIGGER trg_home_photos_touch BEFORE UPDATE ON public.home_photos
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 보안 규칙: 읽기는 누구나, 추가·수정·삭제는 관리자만
ALTER TABLE public.home_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "누구나 읽기" ON public.home_photos;
DROP POLICY IF EXISTS "관리자 수정" ON public.home_photos;
CREATE POLICY "누구나 읽기" ON public.home_photos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "관리자 수정" ON public.home_photos FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON public.home_photos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.home_photos TO authenticated;
GRANT USAGE ON SEQUENCE public.home_photos_id_seq TO authenticated;

-- =========================================================
-- 3. 순서 바꾸기 저장: 관리자 화면에서 끌어서 바꾼 순서를 한 번에 저장
--    사용법: supabase.rpc('save_home_photo_order', { p_ids: [3, 1, 2, ...] })
--    배열에 적힌 순서대로 1, 2, 3 ... 번이 됨
-- =========================================================
CREATE OR REPLACE FUNCTION public.save_home_photo_order(p_ids INT[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_photo_count BIGINT;
  v_updated BIGINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION '관리자만 순서를 바꿀 수 있어요' USING ERRCODE = '42501';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) <> (
    SELECT count(DISTINCT ids.id) FROM unnest(p_ids) AS ids(id)
  ) THEN
    RAISE EXCEPTION '사진 목록에 중복되거나 비어 있는 번호가 있어요' USING ERRCODE = '22023';
  END IF;

  -- 목록을 검증하는 동안 다른 사진 추가·삭제·순서 변경을 기다리게 함.
  LOCK TABLE public.home_photos IN SHARE ROW EXCLUSIVE MODE;
  SELECT count(*) INTO v_photo_count FROM public.home_photos;
  IF cardinality(p_ids) <> v_photo_count THEN
    RAISE EXCEPTION '사진 목록이 바뀌었어요. 새로고침 후 다시 해 주세요' USING ERRCODE = '22023';
  END IF;

  UPDATE public.home_photos AS p
     SET sort_order = o.pos
    FROM unnest(p_ids) WITH ORDINALITY AS o(id, pos)
   WHERE p.id = o.id;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> v_photo_count THEN
    RAISE EXCEPTION '없는 사진이 들어 있어요. 새로고침 후 다시 해 주세요' USING ERRCODE = '22023';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.save_home_photo_order(INT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_home_photo_order(INT[]) TO authenticated;
