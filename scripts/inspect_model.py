#!/usr/bin/env python3
"""모델 한 개를 컴파일해 크기와 인덱스 배치를 표로 보여 줍니다 (3장·12장).

    python inspect_model.py ../examples/ex05_arm.xml
"""
import sys

import mujoco

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")   # Windows 콘솔(cp949)에서도 한글·기호 출력

JTYPE = {0: "free", 1: "ball", 2: "slide", 3: "hinge"}
QSIZE = {0: 7, 1: 4, 2: 1, 3: 1}
VSIZE = {0: 6, 1: 3, 2: 1, 3: 1}


def main(path: str) -> None:
    m = mujoco.MjModel.from_xml_path(path)
    print(f"모델: {path}")
    print(f"  nq={m.nq}  nv={m.nv}  nu={m.nu}  nbody={m.nbody}  ngeom={m.ngeom}  "
          f"nsensordata={m.nsensordata}  timestep={m.opt.timestep}")
    print(f"  총 질량 = {sum(m.body_mass):.4g} kg")

    print("\n관절            종류    qpos 칸        qvel 칸")
    for j in range(m.njnt):
        t = int(m.jnt_type[j])
        qa, va = m.jnt_qposadr[j], m.jnt_dofadr[j]
        name = mujoco.mj_id2name(m, mujoco.mjtObj.mjOBJ_JOINT, j) or f"(joint {j})"
        print(f"  {name:14s} {JTYPE[t]:6s}  [{qa}..{qa + QSIZE[t] - 1}]{'':6s} [{va}..{va + VSIZE[t] - 1}]")

    print("\n액추에이터       ctrl 칸  ctrlrange")
    for a in range(m.nu):
        name = mujoco.mj_id2name(m, mujoco.mjtObj.mjOBJ_ACTUATOR, a) or f"(actuator {a})"
        lo, hi = m.actuator_ctrlrange[a]
        print(f"  {name:14s} [{a}]      {lo:g} .. {hi:g}")

    print("\n센서             sensordata 칸")
    for s in range(m.nsensor):
        name = mujoco.mj_id2name(m, mujoco.mjtObj.mjOBJ_SENSOR, s) or f"(sensor {s})"
        adr, dim = m.sensor_adr[s], m.sensor_dim[s]
        print(f"  {name:14s} [{adr}..{adr + dim - 1}]")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        raise SystemExit(1)
    main(sys.argv[1])
