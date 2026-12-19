// 메뉴 관리 화면 (#menu)
// - 손님 메뉴판처럼 종류별 목록 (이름 ····· 가격). 품절이면 흐리게 + 빨간 "품절"
// - "순서 바꾸기" 스위치: 켜면 ≡ 를 끌어서 순서 변경 (db/menu-order.sql 의 save_menu_order), 끄면 누르면 수정 창
// - 수정 창: 종류, 이름, 가격(사이즈별 가격), 설명, 판매 상태, 지우기
// - "품절 목록": 품절된 메뉴 먼저 보여 주고 스위치로 바로 판매 중/품절 바꾸기

import { el, won, toast, check, openDialog, confirmDialog, saleSwitch, ICON_SEARCH, ICON_HANDLE } from './ui.js';

let sb;
let data = { categories: [], menus: [], variants: [] };
const state = { mode: 'list', cat: 'all', q: '', reorder: false, soldFilter: 'off' };
let root;

export async function render(container, ctx) {
  sb = ctx.sb;
  root = container;
  await load();
  if (!ctx.isCurrent()) return;
  draw();
}

async function load() {
  const [cats, groups, menus, variants] = await Promise.all([
    sb.from('categories').select('id, group_id, name_ko, sort_order'),
    sb.from('menu_groups').select('id, sort_order'),
    sb.from('menus').select('id, category_id, name, description, price, is_available, sort_order'),
    sb.from('menu_variants').select('id, menu_id, label, price, sort_order'),
  ]).then((rs) => rs.map((r) => check(r, '메뉴를 불러오')));
  const gOrder = Object.fromEntries(groups.map((g) => [g.id, g.sort_order]));
  data = {
    categories: cats.sort((a, b) => (gOrder[a.group_id] ?? 0) - (gOrder[b.group_id] ?? 0) || a.sort_order - b.sort_order),
    menus: menus.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
    variants: variants.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
  };
}

const variantsOf = (id) => data.variants.filter((v) => v.menu_id === id);
const catName = (id) => data.categories.find((c) => c.id === id)?.name_ko || '';
function priceText(m) {
  const vs = variantsOf(m.id);
  if (!vs.length) return won(m.price);
  if (vs.length === 1) return won(vs[0].price);
  return vs.map((v) => `${v.label} ${won(v.price)}`).join(' / ');
}

/* ---------- 그리기 ---------- */

function draw() {
  const scrollY = window.scrollY;
  root.replaceChildren(...(state.mode === 'sold' ? drawSold() : drawList()));
  window.scrollTo(0, scrollY);
}

function drawList() {
  const soldCount = data.menus.filter((m) => !m.is_available).length;
  const head = el('header', { class: 'adm-head' },
    el('div', {}, el('h1', { text: '메뉴 관리' }), el('p', { text: '품절은 오른쪽 위 "품절 목록"에서 한 번에 켜고 꺼요.' })),
    el('div', { class: 'adm-head__actions' },
      el('button', { type: 'button', class: 'adm-btn adm-btn--danger', onClick: () => { state.mode = 'sold'; state.soldFilter = 'off'; draw(); } },
        '품절 목록', el('span', { class: 'adm-count', text: String(soldCount) })),
      el('button', { type: 'button', class: 'adm-btn adm-btn--dark', text: '+ 새 메뉴 추가', onClick: () => editMenu(null, state.cat !== 'all' ? state.cat : data.categories[0]?.id) })));

  const search = el('label', { class: 'adm-search' },
    el('span', { html: ICON_SEARCH }),
    el('input', { class: 'adm-input', type: 'search', placeholder: '메뉴 이름으로 찾기 (예: 라떼)', value: state.q, 'aria-label': '메뉴 이름으로 찾기',
      onInput: (e) => { state.q = e.target.value; redrawLists(); } }));

  const tabs = el('div', { class: 'adm-tabs', role: 'group', 'aria-label': '종류' },
    [{ id: 'all', name_ko: '전체 보기' }, ...data.categories].map((c) => el('button', {
      type: 'button', class: 'adm-tab', 'aria-pressed': String(state.cat === c.id), text: c.name_ko,
      onClick: () => { state.cat = c.id; draw(); },
    })));

  const reorderSwitch = el('button', { type: 'button', role: 'switch', class: 'adm-switch', 'aria-checked': String(state.reorder),
    onClick: () => { state.reorder = !state.reorder; draw(); } },
  el('span', { html: ICON_HANDLE }), '순서 바꾸기', el('span', { class: 'adm-switch__track', 'aria-hidden': 'true' }));

  const note = state.reorder
    ? el('p', { class: 'adm-note adm-note--amber', text: '순서 바꾸기 중이에요. 왼쪽 ≡ 를 잡고 위아래로 끌어서 옮기세요. (키보드: ≡ 에서 위/아래 화살표) 다 했으면 스위치를 꺼 주세요.' })
    : el('p', { class: 'adm-note', text: '메뉴를 누르면 이름, 가격, 설명, 종류를 수정할 수 있어요.' });

  const lists = el('div', { class: `js-lists ${state.reorder ? 'is-reorder' : ''}`, style: 'display:flex;flex-direction:column;gap:12px' });
  fillLists(lists);
  return [head, search, el('div', { class: 'adm-toolbar' }, tabs, reorderSwitch), note, lists];
}

