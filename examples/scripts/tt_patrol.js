// @name 순찰 미션
// @desc 배 아래 궤도로 이동하며 다리로 걷는 흉내를 냅니다.
// ===== 로봇 거북이 공통 걸음 엔진 (두 거북이 모델 모두: 액추에이터 15개, 같은 순서) =====
// 액추에이터: 앞왼(yaw,pitch,elbow) 앞오른(…) 뒤왼(yaw,pitch,knee) 뒤오른(…) 목(yaw,pitch,extend)
const IDX = { front_l: 0, front_r: 3, hind_l: 6, hind_r: 9 };
const LATERAL = { hind_l: 0.0, front_l: 0.25, hind_r: 0.5, front_r: 0.75 }; // 한 번에 한 다리 (느리고 안정)
const TROT = { front_l: 0.0, hind_r: 0.0, front_r: 0.5, hind_l: 0.5 };       // 대각선 두 다리씩 (빠름)

// 걸음 정의: stride = 다리별 보폭 배율(+ 앞으로, - 뒤로, 0 제자리), period 주기(s), swing 공중 비율
// 한 다리씩 드는 걸음(LATERAL)은 기본으로 무게 옮기기(shift, m)를 켬: 다리를 들기 전에 몸을 나머지 세 다리 쪽으로 옮겨
// 대각선 두 다리로만 버티며 뒤뚱거리는 것을 막음. 그만큼 공중 비율을 줄이고(0.2) 보폭을 키움(reach).
function gait(stride, opt = {}) {
  if (typeof stride === 'number') stride = { front_l: stride, front_r: stride, hind_l: stride, hind_r: stride };
  const offset = opt.offset ?? LATERAL, lat = offset === LATERAL;
  return { stride, period: opt.period ?? 4.0, swing: opt.swing ?? (lat ? 0.2 : 0.25), offset, lift: opt.lift ?? 1.0,
    shift: opt.shift ?? (lat ? 0.05 : 0), reach: opt.reach ?? (lat ? 1.33 : 1) };
}
const WALK = gait(1), BACK = gait(-1);
const TROT_FWD = gait(1, { period: 2.0, swing: 0.45, offset: TROT, lift: 0.6 });   // 발을 낮게 들어 덜 흔들림
const TURN_LEFT = gait({ front_l: -1, hind_l: -1, front_r: 1, hind_r: 1 }, { period: 2.4 });   // 한 다리씩 + 무게 옮기기
const TURN_RIGHT = gait({ front_l: 1, hind_l: 1, front_r: -1, hind_r: -1 }, { period: 2.4 });

