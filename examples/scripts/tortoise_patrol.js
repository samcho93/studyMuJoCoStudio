// @name 순찰 미션
// @desc 걷기·회전·두리번거리기를 섞은 순찰 순서표를 실행합니다.
// ===== 로봇 거북이 공통 걸음 엔진 (두 거북이 모델 모두: 액추에이터 15개, 같은 순서) =====
// 액추에이터: 앞왼(yaw,pitch,elbow) 앞오른(…) 뒤왼(yaw,pitch,knee) 뒤오른(…) 목(yaw,pitch,extend)
const IDX = { front_l: 0, front_r: 3, hind_l: 6, hind_r: 9 };
const LATERAL = { hind_l: 0.0, front_l: 0.25, hind_r: 0.5, front_r: 0.75 }; // 한 번에 한 다리 (느리고 안정)
const TROT = { front_l: 0.0, hind_r: 0.0, front_r: 0.5, hind_l: 0.5 };       // 대각선 두 다리씩 (빠름)

// 걸음 정의: stride = 다리별 보폭 배율(+ 앞으로, - 뒤로, 0 제자리), period 주기(s), swing 공중 비율
function gait(stride, opt = {}) {
  if (typeof stride === 'number') stride = { front_l: stride, front_r: stride, hind_l: stride, hind_r: stride };
  return { stride, period: opt.period ?? 4.0, swing: opt.swing ?? 0.25, offset: opt.offset ?? LATERAL, lift: opt.lift ?? 1.0 };
}
const WALK = gait(1), BACK = gait(-1);
const TROT_FWD = gait(1, { period: 2.0, swing: 0.45, offset: TROT });
const TURN_LEFT = gait({ front_l: -1, hind_l: -1, front_r: 1, hind_r: 1 }, { period: 2.0, swing: 0.45, offset: TROT });
const TURN_RIGHT = gait({ front_l: 1, hind_l: 1, front_r: -1, hind_r: -1 }, { period: 2.0, swing: 0.45, offset: TROT });

function phase(u, swing) {          // [앞뒤 -1..1, 들기 0..1]
  u = ((u % 1) + 1) % 1;
  if (u < swing) { const s = u / swing; return [-Math.cos(Math.PI * s), Math.sin(Math.PI * s)]; }
  return [1 - 2 * (u - swing) / (1 - swing), 0];
}
// 네 다리 제어값 쓰기. amp(0..1)로 걸음 전체 크기를 키우고 줄임
function legs(ctrl, t, g, amp) {
  for (const leg in IDX) {
    const i = IDX[leg], side = leg.endsWith('_l') ? 1 : -1;
    const [fwd, lift] = phase(t / g.period + g.offset[leg], g.swing);
    const k = g.stride[leg] * amp, L = g.lift * amp;
    if (leg.startsWith('front')) {
      ctrl[i] = -side * 0.30 * fwd * k;          // 어깨 yaw: 발 앞뒤
      ctrl[i + 1] = -0.40 * lift * L;            // 어깨 pitch: 위팔 들기
      ctrl[i + 2] = 0.40 * lift * L;             // 팔꿈치: 아래팔 수직 유지
    } else {
      ctrl[i] = -side * 0.15 * fwd * k;          // 고관절 yaw (보조)
      ctrl[i + 1] = -0.40 * lift * L;            // 고관절 pitch: 넓적다리 들기
      ctrl[i + 2] = 0.35 * fwd * k + 0.40 * lift * L; // 무릎: 기둥 앞뒤 + 수직 유지
    }
  }
}
// 목: yaw 진폭·주기, 끄덕임, 넣고 빼기(-0.07 = 쏙 들어감 .. 0.02)
function neck(ctrl, t, look = 0.25, lookT = 9, extend = 0, pitch = 0) {
  ctrl[12] = look * Math.sin(2 * Math.PI * t / lookT);
  ctrl[13] = pitch + 0.10 * Math.sin(2 * Math.PI * t / 4);
  ctrl[14] = extend;
}
// 움츠리기 k(0..1): 네 다리를 모두 들어 배를 바닥에 내리고 목을 집어넣음
function crouch(ctrl, k) {
  for (const leg in IDX) { const i = IDX[leg]; ctrl[i] = 0; ctrl[i + 1] = -0.55 * k; ctrl[i + 2] = 0.55 * k; }
  ctrl[12] = 0; ctrl[13] = 0.35 * k; ctrl[14] = -0.07 * k;
}
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// 동작 순서표 실행: [{dur, gait} | {dur, look, lookT} | {dur, crouch: 1}], 구간 경계에서 1초씩 부드럽게 멈춤
function runPlan(ctrl, t, plan, loop = true) {
  const total = plan.reduce((a, p) => a + p.dur, 0);
  let tt = loop ? t % total : Math.min(t, total - 1e-6), p = plan[0];
  for (p of plan) { if (tt < p.dur) break; tt -= p.dur; }
  if (p.crouch) { crouch(ctrl, p.crouch * smooth(Math.min(tt / 1.5, (p.dur - tt) / 1.5))); return p; }
  legs(ctrl, tt, p.gait ?? WALK, p.gait ? smooth(Math.min(tt, p.dur - tt)) : 0);
  neck(ctrl, tt, p.look ?? 0.25, p.lookT ?? 9);
  return p;
}
// ===== 엔진 끝 =====

// 동작 순서표(PLAN)를 바꿔 나만의 미션을 만들어 보세요. 순서대로 실행하고 끝나면 반복합니다.
// gait: WALK, BACK, TROT_FWD, TURN_LEFT, TURN_RIGHT 또는 gait({...}, {...}) 로 직접 정의
const PLAN = [
  { dur: 12, gait: WALK },         // 천천히 직진
  { dur: 10, gait: TURN_LEFT },    // 왼쪽으로 약 90° 회전
  { dur: 8, gait: TROT_FWD },      // 빠르게 직진
  { dur: 6, look: 0.6, lookT: 4 }, // 멈춰서 두리번
  { dur: 10, gait: TURN_RIGHT },   // 오른쪽으로 회전
  { dur: 6, crouch: 1 },           // 잠깐 쉬기
];
let shown = '';
function control(model, data, t) {
  if (model.nu !== 15) return;
  const p = runPlan(data.ctrl, t, PLAN);
  const name = p.crouch ? '쉬기' : p.gait ? Object.entries({ WALK, BACK, TROT_FWD, TURN_LEFT, TURN_RIGHT }).find(([, g]) => g === p.gait)?.[0] ?? '걸음' : '두리번';
  if (name !== shown) { shown = name; sim.log('순찰: ' + name + ' (t=' + t.toFixed(1) + 's)'); }
}