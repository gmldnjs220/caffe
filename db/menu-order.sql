-- 메뉴 순서 바꾸기를 한 번에 저장하는 함수
-- 이미 schema.sql, admin-edit.sql 을 실행한 Supabase에 실행. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 Run
--
-- 왜 필요한가요?
--   메뉴 하나를 끌어서 옮기면 그 종류 안의 여러 메뉴 순서 번호가 같이 바뀌어요.
--   메뉴마다 따로 저장하면 중간에 인터넷이 끊겼을 때 번호가 겹쳐서 순서가 꼬일 수 있어요.
--   이 함수들은 한 번에 저장하고, 하나라도 실패하면 아무것도 바꾸지 않아요.
--
-- 1) save_menu_order(종류 id, 메뉴 id 배열)
--    그 종류 안의 메뉴를 배열 순서대로 1, 2, 3 ... 번으로 저장.
--    배열에 다른 종류의 메뉴가 들어 있으면 그 메뉴를 이 종류로 옮김 (종류 바꾸기도 이걸로)
--    사용법: supabase.rpc('save_menu_order', { p_category_id: 'coffee', p_menu_ids: [3, 1, 2] })
-- 2) save_category_order(종류 id 배열)
--    종류(커피, 라떼 ...) 자체의 순서를 저장
--    사용법: supabase.rpc('save_category_order', { p_category_ids: ['latte', 'coffee', ...] })
-- 둘 다 관리자만 쓸 수 있어요.

CREATE OR REPLACE FUNCTION public.save_menu_order(p_category_id VARCHAR, p_menu_ids INT[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_found INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION '관리자만 순서를 바꿀 수 있어요' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.categories WHERE id = p_category_id) THEN
    RAISE EXCEPTION '없는 종류예요: %', p_category_id USING ERRCODE = '22023';
  END IF;
  IF p_menu_ids IS NULL OR cardinality(p_menu_ids) = 0 THEN
    RETURN;
  END IF;
  IF cardinality(p_menu_ids) <> (SELECT count(DISTINCT x) FROM unnest(p_menu_ids) AS x) THEN
    RAISE EXCEPTION '같은 메뉴가 두 번 들어 있어요' USING ERRCODE = '22023';
  END IF;

  UPDATE public.menus AS m
     SET category_id = p_category_id,
         sort_order  = o.pos
    FROM unnest(p_menu_ids) WITH ORDINALITY AS o(id, pos)
   WHERE m.id = o.id;
  GET DIAGNOSTICS v_found = ROW_COUNT;

  -- 없는 메뉴 번호가 섞여 있으면 전부 되돌림
  IF v_found <> cardinality(p_menu_ids) THEN
    RAISE EXCEPTION '없는 메뉴가 들어 있어요. 새로고침 후 다시 해 주세요' USING ERRCODE = '22023';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_category_order(p_category_ids VARCHAR[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_found INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION '관리자만 순서를 바꿀 수 있어요' USING ERRCODE = '42501';
  END IF;
  IF p_category_ids IS NULL OR cardinality(p_category_ids) = 0 THEN
    RETURN;
  END IF;

  UPDATE public.categories AS c
     SET sort_order = o.pos
    FROM unnest(p_category_ids) WITH ORDINALITY AS o(id, pos)
   WHERE c.id = o.id;
  GET DIAGNOSTICS v_found = ROW_COUNT;

  IF v_found <> cardinality(p_category_ids) THEN
    RAISE EXCEPTION '없는 종류가 들어 있어요. 새로고침 후 다시 해 주세요' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_menu_order(VARCHAR, INT[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_category_order(VARCHAR[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_menu_order(VARCHAR, INT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_category_order(VARCHAR[]) TO authenticated;

-- 함수는 SECURITY INVOKER 라서 부른 사람 권한으로 고쳐요.
-- 메뉴·종류의 UPDATE 권한은 admin-edit.sql 에서 이미 열었고, 실제로 고칠 수 있는 사람은 "관리자 수정" 정책이 정함
GRANT UPDATE ON public.menus, public.categories TO authenticated;
