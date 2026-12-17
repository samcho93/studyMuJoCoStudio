// @name 키보드 조종
// @desc 3D 뷰를 한 번 클릭한 뒤 키보드로 조종합니다.
// @keys W/S 전진·후진, A/D 회전, Shift 빠르게
// ===== 궤도형 구동부 공통 도우미 =====
// 액추에이터: 0 = left_drive, 1 = right_drive (궤도 속도 rad/s, -12..12)
// 센서: sensordata[0..2] 차체 위치, [3..5] 차체 속도(차체 기준, [3]=전진), [6..8] 자이로(rad/s), [9],[10] 좌/우 궤도 속도
const R = 0.135, MAXW = 12, TRACK = 0.72;          // 바퀴 반지름, 최대 궤도 속도, 유효 궤도 간격
const yaw = (q) => Math.atan2(2 * (q[3] * q[6] + q[4] * q[5]), 1 - 2 * (q[5] * q[5] + q[6] * q[6])); // qpos[3..6] 쿼터니언
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// 원하는 전진 속도 v(m/s)와 회전 속도 w(rad/s, + = 왼쪽)를 좌/우 궤도 속도로 바꿔 넣음 (차동 조향)
function drive(data, v, w) {
  let l = (v - w * TRACK / 2) / R, r = (v + w * TRACK / 2) / R;
  const s = Math.max(1, Math.abs(l) / MAXW, Math.abs(r) / MAXW);
  data.ctrl[0] = l / s; data.ctrl[1] = r / s;
}
// 시뮬레이션을 리셋하면(t가 줄어들면) 상태 변수를 초기화하기 위한 도우미
let _lastT = -1;
const wasReset = (t) => { const r = t < _lastT; _lastT = t; return r; };
// ===== 도우미 끝 =====

// 키보드로 직접 운전합니다. (뷰 화면을 한 번 클릭한 뒤)
//   W / S : 전진 / 후진      A / D : 왼쪽 / 오른쪽 회전      Shift : 빠르게
// 화살표 →, Space, F 키는 플레이그라운드 단축키(한 단계 / 재생 / 화면 맞춤)라 쓰지 않습니다.
const SPEED = 0.6, FAST = 1.4, TURN = 1.6;   // m/s, m/s, rad/s
const ACCEL = 2.0;                            // 가속 정도 (클수록 즉각 반응)
// 키보드 상태는 실행기(sim.key)가 관리합니다 — 3D 뷰를 한 번 클릭한 뒤 누르세요
const keys = new Proxy({}, { get: (_, k) => (k === 'used' ? sim.keyUsed : sim.key(String(k))) });
let v = 0, w = 0, last = 0;
function control(model, data, t) {
  if (model.nu !== 2) return;
  if (wasReset(t)) { v = 0; w = 0; }
  const dt = Math.max(0, t - last); last = t;
  const tv = ((keys.w ? 1 : 0) - (keys.s ? 1 : 0)) * (keys.shift ? FAST : SPEED);
  const tw = ((keys.a ? 1 : 0) - (keys.d ? 1 : 0)) * TURN;
  const a = 1 - Math.exp(-ACCEL * dt * 3);
  v += (tv - v) * a; w += (tw - w) * a;
  drive(data, v, w);
}