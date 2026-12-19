# 관리자 화면(admin.html) 진행 상황

브랜치: `feature/admin-frontend` (develop에서 시작, PR도 develop으로)
디자인 시안: Claude Design "원보틀 관리자 페이지 디자인 시안" (문희원 계정에서만 열림)

## 구조
- `admin.html`: 권한 확인 화면 + 왼쪽 메뉴 + 오른쪽 화면 자리. 손님 사이트 머리글 없이 관리자 전용 모양
- `css/admin-app.css`: 관리자 화면 전체 스타일 (밝은 바탕, 흰 사이드바, 주황 포인트)
- `js/admin-page.js`: 관리자 확인, 로그아웃, 주소 끝(#menu 등)으로 화면 바꾸기
- `js/admin/ui.js`: 같이 쓰는 도구 (el, toast, 팝업, 판매 스위치, 아이콘)
- `js/admin/<화면>.js`: 화면마다 파일 하나. `export async function render(container, { sb, isCurrent })`
- 빌드: `webpack.config.prod.js`가 `js/admin/` 폴더를 통째로 복사

## 먼저 할 일 (운영 DB)
Supabase SQL Editor에서 `db/home-photos.sql`, `db/business-hours.sql`, `db/menu-order.sql` 실행.
안 하면 메뉴 순서 저장, 홈 사진, 영업시간 화면이 오류를 냄.

## 화면별 상태
| 화면 | 주소 | 상태 | 쓰는 DB |
|---|---|---|---|
| 메뉴 관리 + 품절 목록 | `#menu` | ✅ 완료 | menus, menu_variants, categories, rpc save_menu_order |
| 대시보드 (첫 화면) | `#dashboard` | ✅ 완료 (방문자 카드는 안내만) | menus, categories, notices, business_hours, special_days |
| 홈 사진 관리 | `#photos` | ✅ 완료 | home_photos, Storage 버킷 home-photos, rpc save_home_photo_order |
| 공지 관리 | `#notices` | ✅ 완료 | notices |
| 영업시간 | `#hours` | ✅ 완료 | business_hours(UPDATE만), special_days. 저장 뒤 손님 화면은 js/hours.js가 읽음 |
| 문구 관리 | `#texts` | ✅ 완료 | site_texts. 키·이름·원래 문구는 손님 HTML(data-text-key, data-text-label)을 직접 읽어서 만듦 |

기본 화면은 `#dashboard`.

## 메뉴 관리에서 정한 것
- 손님 메뉴판 모양 목록 (이름 ····· 가격). 사이즈별 가격은 "HOT 5,500원 / ICE 5,500원"
- 품절: 이름·가격 흐리게 + 이름 오른쪽 빨간 "품절"
- "순서 바꾸기" 스위치: 켜면 ≡ 끌기(마우스·터치) 또는 ≡에서 위/아래 화살표, 끄면 줄을 누르면 수정 창
- 종류 제목 옆 "+ 메뉴 추가", 수정 창에서 종류 변경 가능 (옮기면 그 종류 맨 아래)
- 지우기 실패(주문 기록 등) 시 품절로 바꾸라고 안내
- 품절 목록 버튼은 빨간색, 열면 "품절된 메뉴"가 먼저

## 시험
DB 응답을 가짜로 넣은 페이지로 Playwright 확인: 메뉴(목록, 수정·종류 이동·사이즈 가격, 순서 바꾸기 키보드·마우스, 품절 스위치), 영업시간(저장 7줄), 공지, 문구, 대시보드, 홈 사진(순서 저장) 화면 그리기. 실제 Supabase로는 아직 안 해 봄.

## 남은 일
- **손님 홈 화면이 home_photos 를 읽게 하기**: 지금 index.html 사진은 아직 고정. 관리자에서 사진을 바꿔도 홈에는 안 보임 (js/app.js 의 슬라이드 만드는 부분을 DB 목록으로 바꿔야 함)
- 대시보드 방문자 차트: 방문자 기록 백엔드 만든 뒤 일/월/년 막대 차트 (디자인 시안 참고)
- 실제 Supabase(관리자 계정)로 전체 화면 한 번씩 눌러 보기

## 남은 백엔드
- 방문자 수 기록 (Supabase 표 + 기록 함수 + 일/월/년 합계 함수) — 아직 없음
- 보안 3가지는 문희원이 나중에 물어보면 다시 설명 (가입 막기 등)
