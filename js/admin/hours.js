// 영업시간 화면 (#hours)
// - 요일별 여는/닫는 시각, "매주 쉬는 날" (business_hours, 7줄 고정이라 UPDATE만)
// - 임시로 쉬거나 시간이 바뀌는 날 추가·삭제 (special_days)
// - 손님 화면(홈, 공지, 오시는 길)은 js/hours.js 가 이 표를 읽어서 보여 줌

import { el, toast, check, confirmDialog } from './ui.js';

const DAYS = [[1, '월요일'], [2, '화요일'], [3, '수요일'], [4, '목요일'], [5, '금요일'], [6, '토요일'], [0, '일요일']];
const TIMES = [];
for (let m = 6 * 60; m <= 24 * 60; m += 30) TIMES.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const label = (t) => {
  const [h, m] = t.split(':').map(Number);
  const ap = h < 12 ? '오전' : '오후';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${ap} ${hh}:${String(m).padStart(2, '0')}`;
};
const hhmm = (t) => (t ? String(t).slice(0, 5) : null);
const todaySeoul = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

let sb;
let root;

export async function render(container, ctx) {
  sb = ctx.sb;
  root = container;
  const [hours, specials] = await Promise.all([
    sb.from('business_hours').select('day_of_week, open_time, close_time'),
    sb.from('special_days').select('day, open_time, close_time, note').gte('day', todaySeoul()).order('day'),
  ]).then((rs) => rs.map((r) => check(r, '영업시간을 불러오')));
  if (!ctx.isCurrent()) return;
  draw(hours, specials);
}

function timeSelect(value, aria) {
  return el('select', { class: 'adm-input', style: 'width:auto;min-width:130px', 'aria-label': aria },
    TIMES.map((t) => el('option', { value: t, text: label(t), selected: t === value })));
}

function draw(hours, specials) {
  const byDay = Object.fromEntries(hours.map((h) => [h.day_of_week, h]));
  const rows = DAYS.map(([d, name]) => {
    const h = byDay[d] || {};
    const open = timeSelect(hhmm(h.open_time) || '11:30', `${name} 여는 시간`);
    const close = timeSelect(hhmm(h.close_time) || '21:00', `${name} 닫는 시간`);
    const off = el('input', { type: 'checkbox', checked: !h.open_time, style: 'width:20px;height:20px' });
    const sync = () => { open.disabled = off.checked; close.disabled = off.checked; };
    off.addEventListener('change', sync);
    sync();
    return { d, name, open, close, off,
      node: el('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:8px 0;border-top:1px solid var(--line-soft)' },
        el('strong', { style: 'min-width:64px', text: name }),
        el('label', { style: 'display:flex;align-items:center;gap:6px' }, el('span', { style: 'color:var(--muted);font-size:14px', text: '여는 시간' }), open),
        el('label', { style: 'display:flex;align-items:center;gap:6px' }, el('span', { style: 'color:var(--muted);font-size:14px', text: '닫는 시간' }), close),
        el('label', { style: 'display:flex;align-items:center;gap:6px' }, off, '매주 쉬는 날')) };
  });

  const saveWeek = async (btn) => {
    for (const r of rows) {
      if (!r.off.checked && r.open.value >= r.close.value) { toast(`${r.name}: 닫는 시간이 여는 시간보다 늦어야 해요.`, { error: true }); return; }
    }
    btn.disabled = true;
    try {
      for (const r of rows) {
        const row = r.off.checked ? { open_time: null, close_time: null } : { open_time: r.open.value, close_time: r.close.value };
        check(await sb.from('business_hours').update(row).eq('day_of_week', r.d), '영업시간을 저장');
      }
      toast('영업시간을 저장했어요. 손님 화면에도 바로 반영돼요.');
    } finally {
      btn.disabled = false;
    }
  };

  const weekCard = el('section', { class: 'adm-card' },
    el('div', { class: 'adm-card__head' }, el('h2', { text: '요일별 영업시간' })),
    el('div', {}, rows.map((r) => r.node)),
    el('div', {}, el('button', { type: 'button', class: 'adm-btn adm-btn--primary', text: '영업시간 저장하기', onClick: (e) => saveWeek(e.currentTarget) })));

  // 임시 휴무·단축 영업
  const date = el('input', { class: 'adm-input', type: 'date', min: todaySeoul(), style: 'width:auto' });
  const note = el('input', { class: 'adm-input', maxLength: 60, placeholder: '예: 크리스마스' });
  let closedAllDay = true;
  const sOpen = timeSelect('11:30', '그날 여는 시간');
  const sClose = timeSelect('17:00', '그날 닫는 시간');
  const timeBox = el('div', { style: 'display:none;gap:10px;flex-wrap:wrap;align-items:center' },
    el('label', { style: 'display:flex;align-items:center;gap:6px' }, '여는 시간', sOpen),
    el('label', { style: 'display:flex;align-items:center;gap:6px' }, '닫는 시간', sClose));
  const radio = (value, text) => el('label', { style: 'display:flex;align-items:center;gap:6px' },
    el('input', { type: 'radio', name: 'sp-kind', value, checked: value === 'closed', style: 'width:18px;height:18px',
      onChange: () => { closedAllDay = value === 'closed'; timeBox.style.display = closedAllDay ? 'none' : 'flex'; } }), text);

  const addSpecial = async (btn) => {
    if (!date.value) { toast('날짜를 골라 주세요.', { error: true }); return; }
    if (!closedAllDay && sOpen.value >= sClose.value) { toast('닫는 시간이 여는 시간보다 늦어야 해요.', { error: true }); return; }
    btn.disabled = true;
    try {
      const row = { day: date.value, note: note.value.trim(), open_time: closedAllDay ? null : sOpen.value, close_time: closedAllDay ? null : sClose.value };
      check(await sb.from('special_days').upsert(row), '날짜를 추가');
      toast('추가했어요.');
      await render(root, { sb, isCurrent: () => true });
    } finally {
      btn.disabled = false;
    }
  };

  const list = specials.length
    ? el('ul', { style: 'list-style:none;margin:0;padding:0' }, specials.map((s) => {
      const [, mm, dd] = s.day.split('-');
      const text = `${Number(mm)}월 ${Number(dd)}일 · ${s.open_time ? `${label(hhmm(s.open_time))} ~ ${label(hhmm(s.close_time))}` : '하루 종일 쉬어요'}${s.note ? ` · ${s.note}` : ''}`;
      return el('li', { class: 'adm-sold-row' }, el('span', { text }),
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm adm-btn--ghost-danger', text: '지우기', onClick: async () => {
          if (!(await confirmDialog('날짜 지우기', `${Number(mm)}월 ${Number(dd)}일을 목록에서 지울까요?`, '지우기', { danger: true }))) return;
          check(await sb.from('special_days').delete().eq('day', s.day), '지우');
          toast('지웠어요.');
          await render(root, { sb, isCurrent: () => true });
        } }));
    }))
    : el('p', { class: 'adm-empty', text: '예정된 날이 아직 없어요.' });

  const specialCard = el('section', { class: 'adm-card' },
    el('div', { class: 'adm-card__head' }, el('h2', { text: '임시로 쉬거나 시간이 바뀌는 날' })),
    el('p', { style: 'margin:0;color:var(--muted);font-size:15px', text: '명절, 개인 사정 등 그날만 다를 때 넣어 주세요. 그날이 지나면 원래 시간으로 돌아가요.' }),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px' },
      el('label', { class: 'adm-field' }, el('span', { text: '날짜' }), date),
      el('label', { class: 'adm-field', style: 'flex:1 1 240px' }, el('span', { text: '손님에게 보일 이유' }), note, el('small', { text: '안 적어도 돼요' }))),
    el('div', { class: 'adm-field' }, el('span', { text: '그날은' }),
      el('div', { style: 'display:flex;gap:18px;flex-wrap:wrap' }, radio('closed', '하루 종일 쉬어요'), radio('short', '시간만 달라요'))),
    timeBox,
    el('div', {}, el('button', { type: 'button', class: 'adm-btn adm-btn--primary', text: '이 날 추가하기', onClick: (e) => addSpecial(e.currentTarget) })),
    list);

  root.replaceChildren(
    el('header', { class: 'adm-head' }, el('div', {}, el('h1', { text: '영업시간' }),
      el('p', { text: '여기서 바꾸면 홈 화면, 공지, 오시는 길의 영업시간이 한꺼번에 바뀌어요.' }))),
    weekCard, specialCard);
}
