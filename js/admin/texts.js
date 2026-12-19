// 문구 관리 화면 (#texts)
// - 손님 화면 HTML 에서 data-text-key 가 붙은 곳을 찾아서 목록으로 보여 줌 (페이지 파일을 직접 읽어서 원래 문구도 알아냄)
// - 고치면 site_texts 표에 저장 (js/site-content.js 가 손님 화면에서 바꿔 끼움)
// - "처음 글자로 되돌리기" = site_texts 의 그 줄을 지움 → HTML 원래 문구로 보임

import { el, toast, check, confirmDialog } from './ui.js';

const PAGES = [
  ['index.html', '홈 화면'], ['about.html', '소개'], ['notice.html', '공지사항'],
  ['review.html', '리뷰'], ['location.html', '오시는 길'], ['order.html', '주문'],
];

let sb;
let root;

async function readKeys() {
  const seen = new Map();
  await Promise.all(PAGES.map(async ([file, pageName]) => {
    try {
      const res = await fetch(file, { cache: 'no-store' });
      if (!res.ok) return;
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      doc.querySelectorAll('[data-text-key]').forEach((node) => {
        const key = node.dataset.textKey;
        const fallback = node.dataset.textDefault
          ?? ([...node.querySelectorAll('p')].map((p) => p.textContent.trim()).filter(Boolean).join('\n\n') || node.textContent.trim());
        const item = seen.get(key) || { key, label: node.dataset.textLabel || key, fallback, single: 'textSingle' in node.dataset, pages: [] };
        if (!item.pages.includes(pageName)) item.pages.push(pageName);
        seen.set(key, item);
      });
    } catch (err) { /* 못 읽은 페이지는 건너뜀 */ }
  }));
  return [...seen.values()];
}

export async function render(container, ctx) {
  sb = ctx.sb;
  root = container;
  const [items, rows] = await Promise.all([
    readKeys(),
    sb.from('site_texts').select('key, value').then((r) => check(r, '문구를 불러오')),
  ]);
  if (!ctx.isCurrent()) return;
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  draw(items, saved);
}

function draw(items, saved) {
  const shared = items.filter((i) => i.pages.length > 1);
  const groups = [['여러 페이지에 같이 나오는 것', shared],
    ...PAGES.map(([, name]) => [name, items.filter((i) => i.pages.length === 1 && i.pages[0] === name)])].filter(([, list]) => list.length);

  const rowFor = (item) => {
    const current = saved[item.key] ?? item.fallback;
    const box = el('div', { style: 'display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--line-soft)' });
    const show = () => {
      box.replaceChildren(el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px' },
        el('div', { style: 'min-width:0' },
          el('small', { style: 'display:block;color:var(--muted);font-size:13px', text: item.label + (saved[item.key] != null ? ' · 바꾼 문구' : '') }),
          el('strong', { style: 'display:block;white-space:pre-line;overflow-wrap:anywhere', text: current })),
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm', text: '수정', onClick: editMode })));
    };
    const editMode = () => {
      const input = item.single
        ? el('input', { class: 'adm-input', value: current })
        : el('textarea', { class: 'adm-input', value: current });
      box.style.background = 'var(--amber-bg)';
      box.style.padding = '12px';
      box.style.borderRadius = '12px';
      box.replaceChildren(
        el('label', { class: 'adm-field' }, el('span', { text: `${item.label} (수정 중)` }), input,
          el('small', { text: `${item.pages.join(', ')}에 같이 바뀌어요.` })),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center' },
          el('button', { type: 'button', class: 'adm-btn adm-btn--primary', text: '저장하기', onClick: async () => {
            const v = input.value.trim();
            if (!v) { toast('비워 둘 수는 없어요. 원래대로 하려면 "처음 글자로 되돌리기"를 눌러 주세요.', { error: true }); return; }
            check(await sb.from('site_texts').upsert({ key: item.key, value: v }), '문구를 저장');
            toast('저장했어요. 손님 화면에도 바로 반영돼요.');
            render(root, { sb, isCurrent: () => true });
          } }),
          el('button', { type: 'button', class: 'adm-btn', text: '취소', onClick: () => render(root, { sb, isCurrent: () => true }) }),
          saved[item.key] != null ? el('button', { type: 'button', class: 'adm-link-danger', text: '처음 글자로 되돌리기', onClick: async () => {
            if (!(await confirmDialog('처음 글자로', `"${item.label}"을(를) 처음 글자로 되돌릴까요?`, '되돌리기'))) return;
            check(await sb.from('site_texts').delete().eq('key', item.key), '되돌리');
            toast('처음 글자로 되돌렸어요.');
            render(root, { sb, isCurrent: () => true });
          } }) : null));
      input.focus();
    };
    show();
    return box;
  };

  root.replaceChildren(
    el('header', { class: 'adm-head' }, el('div', {}, el('h1', { text: '문구 관리' }),
      el('p', { text: '손님 화면에 나오는 글자를 페이지별로 모았어요. 바꿀 줄의 "수정"을 눌러 주세요.' }))),
    ...groups.map(([name, list]) => el('section', { class: 'adm-card', style: 'gap:0' },
      el('div', { class: 'adm-card__head', style: 'margin-bottom:6px' }, el('h2', { text: name })),
      list.map(rowFor))),
  );
}
