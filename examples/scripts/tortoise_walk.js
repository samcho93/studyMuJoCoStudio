// @name 걷기
// @desc 한 번에 한 다리씩 드는 측면 순서 걸음으로 천천히 걷습니다.
// 에셋 라이브러리의 "로봇 거북이"용 걷기 컨트롤러 (영상과 같은 측면순서 걸음)
// 한 번에 다리 하나만 들고, 순서: 왼뒤 → 오른앞 → 오른뒤 → 왼앞, 한 주기 4초
// 다리를 들기 직전에 몸을 나머지 세 다리 쪽으로 옮겨(무게 옮기기) 좌우로 뒤뚱거리지 않게 합니다.
const PERIOD = 4.0, SWING = 0.2;                // SWING: 한 다리가 공중에 있는 비율 (네 다리가 모두 디디는 틈에 무게를 옮김)
const OFFSET = { hind_l: 0.0, front_l: 0.25, hind_r: 0.5, front_r: 0.75 };
const FRONT_STRIDE = 0.40, FRONT_LIFT = 0.40;   // 앞다리: 어깨 yaw 진폭, 들기
const HIND_STRIDE = 0.45, HIND_YAW = 0.15, HIND_LIFT = 0.40; // 뒷다리: 무릎(기둥) 진폭, yaw 보조, 들기
const SHIFT = 0.05, LEAD = 0.08;                // 무게 옮기기 거리(m), 다리를 들기 얼마나 전부터 옮길지(주기 비율). SHIFT = 0 이면 예전처럼 뒤뚱거림
const MOUNT = { front_l: 30, front_r: -30, hind_l: 150, hind_r: -150 };          // 다리가 붙은 방향 (°)
const REACH = { front_l: 0.21, front_r: 0.21, hind_l: 0.13, hind_r: 0.13 };      // yaw 축에서 발까지 수평 거리 (m)
const FOOT_DIR = { front_l: [0.7, 0.7], front_r: [0.7, -0.7], hind_l: [-0.7, 0.7], hind_r: [-0.7, -0.7] };
// 액추에이터 순서: 앞왼(yaw,pitch,elbow) 앞오른(…) 뒤왼(yaw,pitch,knee) 뒤오른(…) 목(yaw,pitch,extend)
const IDX = { front_l: 0, front_r: 3, hind_l: 6, hind_r: 9 };

function phase(t, leg) {           // [앞뒤 -1..1, 들기 0..1]
  const u = ((t / PERIOD) + OFFSET[leg]) % 1;
  if (u < SWING) { const s = u / SWING; return [-Math.cos(Math.PI * s), Math.sin(Math.PI * s)]; }
  const s = (u - SWING) / (1 - SWING);
  return [1 - 2 * s, 0];
}

function bump(u) {                 // 그 다리가 공중에 있는 구간(앞뒤로 LEAD 만큼 넓힘)에서 1
  u = (((u + LEAD) % 1) + 1) % 1;
  const w = SWING + 2 * LEAD;
  if (u > w) return 0;
  const k = Math.min(u / LEAD, (w - u) / LEAD, 1);
  return k * k * (3 - 2 * k);
}

function control(model, data, t) {
  if (model.nu !== 15) return;     // 로봇 거북이 모델이 아니면 아무것도 하지 않음
  const ramp = Math.min(1, t / 1.5);
  for (const leg of ['front_l', 'front_r']) {
    const side = leg.endsWith('_l') ? 1 : -1, [fwd, lift] = phase(t, leg), i = IDX[leg];
    data.ctrl[i] = -side * FRONT_STRIDE * fwd * ramp;  // 어깨 yaw: 발 앞뒤
    data.ctrl[i + 1] = -FRONT_LIFT * lift * ramp;      // 어깨 pitch: 위팔 들기
    data.ctrl[i + 2] = FRONT_LIFT * lift * ramp;       // 팔꿈치: 아래팔 수직 유지
  }
  for (const leg of ['hind_l', 'hind_r']) {
    const side = leg.endsWith('_l') ? 1 : -1, [fwd, lift] = phase(t, leg), i = IDX[leg];
    data.ctrl[i] = -side * HIND_YAW * fwd * ramp;                     // 고관절 yaw: 보조
    data.ctrl[i + 1] = -HIND_LIFT * lift * ramp;                       // 고관절 pitch: 넓적다리 들기
    data.ctrl[i + 2] = (HIND_STRIDE * fwd + HIND_LIFT * lift) * ramp;  // 무릎: 기둥 앞뒤 + 수직 유지
  }
  // 무게 옮기기: 공중에 뜬(뜰) 다리의 반대쪽으로 몸을 (sx, sy) 옮김 → 디딘 발을 반대로 밀도록 yaw 를 접선 방향으로 더함
  let sx = 0, sy = 0;
  for (const leg in FOOT_DIR) { const b = bump(t / PERIOD + OFFSET[leg]); sx -= SHIFT * FOOT_DIR[leg][0] * b; sy -= SHIFT * FOOT_DIR[leg][1] * b; }
  for (const leg in MOUNT) {
    const a = MOUNT[leg] * Math.PI / 180;
    data.ctrl[IDX[leg]] += -(sx * -Math.sin(a) + sy * Math.cos(a)) / REACH[leg] * ramp;
  }
  data.ctrl[12] = 0.25 * Math.sin(2 * Math.PI * t / 9);      // 고개 두리번
  data.ctrl[13] = 0.10 * Math.sin(2 * Math.PI * t / PERIOD); // 끄덕임
  data.ctrl[14] = 0;                                         // 목 넣고 빼기 (-0.07..0.02)
}