function redrawLists() {
  const lists = root.querySelector('.js-lists');
  if (lists) fillLists(lists);
}

function fillLists(lists) {
  const q = state.q.trim();
  const cats = data.categories.filter((c) => state.cat === 'all' || c.id === state.cat);
  const cards = cats.map((c) => {
    const items = data.menus.filter((m) => m.category_id === c.id && (!q || m.name.includes(q)));
    if (q && !items.length) return null;
    return el('section', { class: 'adm-card' },
      el('div', { class: 'adm-card__head' },
        el('h2', { text: c.name_ko }),
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm', text: '+ 메뉴 추가', onClick: () => editMenu(null, c.id) })),
      items.length
        ? el('ul', { class: 'adm-menu-list', 'data-cat': c.id }, items.map(menuRow))
        : el('p', { class: 'adm-empty', text: '아직 메뉴가 없어요.' }));
  }).filter(Boolean);
  lists.replaceChildren(...(cards.length ? cards : [el('p', { class: 'adm-empty', text: '찾는 메뉴가 없어요.' })]));
}

function menuRow(m) {
  const row = el('li', { class: `adm-menu-row ${m.is_available ? '' : 'is-off'}`, 'data-id': m.id,
    onClick: (e) => { if (!state.reorder && !e.target.closest('.adm-menu-row__handle')) editMenu(m); } },
  el('button', { type: 'button', class: 'adm-menu-row__handle', 'aria-label': `${m.name} 순서 옮기기`, html: ICON_HANDLE,
    onPointerdown: (e) => startDrag(e, row), onKeydown: (e) => keyMove(e, row) }),
  el('span', { class: 'adm-menu-row__name', text: m.name }),
  m.is_available ? null : el('span', { class: 'adm-badge', text: '품절' }),
  el('span', { class: 'adm-menu-row__dots', 'aria-hidden': 'true' }),
  el('span', { class: 'adm-menu-row__price', text: priceText(m) }));
  if (!state.reorder) {
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editMenu(m); } });
  }
  return row;
}

/* ---------- 순서 바꾸기 (마우스·터치 모두, 키보드 화살표) ---------- */

