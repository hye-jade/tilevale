# 이음마을 / Tilevale

친구들이랑 온라인으로 하는 타일 놓기 보드게임 (정적 사이트, PeerJS P2P). 2~5명, 혼자면 봇과.

- `index.html` — 게임 화면 전체 (홈·로비·보드·결과, 음성 채팅, 효과음·음악)
- `en.html` — 영어 버전 (`python3 tools/mk_en.py`로 index.html에서 생성 · 링크 미리보기가 영어로 나오게)
- `engine.js` — 규칙·타일·점수·봇 (DOM 없음, Node에서도 돌아감)
- `render.js` — 타일 그림 합성 (바닥 질감 + 성벽·길·강 + 스프라이트)
- `music.js` — 테마별 배경음악 (샘플 악기 편곡: 동화=오르골·하프·현악·플루트, 중세=덜시머·류트·리코더·첼로 드론·프레임 드럼, 조선=굿거리 장단·가야금·대금·저음)
- `assets/sound/` — 악기 샘플: [FluidR3 GM](https://github.com/gleitz/midi-js-soundfonts) 사운드폰트, CC BY 3.0
- `assets/` — 그림 (Figma AI 이미지 생성으로 만든 판타지 동화풍 일러스트)
- `api/report.js` — 버그 제보 → 이 저장소 이슈 (`bug-report` 라벨)
- `api/log.js` — 플레이 기록 → 이 저장소 월별 이슈 댓글 (`play-log` 라벨, 저장소가 비공개일 때만)

## 규칙
- 기본: 72장 (성·길·수도원(버섯집)·들판)
- 확장 1 🌊 강: 강 타일 12장을 먼저 이어 붙임
- 확장 2 🏰 여관과 대성당: 10장 + 큰 미플 (여관 길 ×2, 대성당 성 ×3, 못 끝내면 0점)

## 테마
동화 / 중세 / 조선 — 그림·건물·미플 의상·UI·음악이 함께 바뀜 (플레이어마다 따로 선택)

## 배포
Vercel에서 GitHub 저장소 import. 환경 변수 `GITHUB_TOKEN` (이 저장소 Issues: Read and write 권한만 있는 fine-grained 토큰)을 넣으면 버그 제보·플레이 기록이 켜짐.
`/ko`, `/en` 경로로 언어별 링크 공유 가능.