function phase(u, swing) {          // [앞뒤 -1..1, 들기 0..1]
  u = ((u % 1) + 1) % 1;
  if (u < swing) { const s = u / swing; return [-Math.cos(Math.PI * s), Math.sin(Math.PI * s)]; }
  return [1 - 2 * (u - swing) / (1 - swing), 0];
}
// 무게 옮기기: 다리 붙은 방향(yaw 축 기준 각도°)과 발까지 수평 거리(m), 몸 중심에서 본 발 방향
const MOUNT = { front_l: 30, front_r: -30, hind_l: 150, hind_r: -150 }, REACH = { front_l: 0.21, front_r: 0.21, hind_l: 0.13, hind_r: 0.13 };
const FOOT_DIR = { front_l: [0.7, 0.7], front_r: [0.7, -0.7], hind_l: [-0.7, 0.7], hind_r: [-0.7, -0.7] };
function swingBump(u, swing, lead = 0.08) {   // 그 다리가 공중에 있는 구간(앞뒤로 lead 만큼 넓힘)에서 1, 가장자리는 부드럽게
  u = (((u + lead) % 1) + 1) % 1;
  const w = swing + 2 * lead;
  if (u > w) return 0;
  const k = Math.min(u / lead, (w - u) / lead, 1);
  return k * k * (3 - 2 * k);
}
// 몸을 (sx, sy) 만큼 옮기려면 디딘 발을 반대로 밀어야 함 → 각 다리 yaw 를 발 접선 방향으로 돌림
function shiftYaw(ctrl, t, g, amp) {
  let sx = 0, sy = 0;
  for (const leg in FOOT_DIR) {
    const b = swingBump(t / g.period + g.offset[leg], g.swing);
    sx -= g.shift * FOOT_DIR[leg][0] * b; sy -= g.shift * FOOT_DIR[leg][1] * b;
  }
  for (const leg in MOUNT) {
    const a = MOUNT[leg] * Math.PI / 180;
    ctrl[IDX[leg]] += -(sx * -Math.sin(a) + sy * Math.cos(a)) / REACH[leg] * amp;
  }
}
// 네 다리 제어값 쓰기. amp(0..1)로 걸음 전체 크기를 키우고 줄임
function legs(ctrl, t, g, amp) {
  for (const leg in IDX) {
    const i = IDX[leg], side = leg.endsWith('_l') ? 1 : -1;
    const [fwd, lift] = phase(t / g.period + g.offset[leg], g.swing);
    const k = g.stride[leg] * (g.reach ?? 1) * amp, L = g.lift * amp;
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
  if (g.shift) shiftYaw(ctrl, t, g, amp);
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

// ===== 궤도 거북이 도우미: 액추에이터 0..14 = 다리·목(위 엔진), 15 = left_drive, 16 = right_drive (rad/s, -11..11)
// 다리 서보의 0점은 '살짝 접어 든 자세'라 걸음 동작을 그대로 줘도 발이 땅에 닿지 않습니다 (배 아래 궤도로 이동).
const TR = 0.031, TMAXW = 11, TTRACK = 0.42;    // 바퀴 반지름, 최대 궤도 속도, 유효 궤도 간격(미끄럼 포함)
const yaw = (q) => Math.atan2(2 * (q[3] * q[6] + q[4] * q[5]), 1 - 2 * (q[5] * q[5] + q[6] * q[6]));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function drive(data, v, w) {                     // v m/s (+ 앞), w rad/s (+ 왼쪽)
  let l = (v - w * TTRACK / 2) / TR, r = (v + w * TTRACK / 2) / TR;
  const s = Math.max(1, Math.abs(l) / TMAXW, Math.abs(r) / TMAXW);
  data.ctrl[15] = l / s; data.ctrl[16] = r / s;
}
// 실제 이동에 맞춘 다리 흉내: 전진·후진·회전 속도에 따라 걸음 종류와 빠르기를 고름
const STEP_V = 0.12;                             // 이 속도(m/s)에서 걸음 한 주기 = gait.period
let _ph = 0, _lt = 0;
function mimic(data, t, v, w) {
  const dt = Math.max(0, Math.min(0.05, t - _lt)); _lt = t;
  const turn = Math.abs(w) * TTRACK / 2, mag = Math.max(Math.abs(v), turn);
  const g = Math.abs(v) >= turn ? (v >= 0 ? TROT_FWD : gait(-1, { period: 2.0, swing: 0.45, offset: TROT })) : (w > 0 ? TURN_LEFT : TURN_RIGHT);
  _ph += dt * Math.min(2.5, mag / STEP_V);
  legs(data.ctrl, _ph * g.period / 2, g, Math.min(1, mag / 0.04));
}
let _lastT = -1;
const wasReset = (t) => { const r = t < _lastT; _lastT = t; if (r) { _ph = 0; _lt = 0; } return r; };
// ===== 도우미 끝 =====

// 순서표대로 달리고 돌고 멈추고 숨습니다. 다리는 실제 이동 속도에 맞춰 걷는 흉내를 냅니다.
// v: 전진 속도(m/s, - 후진), w: 회전(rad/s, + 왼쪽), look: 두리번 세기, crouch: 등껍질 속으로 숨기
const PLAN = [
  { dur: 10, v: 0.12, w: 0 },            // 천천히 직진
  { dur: 4, v: 0, w: 0.8 },              // 제자리에서 왼쪽으로
  { dur: 8, v: 0.25, w: 0 },             // 빠르게 직진
  { dur: 4, v: 0, w: 0, look: 0.6 },     // 멈춰서 두리번
  { dur: 10, v: 0.12, w: -0.35 },        // 오른쪽으로 크게 돌기
  { dur: 6, v: 0, w: 0, crouch: 1 },     // 숨기
  { dur: 5, v: -0.08, w: 0 },            // 살금살금 후진
];
let shown = -1;
function control(model, data, t) {
  if (model.nu !== 17) return;
  wasReset(t);
  const total = PLAN.reduce((a, p) => a + p.dur, 0);
  let tt = t % total, k = 0;
  while (tt >= PLAN[k].dur) { tt -= PLAN[k].dur; k++; }
  const p = PLAN[k], e = smooth(Math.min(tt, p.dur - tt));   // 구간 경계에서 1초씩 부드럽게
  const v = (p.v ?? 0) * e, w = (p.w ?? 0) * e;
  drive(data, v, w);
  if (p.crouch) crouch(data.ctrl, smooth(Math.min(tt / 1.5, (p.dur - tt) / 1.5)));
  else { mimic(data, t, v, w); neck(data.ctrl, t, p.look ?? 0.25, p.look ? 3 : 9); }
  if (k !== shown) { shown = k; sim.log('순찰 ' + (k + 1) + '/' + PLAN.length + ' (t=' + t.toFixed(1) + 's)'); }
}