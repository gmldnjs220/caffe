// 관리자 화면에서 같이 쓰는 작은 도구들

// el('div', { class: 'a', onClick: fn, text: '글자' }, 자식...)
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value == null || value === false) return;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value; // 코드에 직접 적은 SVG 같은 고정 글자에만 씀
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  });
  children.flat().forEach((c) => { if (c != null && c !== false) node.append(c); });
  return node;
}

export const won = (n) => (n == null ? '' : `${Number(n).toLocaleString('ko-KR')}원`);

let toastTimer;
export function toast(text, { error = false } = {}) {
  const box = document.querySelector('.js-admin-toast');
  box.textContent = text;
  box.classList.toggle('is-error', error);
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, error ? 5000 : 2500);
}

// Supabase 응답에서 오류가 있으면 알림을 띄우고 throw
export function check({ data, error }, what = '저장') {
  if (error) {
    console.error('[admin]', error);
    toast(`${what}하지 못했어요. ${error.message || ''}`.trim(), { error: true });
    throw error;
  }
  return data;
}

// 팝업: content 는 form 안에 들어갈 노드들. 닫히면 dialog 를 지움
export function openDialog(title, buildBody) {
  const dialog = el('dialog', { class: 'adm-dialog', 'aria-label': title });
  const close = () => dialog.close();
  const form = el('form', { method: 'dialog', onSubmit: (e) => e.preventDefault() },
    el('div', { class: 'adm-dialog__head' },
      el('h2', { text: title }),
      el('button', { type: 'button', class: 'adm-dialog__close', 'aria-label': '닫기', text: '×', onClick: close })),
  );
  buildBody(form, close);
  dialog.append(form);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function confirmDialog(title, message, okLabel = '확인', { danger = false } = {}) {
  return new Promise((resolve) => {
    let ok = false;
    const d = openDialog(title, (form, close) => {
      form.append(
        el('p', { style: 'margin:0', text: message }),
        el('div', { class: 'adm-dialog__foot' }, el('div', {},
          el('button', { type: 'button', class: 'adm-btn', text: '취소', onClick: close }),
          el('button', { type: 'button', class: `adm-btn ${danger ? 'adm-btn--danger' : 'adm-btn--primary'}`, text: okLabel, onClick: () => { ok = true; close(); } }))),
      );
    });
    d.addEventListener('close', () => resolve(ok));
  });
}

// 판매 중 / 품절 스위치
export function saleSwitch(on, onToggle, label = '') {
  const btn = el('button', { type: 'button', role: 'switch', class: 'adm-switch adm-switch--sale', 'aria-checked': String(on), 'aria-label': label || undefined },
    el('span', { class: 'js-label', text: on ? '판매 중' : '품절' }), el('span', { class: 'adm-switch__track', 'aria-hidden': 'true' }));
  btn.addEventListener('click', () => onToggle(btn.getAttribute('aria-checked') !== 'true'));
  btn.setOn = (v) => { btn.setAttribute('aria-checked', String(v)); btn.querySelector('.js-label').textContent = v ? '판매 중' : '품절'; };
  return btn;
}

export const ICON_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5C5852" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
export const ICON_HANDLE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
