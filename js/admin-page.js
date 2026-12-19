// 관리자 페이지(admin.html): 관리자로 로그인했을 때만 관리 화면을 보여 줌
//
// - 관리자: Supabase users.role = 'admin' (db/admin-edit.sql 의 public.is_admin())
// - 이 파일은 화면을 가리기만 해요. 실제로 데이터를 읽고 쓸 수 있는지는 Supabase 보안 규칙(RLS)이 정해요.
// - 화면은 주소 끝(#menu 등)으로 바뀜. 화면마다 js/admin/ 안의 파일 하나
// - 진행 상황: docs/admin-progress.md

import { getSupabaseOrNull } from './supabase-auth.js';
import { el } from './admin/ui.js';
import * as menuScreen from './admin/menu.js';
import * as hoursScreen from './admin/hours.js';
import * as noticesScreen from './admin/notices.js';
import * as textsScreen from './admin/texts.js';
import * as photosScreen from './admin/photos.js';
import * as dashboardScreen from './admin/dashboard.js';

const SCREENS = {
  dashboard: { title: '대시보드', screen: dashboardScreen },
  menu: { title: '메뉴 관리', screen: menuScreen },
  photos: { title: '홈 사진 관리', screen: photosScreen },
  notices: { title: '공지 관리', screen: noticesScreen },
  hours: { title: '영업시간', screen: hoursScreen },
  texts: { title: '문구 관리', screen: textsScreen },
};

const $ = (sel) => document.querySelector(sel);
const gate = $('.js-admin-gate');
const gateMsg = $('.js-admin-gate-msg');
const gateLogin = $('.js-admin-gate-login');
const dash = $('.js-admin-dash');
const view = $('.js-admin-view');
let sbClient = null;

function showGate(text, { login = false } = {}) {
  dash.hidden = true;
  gate.hidden = false;
  gateMsg.textContent = text;
  gateLogin.hidden = !login;
}

async function isAdmin(sb, session) {
  const rpc = await sb.rpc('is_admin');
  if (!rpc.error) return rpc.data === true;
  const { data, error } = await sb.from('users').select('role').eq('id', session.user.id).maybeSingle();
  if (error) throw error;
  return data?.role === 'admin';
}

/* ---------- 화면 바꾸기 ---------- */

let renderRevision = 0;
async function route() {
  if (dash.hidden || !sbClient) return;
  let key = location.hash.slice(1) || 'dashboard';
  if (!SCREENS[key]) key = 'dashboard';
  const { title, screen } = SCREENS[key];
  document.querySelectorAll('.adm-nav__list a').forEach((a) => {
    if (a.dataset.route === key) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = `${title} · ONE BOTTLE 관리`;
  const revision = ++renderRevision;
  view.replaceChildren();
  if (!screen) {
    view.append(
      el('header', { class: 'adm-head' }, el('div', {}, el('h1', { text: title }))),
      el('p', { class: 'adm-empty', text: '이 화면은 아직 만드는 중이에요.' }),
    );
    return;
  }
  try {
    await screen.render(view, { sb: sbClient, isCurrent: () => revision === renderRevision });
  } catch (err) {
    console.error('[admin-page]', err);
    if (revision !== renderRevision) return;
    view.replaceChildren(el('p', { class: 'adm-empty', text: '화면을 불러오지 못했어요. 새로고침해 주세요.' }));
  }
  if (revision === renderRevision) view.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);

let authRevision = 0;

async function check(sb, session, revision) {
  if (revision !== authRevision) return;
  if (!session) {
    showGate('관리자 계정으로 로그인해 주세요.', { login: true });
    return;
  }
  try {
    const allowed = await isAdmin(sb, session);
    if (revision !== authRevision) return;
    if (!allowed) {
      showGate('관리자만 볼 수 있는 페이지예요.');
      return;
    }
  } catch (err) {
    if (revision !== authRevision) return;
    console.error('[admin-page]', err);
    showGate('권한을 확인하지 못했어요. 잠시 뒤에 다시 열어 주세요.');
    return;
  }
  $('.js-admin-email').textContent = session.user.email || '';
  gate.hidden = true;
  dash.hidden = false;
  route();
}

(async () => {
  try {
    const sb = await getSupabaseOrNull();
    if (!sb) {
      showGate('Supabase 연결 정보가 없어요. js/supabase-config.js 를 확인해 주세요.');
      return;
    }
    sbClient = sb;
    $('.js-admin-logout').addEventListener('click', async () => {
      await sb.auth.signOut();
      location.href = 'index.html';
    });
    let last;
    sb.auth.onAuthStateChange((event, session) => {
      const id = session?.user?.id || null;
      if (id === last) return;
      last = id;
      const revision = ++authRevision;
      dash.hidden = true;
      // onAuthStateChange 안에서 바로 Supabase를 부르면 멈출 수 있어서 한 박자 뒤에
      setTimeout(() => check(sb, session, revision), 0);
    });
  } catch (err) {
    console.error('[admin-page]', err);
    showGate('Supabase에 연결하지 못했어요. 잠시 뒤에 다시 열어 주세요.');
  }
})();
