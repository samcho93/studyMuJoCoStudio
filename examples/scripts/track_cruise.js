// @name 정속 주행 (속도 PI)
// @desc 경사·턱에서도 속도를 일정하게 유지합니다.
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

// 경사로를 오르거나 턱을 넘을 때 속도가 떨어지지 않도록, 실제 전진 속도(센서)를 재서 궤도 속도를 보정합니다.
//   궤도 속도 = 목표/R (앞먹임) + KP·오차 + KI·∫오차
// 그래프 패널에서 chassis_vel 의 첫 값을 띄워 목표 속도와 비교해 보세요. KI = 0 으로 두면 오르막에서 처집니다.
const TARGET = 0.5, KP = 8, KI = 6;
let integ = 0, last = 0, lastLog = 0;
function control(model, data, t) {
  if (model.nu !== 2) return;
  if (wasReset(t)) { integ = 0; last = 0; lastLog = 0; }
  const dt = Math.max(0, t - last); last = t;
  const vx = data.sensordata[3], e = TARGET - vx;
  integ = clamp(integ + e * dt, -8 / Math.max(KI, 1e-6), 8 / Math.max(KI, 1e-6));   // 적분 포화 방지
  const u = TARGET / R + KP * e + KI * integ;
  const steer = -3 * wrap(yaw(data.qpos));                                   // 방향은 x축 유지
  const s = steer * TRACK / 2 / R;
  data.ctrl[0] = clamp(u - s, -MAXW, MAXW); data.ctrl[1] = clamp(u + s, -MAXW, MAXW);
  if (t - lastLog > 1) { lastLog = t; sim.log('t=' + t.toFixed(1) + ' 속도 ' + vx.toFixed(2) + ' m/s (목표 ' + TARGET + ')'); }
}