// 대시보드 (#dashboard, 첫 화면)
// - 위: 지금 가게 상태, 품절 메뉴 수, 전체 메뉴 수, 공개 중인 공지 수
// - 1줄: 사이트 방문자(방문자 기록 표가 아직 없어서 안내만) + 이번 주 영업시간 (같은 높이)
// - 2줄: 최근 공지 최대 2개 + 지금 품절된 메뉴(스위치로 바로 판매 중) (같은 높이)

import { el, toast, check, saleSwitch } from './ui.js';

const DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const hhmm = (t) => (t ? String(t).slice(0, 5) : null);

function seoulNow() {
  const parts = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(new Date()).forEach((p) => { parts[p.type] = p.value; });
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return { date, dow, month: Number(parts.month), day: Number(parts.day), time: `${parts.hour}:${parts.minute}` };
}

export async function render(container, ctx) {
  const { sb } = ctx;
  const now = seoulNow();
  const results = await Promise.all([
    sb.from('menus').select('id, name, category_id, is_available'),
    sb.from('categories').select('id, name_ko'),
    sb.from('notices').select('id, title, posted_on, is_published').order('posted_on', { ascending: false }).order('id', { ascending: false }),
    sb.from('business_hours').select('day_of_week, open_time, close_time'),
    sb.from('special_days').select('day, open_time, close_time, note').gte('day', now.date).order('day').limit(3),
  ]);
  const [menus, cats, notices] = results.slice(0, 3).map((r) => check(r, '대시보드를 불러오'));
  // 영업시간 표가 아직 없으면(SQL 실행 전) 그 카드만 안내
  const hours = results[3].error ? null : results[3].data;
  const specials = results[4].error ? [] : results[4].data;
  if (!ctx.isCurrent()) return;

  const catName = Object.fromEntries(cats.map((c) => [c.id, c.name_ko]));
  const sold = menus.filter((m) => !m.is_available);
  const published = notices.filter((n) => n.is_published);
  const byDay = Object.fromEntries((hours || []).map((h) => [h.day_of_week, h]));
  const todaySpecial = specials.find((s) => s.day === now.date);
  const today = todaySpecial || byDay[now.dow];
  const openNow = today?.open_time && now.time >= hhmm(today.open_time) && now.time < hhmm(today.close_time);

  const tile = (href, label, value, sub, tone) => el('a', { href, class: 'adm-card', style: `text-decoration:none;color:inherit;gap:4px;${tone === 'green' ? 'background:#E3F3EA;border-color:#BFE0CC' : tone === 'red' ? 'background:#FDEBE7;border-color:#F1C3B9' : ''}` },
    el('span', { style: 'font-size:15px;color:var(--muted)', text: `${label} ›` }),
    el('strong', { style: `font-size:30px;line-height:1.2;color:${tone === 'green' ? '#17603C' : tone === 'red' ? '#9E2A16' : 'var(--ink)'}`, text: value }),
    el('span', { style: 'font-size:14px;color:var(--muted)', text: sub }));

  const tiles = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px' },
    hours
      ? tile('#hours', '지금 가게', openNow ? '영업 중' : '영업 전/후', today?.open_time ? `오늘 ${hhmm(today.open_time)} ~ ${hhmm(today.close_time)}` : '오늘은 쉬는 날', openNow ? 'green' : '')
      : tile('#hours', '지금 가게', '-', '영업시간 표가 아직 없어요'),
    tile('#menu', '품절 메뉴', `${sold.length}개`, '눌러서 메뉴 관리로', sold.length ? 'red' : ''),
    tile('#menu', '전체 메뉴', `${menus.length}개`, `${cats.length}가지 종류`),
    tile('#notices', '공개 중인 공지', `${published.length}개`, published[0] ? `마지막 공지 ${Number(published[0].posted_on.slice(5, 7))}월 ${Number(published[0].posted_on.slice(8))}일` : '공지 없음'));

  const card = (title, href, link, ...body) => el('section', { class: 'adm-card', style: 'flex:1 1 320px' },
    el('div', { class: 'adm-card__head' }, el('h2', { text: title }), href ? el('a', { href, style: 'font-weight:700;font-size:15px', text: link }) : null), ...body);

  const visitors = el('section', { class: 'adm-card', style: 'flex:1.6 1 480px' },
    el('div', { class: 'adm-card__head' }, el('h2', { text: '사이트 방문자' })),
    el('p', { class: 'adm-empty', style: 'flex:1', text: '방문자 수 기록은 아직 준비 중이에요. 기록 기능을 만들면 여기에 일/월/년 차트가 나와요.' }));

  const hoursCard = card('이번 주 영업시간', '#hours', '영업시간 바꾸기',
    hours
      ? el('ul', { style: 'list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px' }, WEEK.map((d) => {
        const h = byDay[d];
        const isToday = d === now.dow;
        return el('li', { style: `display:flex;justify-content:space-between;padding:5px 10px;border-radius:8px;${isToday ? 'background:var(--amber-bg);color:#7A3608;font-weight:700' : ''}` },
          el('span', { text: `${DAY_KO[d]}요일${isToday ? ' (오늘)' : ''}` }),
          el('span', { style: isToday ? '' : 'color:var(--muted)', text: h?.open_time ? `${hhmm(h.open_time)} ~ ${hhmm(h.close_time)}` : '쉬는 날' }));
      }))
      : el('p', { class: 'adm-empty', text: 'Supabase에서 db/business-hours.sql 을 실행하면 보여요.' }),
    el('p', { style: 'margin:auto 0 0;padding:10px 12px;background:#F7F5F1;border-radius:10px;font-size:15px;color:var(--muted)',
      text: `다가오는 임시 휴무: ${specials.length ? specials.map((s) => `${Number(s.day.slice(5, 7))}/${Number(s.day.slice(8))}${s.note ? ` ${s.note}` : ''}`).join(', ') : '없음'}` }));

  const noticeCard = card('최근 공지', '#notices', '공지 관리',
    ...(notices.slice(0, 2).map((n) => el('div', { style: 'display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--line-soft);border-radius:12px' },
      el('span', { style: 'font-size:14px;color:var(--muted)' },
        el('span', { style: `font-weight:700;color:${n.is_published ? '#17603C' : 'var(--muted)'}`, text: n.is_published ? '보이는 중' : '숨겨 둠' }),
        ` · ${Number(n.posted_on.slice(5, 7))}월 ${Number(n.posted_on.slice(8))}일`),
      el('strong', { text: n.title })))),
    notices.length ? null : el('p', { class: 'adm-empty', text: '아직 공지가 없어요.' }),
    el('p', { style: 'margin:auto 0 0;font-size:14px;color:var(--muted)', text: '최근 공지는 두 개까지 보여요.' }));

  const soldCard = card('지금 품절된 메뉴', '#menu', '메뉴 관리로',
    sold.length
      ? el('div', {}, sold.map((m) => {
        const sw = saleSwitch(false, async (v) => {
          sw.setOn(v);
          const res = await ctx.sb.from('menus').update({ is_available: v }).eq('id', m.id);
          if (res.error) { sw.setOn(!v); check(res, '판매 상태를 저장'); return; }
          toast(v ? `${m.name}: 판매 중` : `${m.name}: 품절`);
        }, `${m.name} 판매 상태`);
        return el('div', { class: 'adm-sold-row' }, el('span', {}, el('strong', { text: m.name }), el('small', { text: catName[m.category_id] || '' })), sw);
      }))
      : el('p', { class: 'adm-empty', text: '품절된 메뉴가 없어요. 모두 판매 중이에요.' }),
    sold.length ? el('p', { style: 'margin:auto 0 0;font-size:14px;color:var(--muted)', text: '다시 들어온 메뉴는 스위치를 눌러 판매 중으로 바꿔 주세요.' }) : null);

  container.replaceChildren(
    el('header', { class: 'adm-head' }, el('div', {},
      el('p', { style: 'margin:0', text: `${now.month}월 ${now.day}일 ${DAY_KO[now.dow]}요일` }),
      el('h1', { text: '대시보드' }))),
    tiles,
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px;align-items:stretch' }, visitors, hoursCard),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px;align-items:stretch' }, noticeCard, soldCard));
}
