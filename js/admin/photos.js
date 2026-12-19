// 홈 사진 관리 화면 (#photos)
// - home_photos 표 (db/home-photos.sql): 위에 있는 사진부터 홈 화면에 먼저 보임
// - 추가·사진 바꾸기: Storage 버킷 home-photos 에 올리고 공개 주소를 저장
// - 순서: ≡ 끌기 또는 화살표 키 → save_home_photo_order(전체 id 배열)
// - 기존 사진(img/main/...)은 사이트 파일이라 지워도 파일은 남음. 올린 사진은 Storage 파일도 같이 지움

import { el, toast, check, confirmDialog, ICON_HANDLE } from './ui.js';

const BUCKET = 'home-photos';
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let sb;
let root;
let photos = [];

export async function render(container, ctx) {
  sb = ctx.sb;
  root = container;
  photos = check(await sb.from('home_photos').select('id, image_url, storage_path, alt, sort_order').order('sort_order').order('id'), '사진을 불러오');
  if (!ctx.isCurrent()) return;
  draw();
}
const reload = () => render(root, { sb, isCurrent: () => true });

function pickFile() {
  return new Promise((resolve) => {
    const input = el('input', { type: 'file', accept: TYPES.join(','), style: 'display:none' });
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}

async function upload(file) {
  if (!TYPES.includes(file.type)) { toast('jpg, png, webp 사진만 올릴 수 있어요.', { error: true }); return null; }
  if (file.size > MAX_BYTES) { toast('사진이 너무 커요. 5MB 이하로 올려 주세요.', { error: true }); return null; }
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  toast('사진을 올리는 중이에요…');
  check(await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false }), '사진을 올리');
  const { data } = sb.storage.from(BUCKET).getPublicUrl(path);
  return { path, url: data.publicUrl };
}

async function removeStored(path) {
  if (!path) return;
  const res = await sb.storage.from(BUCKET).remove([path]);
  if (res.error) console.warn('[admin] Storage 파일을 지우지 못했어요', res.error);
}

async function addPhoto() {
  const file = await pickFile();
  if (!file) return;
  try {
    const up = await upload(file);
    if (!up) return;
    const last = Math.max(0, ...photos.map((p) => p.sort_order));
    const res = await sb.from('home_photos').insert({ image_url: up.url, storage_path: up.path, alt: '', sort_order: last + 1 });
    if (res.error) { await removeStored(up.path); check(res, '사진을 저장'); }
    toast('사진을 추가했어요. 맨 아래에 들어갔어요.');
    reload();
  } catch (err) { /* 알림은 check 가 띄움 */ }
}

async function replacePhoto(p) {
  const file = await pickFile();
  if (!file) return;
  try {
    const up = await upload(file);
    if (!up) return;
    const res = await sb.from('home_photos').update({ image_url: up.url, storage_path: up.path }).eq('id', p.id);
    if (res.error) { await removeStored(up.path); check(res, '사진을 바꾸'); }
    await removeStored(p.storage_path);
    toast('사진을 바꿨어요.');
    reload();
  } catch (err) { /* 알림은 check 가 띄움 */ }
}

async function deletePhoto(p, index) {
  if (photos.length <= 1) { toast('홈 사진은 최소 한 장은 있어야 해요.', { error: true }); return; }
  if (!(await confirmDialog('사진 지우기', `${index + 1}번째 사진을 홈 화면에서 뺄까요?`, '지우기', { danger: true }))) return;
  try {
    check(await sb.from('home_photos').delete().eq('id', p.id), '사진을 지우');
    await removeStored(p.storage_path);
    toast('사진을 지웠어요.');
    reload();
  } catch (err) { /* 알림은 check 가 띄움 */ }
}

async function editAlt(p, input) {
  const v = input.value.trim();
  if (v === (p.alt || '')) return;
  try {
    check(await sb.from('home_photos').update({ alt: v }).eq('id', p.id), '설명을 저장');
    p.alt = v;
    toast('사진 설명을 저장했어요.');
  } catch (err) { input.value = p.alt || ''; }
}