function startDrag(e, row) {
  if (!state.reorder) return;
  e.preventDefault();
  const list = row.parentElement;
  const before = [...list.children].map((r) => r.dataset.id).join();
  row.classList.add('is-dragging');
  const move = (ev) => {
    const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.adm-menu-row');
    if (!target || target === row || target.parentElement !== list) return;
    const rect = target.getBoundingClientRect();
    list.insertBefore(row, ev.clientY < rect.top + rect.height / 2 ? target : target.nextSibling);
  };
  const up = () => {
    row.classList.remove('is-dragging');
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if ([...list.children].map((r) => r.dataset.id).join() !== before) saveOrder(list);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

function keyMove(e, row) {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault();
  const list = row.parentElement;
  const sib = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
  if (!sib) return;
  list.insertBefore(row, e.key === 'ArrowUp' ? sib : sib.nextSibling);
  row.querySelector('.adm-menu-row__handle').focus();
  saveOrder(list);
}

let saveChain = Promise.resolve();
function saveOrder(list) {
  const catId = list.dataset.cat;
  const ids = [...list.children].map((r) => Number(r.dataset.id));
  saveChain = saveChain.then(async () => {
    try {
      check(await sb.rpc('save_menu_order', { p_category_id: catId, p_menu_ids: ids }), '순서를 저장');
      ids.forEach((id, i) => { const m = data.menus.find((x) => x.id === id); if (m) m.sort_order = i + 1; });
      data.menus.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
      toast('순서를 저장했어요.');
    } catch (err) {
      await load();
      draw();
    }
  });
}

/* ---------- 수정·추가 창 ---------- */

function editMenu(menu, defaultCat) {
  const isNew = !menu;
  const m = menu || { category_id: defaultCat, name: '', price: null, description: '', is_available: true };
  const vs = isNew ? [] : variantsOf(m.id);
  openDialog(isNew ? '새 메뉴 추가' : '메뉴 수정', (form, close) => {
    const cat = el('select', { class: 'adm-input', name: 'cat' },
      data.categories.map((c) => el('option', { value: c.id, text: c.name_ko, selected: c.id === m.category_id })));
    const name = el('input', { class: 'adm-input', required: true, maxLength: 50, value: m.name });
    const price = el('input', { class: 'adm-input', inputMode: 'numeric', value: m.price ?? '', placeholder: '예: 5500' });
    const vInputs = vs.map((v) => ({ v, input: el('input', { class: 'adm-input', inputMode: 'numeric', value: v.price, 'aria-label': `${v.label} 가격` }) }));
    const desc = el('textarea', { class: 'adm-input', value: m.description || '' });
    let available = m.is_available;
    const sale = saleSwitch(available, (v) => { available = v; sale.setOn(v); }, '판매 상태');

    form.append(
      el('label', { class: 'adm-field' }, el('span', { text: '종류' }), cat,
        isNew ? null : el('small', { text: '다른 종류로 옮기면 그 종류 맨 아래에 들어가요.' })),
      el('label', { class: 'adm-field' }, el('span', { text: '메뉴 이름' }), name),
      vInputs.length
        ? el('div', { class: 'adm-field' }, el('span', { text: '가격 (원)' }),
          vInputs.map(({ v, input }) => el('label', { style: 'display:flex;gap:10px;align-items:center' }, el('span', { style: 'min-width:60px', text: v.label }), input)),
          el('small', { text: '숫자만 적어 주세요. 예: 5500' }))
        : el('label', { class: 'adm-field' }, el('span', { text: '가격 (원)' }), price, el('small', { text: '숫자만 적어 주세요. 예: 5500' })),
      el('label', { class: 'adm-field' }, el('span', { text: '설명' }), desc),
      el('div', { class: 'adm-dialog__sale' }, el('span', { text: '판매 상태' }), sale),
      el('div', { class: 'adm-dialog__foot' },
        isNew ? null : el('button', { type: 'button', class: 'adm-link-danger', text: '이 메뉴 지우기', onClick: async () => {
          close();
          await removeMenu(m);
        } }),
        el('div', {},
          el('button', { type: 'button', class: 'adm-btn', text: '취소', onClick: close }),
          el('button', { type: 'submit', class: 'adm-btn adm-btn--primary', text: isNew ? '추가하기' : '저장하기' }))),
    );

    const toInt = (s) => { const t = String(s).replace(/[,\s원]/g, ''); return t === '' ? null : (/^\d+$/.test(t) ? Number(t) : NaN); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) { toast('메뉴 이름을 적어 주세요.', { error: true }); name.focus(); return; }
      const p = toInt(price.value);
      const vPrices = vInputs.map(({ input }) => toInt(input.value));
      if (Number.isNaN(p) || vPrices.some((x) => x == null || Number.isNaN(x))) { toast('가격은 숫자만 적어 주세요.', { error: true }); return; }
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const row = { category_id: cat.value, name: n, description: desc.value.trim() || null, is_available: available };
        if (!vInputs.length) row.price = p;
        if (isNew || cat.value !== m.category_id) {
          const last = Math.max(0, ...data.menus.filter((x) => x.category_id === cat.value).map((x) => x.sort_order));
          row.sort_order = last + 1;
        }
        if (isNew) check(await sb.from('menus').insert(row), '메뉴를 추가');
        else check(await sb.from('menus').update(row).eq('id', m.id), '메뉴를 저장');
        for (let i = 0; i < vInputs.length; i += 1) {
          if (vPrices[i] !== vInputs[i].v.price) check(await sb.from('menu_variants').update({ price: vPrices[i] }).eq('id', vInputs[i].v.id), '가격을 저장');
        }
        close();
        toast(isNew ? '메뉴를 추가했어요.' : '저장했어요.');
        await load();
        draw();
      } catch (err) {
        btn.disabled = false;
      }
    });
    setTimeout(() => name.focus(), 0);
  });
}

