#!/usr/bin/env python3
"""solref 의 (timeconst, dampratio) 를 바꿔 가며 공이 얼마나 튀는지 잽니다 (4장).

    python solref_bounce.py
"""
import sys

import mujoco

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")   # Windows 콘솔(cp949)에서도 한글·기호 출력

XML = """
<mujoco>
  <option timestep="0.001"/>
  <worldbody>
    <geom type="plane" size="1 1 0.1"/>
    <body pos="0 0 1">
      <freejoint/>
      <geom type="sphere" size="0.05" mass="0.1" solref="{a} {b}"/>
    </body>
  </worldbody>
</mujoco>
"""


def bounce(a: float, b: float) -> tuple:
    m = mujoco.MjModel.from_xml_string(XML.format(a=a, b=b))
    d = mujoco.MjData(m)
    hit, peak, pen = False, 0.0, 0.0
    while d.time < 2.0:
        mujoco.mj_step(m, d)
        z = d.qpos[2]
        pen = max(pen, 0.05 - z)          # 바닥을 파고든 최대 깊이
        if z < 0.06:
            hit = True
        if hit:
            peak = max(peak, z - 0.05)
    return peak, pen


def main() -> None:
    print("1 m 에서 떨어뜨린 공 — 첫 충돌 뒤 최고 높이, 최대 관통 깊이")
    for a, b in [(0.02, 1.0), (0.02, 0.5), (0.02, 0.2), (0.005, 1.0), (0.1, 1.0),
                 (-10000, -1), (-10000, -5)]:
        peak, pen = bounce(a, b)
        print(f"  solref=\"{a:g} {b:g}\"  →  튀어 오름 {peak * 100:6.1f} cm   관통 {pen * 1000:6.2f} mm")


if __name__ == "__main__":
    main()
