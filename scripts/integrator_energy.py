#!/usr/bin/env python3
"""적분기 비교 두 가지 (2장).

1) 감쇠 없는 단진자의 에너지가 적분기·timestep 에 따라 얼마나 새는지
2) 가벼운 링크를 속도 이득(kv)이 큰 position 서보로 잡을 때 Euler 가 발산하는지

    python integrator_energy.py
"""
import sys

import mujoco

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")   # Windows 콘솔(cp949)에서도 한글·기호 출력

XML = """
<mujoco>
  <option timestep="{dt}" integrator="{integ}"/>
  <worldbody>
    <body>
      <joint type="hinge" axis="0 1 0"/>
      <geom type="sphere" pos="0 0 -0.5" size="0.03" mass="1"/>
    </body>
  </worldbody>
</mujoco>
"""


def energy_drift(integ: str, dt: float, seconds: float = 20.0) -> float:
    m = mujoco.MjModel.from_xml_string(XML.format(dt=dt, integ=integ))
    m.opt.enableflags |= mujoco.mjtEnableBit.mjENBL_ENERGY   # 에너지 계산 켜기
    d = mujoco.MjData(m)
    d.qpos[0] = 1.0                                         # 약 57도 들고 시작
    mujoco.mj_forward(m, d)
    e0 = d.energy.sum()
    while d.time < seconds:
        mujoco.mj_step(m, d)
    return (d.energy.sum() - e0) / abs(e0) * 100


SERVO = """
<mujoco>
  <option timestep="0.005" integrator="{integ}"/>
  <worldbody>
    <body>
      <joint name="j" type="hinge" axis="0 1 0"/>
      <geom type="capsule" fromto="0 0 0 0.2 0 0" size="0.01" mass="0.05"/>
    </body>
  </worldbody>
  <actuator><position joint="j" kp="5" kv="{kv}"/></actuator>
</mujoco>
"""


def servo_result(integ: str, kv: float) -> str:
    m = mujoco.MjModel.from_xml_string(SERVO.format(integ=integ, kv=kv))
    d = mujoco.MjData(m)
    d.ctrl[0] = 1.0                                         # 목표 1 rad
    while d.time < 3.0:
        mujoco.mj_step(m, d)
        if not abs(d.qpos[0]) < 100:
            return "발산"
    return f"{d.qpos[0]:.3f} rad"


def main() -> None:
    print("20초 뒤 전체 에너지 변화율 (%)  — 0 에 가까울수록 정확")
    print(f"{'적분기':14s}" + "".join(f"dt={dt:<8g}" for dt in (0.01, 0.005, 0.002, 0.001)))
    for integ in ("Euler", "implicitfast", "implicit", "RK4"):
        row = "".join(f"{energy_drift(integ, dt):+9.3f} " for dt in (0.01, 0.005, 0.002, 0.001))
        print(f"{integ:14s}{row}")

    print("\n관성 6.7e-4 kg·m² 링크, dt=0.005, 목표 1 rad 에 position 서보 — 3초 뒤 각도")
    for kv in (0.1, 0.3, 1, 5):
        print(f"  kv={kv:<4g}  Euler: {servo_result('Euler', kv):>10s}   implicitfast: {servo_result('implicitfast', kv):>10s}")


if __name__ == "__main__":
    main()