async function removeMenu(m) {
  const ok = await confirmDialog('메뉴 지우기', `"${m.name}"을(를) 지울까요? 지우면 되돌릴 수 없어요. 잠깐 안 파는 거라면 품절로 바꿔 주세요.`, '지우기', { danger: true });
  if (!ok) return;
  const res = await sb.from('menus').delete().eq('id', m.id);
  if (res.error) {
    console.error('[admin]', res.error);
    toast('지우지 못했어요. 주문 기록에 남아 있는 메뉴일 수 있어요. 대신 품절로 바꿔 주세요.', { error: true });
    return;
  }
  toast('메뉴를 지웠어요.');
  await load();
  draw();
}

/* ---------- 품절 목록 ---------- */

function drawSold() {
  const filters = [['off', '품절된 메뉴'], ['on', '판매 중'], ['all', '전체 메뉴']];
  const head = el('header', { class: 'adm-head' },
    el('div', {}, el('h1', { text: '품절 목록' }), el('p', { text: '스위치를 누르면 바로 저장돼요.' })),
    el('div', { class: 'adm-head__actions' },
      el('button', { type: 'button', class: 'adm-btn', text: '← 메뉴 관리로', onClick: () => { state.mode = 'list'; draw(); } })));
  const tabs = el('div', { class: 'adm-tabs', role: 'group', 'aria-label': '보기' },
    filters.map(([k, label]) => el('button', { type: 'button', class: 'adm-tab', 'aria-pressed': String(state.soldFilter === k), text: label,
      onClick: () => { state.soldFilter = k; draw(); } })));
  const items = data.menus.filter((m) => state.soldFilter === 'all' || (state.soldFilter === 'off' ? !m.is_available : m.is_available));
  const card = el('section', { class: 'adm-card' },
    items.length
      ? el('div', {}, items.map((m) => {
        const sw = saleSwitch(m.is_available, async (v) => {
          sw.setOn(v);
          const res = await sb.from('menus').update({ is_available: v }).eq('id', m.id);
          if (res.error) { sw.setOn(!v); check(res, '판매 상태를 저장'); return; }
          m.is_available = v;
          toast(v ? `${m.name}: 판매 중` : `${m.name}: 품절`);
        }, `${m.name} 판매 상태`);
        return el('div', { class: 'adm-sold-row' },
          el('span', {}, el('strong', { text: m.name }), el('small', { text: catName(m.category_id) })), sw);
      }))
      : el('p', { class: 'adm-empty', text: state.soldFilter === 'off' ? '품절된 메뉴가 없어요. 모두 판매 중이에요.' : '메뉴가 없어요.' }));
  return [head, tabs, card];
}
