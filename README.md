# MuJoCo Studio 강좌

로봇 연구와 강화학습에서 널리 쓰이는 물리 엔진 **MuJoCo** 를, 설치 없이 브라우저에서 돌아가는
[MuJoCo Studio](https://samcho93.github.io/mujoco-studio/) 로 배우는 한국어 강좌입니다.

**강좌 사이트:** https://samcho93.github.io/studyMuJoCoStudio/

## 구성 (23장, 6부)

| 부 | 장 | 내용 |
| --- | --- | --- |
| PART 1 MuJoCo 이해하기 | 1–5 | MuJoCo 란, 시뮬레이션 루프와 적분기, mjModel·mjData 와 일반화 좌표, 소프트 제약 접촉, 구동기·센서·텐던·equality |
| PART 2 기술적 접근 | 6–9 | MJCF 문법, 질량·관성·충돌 형상 설계, 안정적인 시뮬레이션, 모델 개발 워크플로 |
| PART 3 MuJoCo Studio 기본 | 10–13 | 시작하기, 뷰어, 플레이그라운드, MJCF 에디터 |
| PART 4 MJCF 파일 만들기 실습 | 14–18 | 떨어지는 물체, 진자, 카트폴, default 클래스 로봇팔, 이동 로봇과 환경 |
| PART 5 제어와 모델 가져오기 | 19–20 | 컨트롤러 스크립트, 라이브러리·URDF·CAD·도구 모음 |
| PART 6 프로젝트와 확장 | 21–23 | 궤도 차량 자율 주행, 로봇 거북이, 파이썬 MuJoCo · 용어집 |

## 폴더

```text
content/          강좌 원고 (마크다운) + curriculum.json (목차)
examples/         실습 MJCF 완성본 7개 (14–18장)
scripts/          파이썬 검증·예제 스크립트 (mujoco>=3.1)
assets/           CSS, JS(진행률·테마), 스크린샷
lessons/, index.html, examples/index.html   ← build.py 가 만드는 결과물
build.py          표준 라이브러리만 쓰는 정적 사이트 빌더
```

## 로컬에서 빌드·미리보기

```bash
python build.py            # content/*.md → lessons/*.html, index.html, examples/index.html
python build.py --serve    # 빌드 후 http://localhost:8000
```

원고 문법: 일반 마크다운(제목, 목록, 표, 코드) + 다음 확장.

| 문법 | 뜻 |
| --- | --- |
| `:::tip 제목` … `:::` | 콜아웃 (`tip`, `info`, `warn`, `danger`, `check`, `task`) |
| `@btn[주소] 라벨` | 버튼 링크 |
| `@fig[이름] 캡션` | `content/figures/이름.svg` 를 그림으로 삽입 |
| `~/경로` | 사이트 루트 기준 경로 |

## 예제와 스크립트 실행

```bash
pip install -r scripts/requirements.txt
cd scripts
python inspect_model.py ../examples/ex05_arm.xml   # 인덱스 표
python integrator_energy.py                        # 2장: 적분기 비교
python solref_bounce.py                            # 4장: 반발과 관통
python cartpole_balance.py                         # 16장: 카트폴 세우기
python arm_pick.py                                 # 17장: 집어 옮기기
```

예제 MJCF 는 MuJoCo Studio 상단 **열기** 로 바로 열 수 있습니다. 강좌 본문의 수치(진자 주기, 마찰 실험,
반발 높이, 카트폴 이득 등)는 모두 이 스크립트들로 실제로 측정한 값입니다.

## 배포

`main` 브랜치 루트를 GitHub Pages 로 서비스합니다. 원고를 고친 뒤 `python build.py` 로 다시 만들고 결과물까지 커밋하세요.
