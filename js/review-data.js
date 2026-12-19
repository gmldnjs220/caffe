// 원보틀 리뷰 데이터 (네이버 플레이스 리뷰를 골라서 옮겨 적는 파일)
//
// 예시 리뷰는 2026-12-19에 모두 지웠어요. 실제 네이버 리뷰를 옮겨 적을 때 아래 방법대로 채워 주세요.
//
// 실제 리뷰로 바꾸는 방법
// 1) 네이버 지도에서 원보틀 → 리뷰 탭을 열어요
// 2) REVIEW_SUMMARY: 방문자 리뷰 수, 블로그 리뷰 수를 적어요
// 3) REVIEW_KEYWORDS: "이런 점이 좋았어요"에 나오는 문구와 숫자를 위에서부터 적어요
// 4) REVIEWS: 보여 주고 싶은 리뷰를 골라 옮겨 적어요
//    - author: 네이버에 보이는 닉네임 그대로(가려진 글자 포함). 본명이나 연락처는 적지 않아요
//    - visited: 방문 날짜 ('2026-11-02' 형식)
//    - tags: 그 리뷰에 붙은 키워드 (없으면 빈 배열 [])
//    - menu: 리뷰에 적힌 메뉴가 있으면 (없으면 지워도 돼요)
// 5) REVIEW_SOURCE.updated를 옮겨 적은 날짜로 바꿔요

const REVIEW_SAMPLE = false;

const REVIEW_SOURCE = {
  name: '네이버 플레이스',
  url: 'https://naver.me/Fw7P3RqZ',   // 네이버 지도의 원보틀 페이지 (오시는 길, 홈 사이드바와 같은 주소)
  updated: '2026-11-23',              // 리뷰를 옮겨 적은 날짜
};

const REVIEW_SUMMARY = {
  visitor: 0,   // 방문자 리뷰 수
  blog: 0,      // 블로그 리뷰 수
};

const REVIEW_KEYWORDS = [];

const REVIEWS = [];
