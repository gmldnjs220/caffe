// 공지 관리 화면 (#notices)
// - notices 표: 제목, 내용, 날짜, 손님에게 보이기/숨기기
// - 손님 화면 notice.html 은 js/site-content.js 가 공개된 공지만 읽어서 보여 줌
// - 내용 쓰는 법: 줄바꿈 그대로, *글자* 는 강조, [글자](주소) 는 링크

import { el, toast, check, openDialog, confirmDialog } from './ui.js';

let sb;
let root;
const todaySeoul = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

export async function render(container, ctx) {
  sb = ctx.sb;
  root = container;
  const rows = check(await sb.from('notices').select('id, title, body, posted_on, is_published').order('posted_on', { ascending: false }).order('id', { ascending: false }), '공지를 불러오');
  if (!ctx.isCurrent()) return;
  draw(rows);
}

const reload = () => render(root, { sb, isCurrent: () => true });
const dateText = (d) => { const [y, m, day] = d.split('-'); return `${y}년 ${Number(m)}월 ${Number(day)}일`; };

function draw(rows) {
  const list = rows.length
    ? rows.map((n) => el('section', { class: 'adm-card', style: 'gap:8px' },
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:14px;color:var(--muted)' },
        el('span', { style: `padding:2px 8px;border-radius:6px;font-weight:700;${n.is_published ? 'background:#E3F3EA;color:#17603C' : 'background:#EEE9E2;color:#5C5852'}`, text: n.is_published ? '손님에게 보이는 중' : '숨겨 둠' }),
        `${dateText(n.posted_on)}에 올림`),
      el('strong', { style: 'font-size:18px', text: n.title }),
      el('p', { style: 'margin:0;color:var(--muted);white-space:pre-line', text: n.body }),
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' },
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm', text: '수정', onClick: () => edit(n) }),
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm', text: n.is_published ? '손님에게 숨기기' : '손님에게 보이기', onClick: async () => {
          check(await sb.from('notices').update({ is_published: !n.is_published }).eq('id', n.id), '바꾸');
          toast(n.is_published ? '숨겼어요.' : '손님에게 보이게 했어요.');
          reload();
        } }),
        el('button', { type: 'button', class: 'adm-btn adm-btn--sm adm-btn--ghost-danger', text: '지우기', onClick: async () => {
          if (!(await confirmDialog('공지 지우기', `"${n.title}" 공지를 지울까요? 되돌릴 수 없어요. 잠깐 내리려면 "손님에게 숨기기"를 눌러 주세요.`, '지우기', { danger: true }))) return;
          check(await sb.from('notices').delete().eq('id', n.id), '지우');
          toast('지웠어요.');
          reload();
        } }))))
    : [el('p', { class: 'adm-empty', text: '아직 공지가 없어요.' })];

  root.replaceChildren(
    el('header', { class: 'adm-head' },
      el('div', {}, el('h1', { text: '공지 관리' }), el('p', { text: '손님 화면 "공지사항" 페이지에 보이는 글이에요. 영업시간 안내는 영업시간 화면에서 바꿔요.' })),
      el('div', { class: 'adm-head__actions' }, el('button', { type: 'button', class: 'adm-btn adm-btn--dark', text: '+ 새 공지 쓰기', onClick: () => edit(null) }))),
    ...list);
}

function edit(n) {
  const isNew = !n;
  openDialog(isNew ? '새 공지 쓰기' : '공지 수정', (form, close) => {
    const title = el('input', { class: 'adm-input', maxLength: 100, value: n?.title || '', placeholder: '예: 12월 25일은 쉬어요' });
    const body = el('textarea', { class: 'adm-input', style: 'min-height:140px', value: n?.body || '', placeholder: '손님에게 알릴 내용을 적어 주세요.' });
    const date = el('input', { class: 'adm-input', type: 'date', value: n?.posted_on || todaySeoul(), style: 'width:auto' });
    const pub = el('input', { type: 'checkbox', checked: n ? n.is_published : true, style: 'width:20px;height:20px' });
    form.append(
      el('label', { class: 'adm-field' }, el('span', { text: '제목' }), title),
      el('label', { class: 'adm-field' }, el('span', { text: '내용' }), body, el('small', { text: '*글자* 는 강조, [글자](주소) 는 링크가 돼요.' })),
      el('label', { class: 'adm-field' }, el('span', { text: '날짜' }), date),
      el('label', { style: 'display:flex;align-items:center;gap:8px;font-weight:700' }, pub, '손님에게 바로 보여 주기'),
      el('div', { class: 'adm-dialog__foot' }, el('div', {},
        el('button', { type: 'button', class: 'adm-btn', text: '취소', onClick: close }),
        el('button', { type: 'submit', class: 'adm-btn adm-btn--primary', text: isNew ? '공지 올리기' : '저장하기' }))));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!title.value.trim()) { toast('제목을 적어 주세요.', { error: true }); title.focus(); return; }
      const row = { title: title.value.trim(), body: body.value.trim(), posted_on: date.value || todaySeoul(), is_published: pub.checked };
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        if (isNew) check(await sb.from('notices').insert(row), '공지를 올리');
        else check(await sb.from('notices').update(row).eq('id', n.id), '공지를 저장');
        close();
        toast(isNew ? '공지를 올렸어요.' : '저장했어요.');
        reload();
      } catch (err) {
        btn.disabled = false;
      }
    });
    setTimeout(() => title.focus(), 0);
  });
}
