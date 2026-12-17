// @name 웨이포인트 따라가기
// @desc 지정한 지점들을 차례로 찾아갑니다 (위치·방향 피드백).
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

// 차체 위치·방향(qpos)으로 목표 지점까지의 방향 오차를 계산해 따라갑니다 (비례 제어).
// 오차가 크면 먼저 제자리에서 돌고, 어느 정도 맞으면 전진합니다. POINTS 를 바꿔 경로를 만들어 보세요.
const POINTS = [[0, -2], [-2, -2], [-2, 0], [0, 0]];   // 2 m 사각형 (장애물 없는 쪽)
const SPEED = 0.6, TOL = 0.25, KP = 2.5;
let i = 0;
function control(model, data, t) {
  if (model.nu !== 2) return;
  if (wasReset(t)) i = 0;
  const q = data.qpos, x = q[0], y = q[1], th = yaw(q);
  let [gx, gy] = POINTS[i], dist = Math.hypot(gx - x, gy - y);
  if (dist < TOL) { i = (i + 1) % POINTS.length; [gx, gy] = POINTS[i]; dist = Math.hypot(gx - x, gy - y); sim.log('웨이포인트 ' + i + ' → (' + gx + ', ' + gy + ')'); }
  const err = wrap(Math.atan2(gy - y, gx - x) - th);
  const v = Math.abs(err) > 0.5 ? 0 : SPEED * Math.cos(err) * Math.min(1, dist / 0.6 + 0.2);
  drive(data, v, clamp(KP * err, -1.5, 1.5));
}