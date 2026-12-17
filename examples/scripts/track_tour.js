// @name 코스 주행
// @desc 직진 → 턱 넘기 → 제자리 회전 → 크게 돌기 → 후진 순서로 달립니다.
// 궤도형 구동부: 좌/우 궤도 속도(rad/s)로 차동 조향합니다.
// 액추에이터 0 = left_drive, 1 = right_drive (범위 -12..12, 1 rad/s ≈ 0.135 m/s)
// 직진 → 턱 넘기 → 제자리 회전 → 경사로 오르기 순서로 달립니다.
const plan = [
  // [지속 시간(s), 왼쪽, 오른쪽]
  [1.0, 0, 0],      // 정지
  [5.0, 7, 7],      // 직진: 턱과 경사로를 넘음
  [1.5, 0, 0],
  [2.0, 6, -6],     // 제자리 오른쪽 회전
  [3.0, 7, 4],      // 왼쪽으로 크게 돌기
  [2.0, -6, -6],    // 후진
];
const total = plan.reduce((a, p) => a + p[0], 0);

function control(model, data, t) {
  if (model.nu !== 2) return;      // 궤도형 구동부가 아니면 아무것도 하지 않음
  let tt = t % total, i = 0;
  while (tt > plan[i][0]) { tt -= plan[i][0]; i++; }
  data.ctrl[0] = plan[i][1];
  data.ctrl[1] = plan[i][2];
}