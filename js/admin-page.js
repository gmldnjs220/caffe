// 관리자 페이지(admin.html): 관리자로 로그인했을 때만 대시보드를 보여 줌
//
// - 관리자: Supabase users.role = 'admin' (db/admin-edit.sql 의 public.is_admin())
// - 이 파일은 화면을 가리기만 해요. 실제로 데이터를 읽고 쓸 수 있는지는
//   Supabase 보안 규칙(RLS)이 정하니까, 대시보드에 넣을 데이터도 RLS로 관리자만 읽게 해 주세요.
// - 대시보드 내용은 .js-admin-board 안에 그리면 돼요 (renderDashboard).

import { getSupabaseOrNull } from './supabase-auth.js';

const $ = (sel) => document.querySelector(sel);
const gate = $('.js-admin-gate');
const gateMsg = $('.js-admin-gate-msg');
const gateLogin = $('.js-admin-gate-login');
const dash = $('.js-admin-dash');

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

// 대시보드: 여기에 관리자 전용 내용을 만들어 가면 돼요
function renderDashboard(/* sb, session */) {}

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
  renderDashboard(sb, session);
}

(async () => {
  try {
    const sb = await getSupabaseOrNull();
    if (!sb) {
      showGate('Supabase 연결 정보가 없어요. js/supabase-config.js 를 확인해 주세요.');
      return;
    }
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