/* ---------- 순서 ---------- */

let saveChain = Promise.resolve();
function saveOrder(list) {
  const ids = [...list.children].map((r) => Number(r.dataset.id));
  [...list.children].forEach((r, i) => { r.querySelector('.js-num').textContent = String(i + 1); });
  saveChain = saveChain.then(async () => {
    try {
      check(await sb.rpc('save_home_photo_order', { p_ids: ids }), '순서를 저장');
      toast('순서를 저장했어요.');
    } catch (err) { await reload(); }
  });
}

function startDrag(e, row) {
  e.preventDefault();
  const list = row.parentElement;
  const before = [...list.children].map((r) => r.dataset.id).join();
  row.style.opacity = '.4';
  const move = (ev) => {
    const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.js-photo');
    if (!target || target === row || target.parentElement !== list) return;
    const rect = target.getBoundingClientRect();
    list.insertBefore(row, ev.clientY < rect.top + rect.height / 2 ? target : target.nextSibling);
  };
  const up = () => {
    row.style.opacity = '';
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
  e.currentTarget.focus();
  saveOrder(list);
}

/* ---------- 그리기 ---------- */

function draw() {
  const list = el('ul', { style: 'list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px' },
    photos.map((p, i) => {
      const alt = el('input', { class: 'adm-input', value: p.alt || '', placeholder: '사진 설명 (예: 통창이 있는 홀)', maxLength: 120, 'aria-label': `${i + 1}번째 사진 설명`,
        onChange: () => editAlt(p, alt) });
      const row = el('li', { class: 'adm-card js-photo', 'data-id': p.id, style: 'flex-direction:row;flex-wrap:wrap;align-items:center;gap:12px;padding:10px 14px' },
        el('button', { type: 'button', class: 'adm-menu-row__handle', style: 'display:grid;color:var(--muted)', 'aria-label': `${i + 1}번째 사진 순서 옮기기`, html: ICON_HANDLE,
          onPointerdown: (e) => startDrag(e, row), onKeydown: (e) => keyMove(e, row) }),
        el('strong', { class: 'js-num', style: 'width:24px;text-align:center', text: String(i + 1) }),
        el('img', { src: p.image_url, alt: '', loading: 'lazy', style: 'width:96px;height:72px;object-fit:cover;border-radius:10px;background:#EEE9E2' }),
        el('div', { style: 'flex:1 1 200px;min-width:0' }, alt),
        el('div', { style: 'display:flex;gap:8px' },
          el('button', { type: 'button', class: 'adm-btn adm-btn--sm', text: '사진 바꾸기', onClick: () => replacePhoto(p) }),
          el('button', { type: 'button', class: 'adm-btn adm-btn--sm adm-btn--ghost-danger', text: '지우기', onClick: () => deletePhoto(p, i) })));
      return row;
    }));

  root.replaceChildren(
    el('header', { class: 'adm-head' },
      el('div', {}, el('h1', { text: '홈 사진 관리' }), el('p', { text: '홈 화면에 넘어가는 사진이에요. 위에 있는 사진부터 먼저 보여요.' })),
      el('div', { class: 'adm-head__actions' }, el('button', { type: 'button', class: 'adm-btn adm-btn--dark', text: '+ 사진 추가하기', onClick: addPhoto }))),
    el('p', { class: 'adm-note adm-note--amber', text: '왼쪽 ≡ 를 잡고 위아래로 끌어서 순서를 바꿔요. 순서를 바꾸면 바로 저장돼요.' }),
    photos.length ? list : el('p', { class: 'adm-empty', text: '사진이 없어요. db/home-photos.sql 을 실행했는지 확인해 주세요.' }),
    el('p', { style: 'margin:0;color:var(--muted);font-size:14px', text: '가로로 긴 사진이 잘 어울려요. jpg, png, webp, 한 장에 5MB까지. 휴대폰으로 찍은 사진도 그대로 올리면 돼요.' }),
  );
}
