#!/usr/bin/env python3
"""ex05_arm.xml 로 블록을 집어 옮겨 봅니다 (17장).

관절 목표를 순서표(PLAN)로 주고, 구간마다 smoothstep 으로 부드럽게 이어 줍니다.
갑자기 목표를 바꾸면 position 서보가 큰 힘으로 튀어 블록을 쳐 낼 수 있기 때문입니다.

    python arm_pick.py ../examples/ex05_arm.xml
"""
import sys

import mujoco
import numpy as np

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# [지속 시간(s), yaw, shoulder, elbow, grip]   grip: 0.04 열림, 0 닫힘
PLAN = [
    (1.5, 0.0, 0.61, 0.0, 0.04),   # 블록 위로
    (1.5, 0.0, 0.82, 0.0, 0.04),   # 내려가기
    (1.0, 0.0, 0.82, 0.0, 0.00),   # 집기
    (1.5, 0.0, 0.30, 0.3, 0.00),   # 들어 올리기
    (3.0, 0.45, 0.30, 0.3, 0.00),  # 옆으로 돌리기 (테이블 위 다른 자리)
    (1.5, 0.45, 0.82, 0.0, 0.00),  # 내려놓기
    (1.0, 0.45, 0.82, 0.0, 0.04),  # 놓기
    (1.5, 0.45, 0.40, 0.3, 0.04),  # 손 빼기
]


def smoothstep(s: float) -> float:
    s = min(max(s, 0.0), 1.0)
    return s * s * (3 - 2 * s)


def main(path: str) -> None:
    m = mujoco.MjModel.from_xml_path(path)
    d = mujoco.MjData(m)
    mujoco.mj_resetDataKeyframe(m, d, m.key("ready").id)
    prev = np.array(d.ctrl)
    block = m.body("block").id
    top = 0.0
    for i, (dur, *goal) in enumerate(PLAN):
        goal = np.array(goal)
        t0 = d.time
        while d.time - t0 < dur:
            a = smoothstep((d.time - t0) / (0.8 * dur))   # 구간의 80% 동안 이동, 나머지는 대기
            d.ctrl[:] = prev + (goal - prev) * a
            mujoco.mj_step(m, d)
            top = max(top, d.xpos[block][2])
        prev = goal
        p = d.xpos[block]
        print(f"{i + 1}단계 끝 t={d.time:5.2f}s  블록 ({p[0]:+.3f}, {p[1]:+.3f}, {p[2]:.3f})  "
              f"손 {np.round(d.sensordata[3:6], 3)}")
    print(f"블록 최고 높이 {top:.3f} m (시작 0.225 m)")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../examples/ex05_arm.xml")
