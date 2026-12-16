#!/usr/bin/env python3
"""ex04_cartpole.xml 을 상태 되먹임(PD) 으로 세워 봅니다 (16장).

    python cartpole_balance.py ../examples/ex04_cartpole.xml
"""
import sys

import mujoco

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")   # Windows 콘솔(cp949)에서도 한글·기호 출력

K = dict(th=60.0, w=12.0, x=2.0, v=4.0)   # 16장에서 찾는 이득


def main(path: str) -> None:
    m = mujoco.MjModel.from_xml_path(path)
    d = mujoco.MjData(m)
    mujoco.mj_resetDataKeyframe(m, d, m.key("tilted").id)   # 0.1 rad 기운 채 시작
    worst = 0.0
    while d.time < 10.0:
        x, th, v, w = d.sensordata[:4]
        d.ctrl[0] = K["th"] * th + K["w"] * w + K["x"] * x + K["v"] * v
        mujoco.mj_step(m, d)
        worst = max(worst, abs(d.qpos[1]))
        if int(round(d.time / m.opt.timestep)) % 1000 == 0:
            print(f"t={d.time:5.2f}s  x={d.qpos[0]:+.3f} m  θ={d.qpos[1]:+.4f} rad  F={d.ctrl[0]:+.2f} N")
    print(f"최대 기울기 {worst:.3f} rad, 마지막 θ = {d.qpos[1]:+.4f} rad")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../examples/ex04_cartpole.xml")
