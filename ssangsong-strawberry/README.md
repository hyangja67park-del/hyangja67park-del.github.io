# 쌍송 무농약 딸기체험농장 공식 홈페이지

경기도 남양주시 조안면 북한강로 585 (송촌리 98-4), 쌍송 무농약 딸기체험농장(대표 이향교)의 홈페이지입니다.

- 주소: https://ssangsong.kr/
- 구성: `index.html` + `assets/css/style.css` + `assets/js/main.js` (정적 페이지, GitHub Pages)
- 체험: 12월~6월, 하루 두 번(오전 11시·오후 2시), 그 외 시간은 전화 예약
- 요금(1월 기준): 어린이·성인 18,000원 / 24개월~7세 15,000원 / 24개월 미만 무료

## 문구 고치기

화면에 보이는 문장은 모두 `index.html` 안에 있습니다. `<section>` 단위로 묶여 있어
찾기(Ctrl+F)로 해당 부분을 고치면 됩니다. 사진은 `assets/img/`에 있고, 사진을 바꿀 때는
같은 파일 이름으로 덮어쓰면 됩니다.

## 예약 신청서

`index.html`의 `#book` 섹션에 있습니다. 신청 내용은 서버로 저장되지 않고,
화면에서 정리한 뒤 **문자(sms:)** 로 농장 휴대폰(010-5350-8245)에 보내는 방식입니다.
봇 스팸을 막기 위해 숨김 필드와 입력 검증이 들어 있습니다.

## 검색 등록

- `sitemap.xml`, `robots.txt`, `llms.txt` 포함
- 구조화 데이터: `LocalBusiness` + `TouristAttraction`, `FAQPage`

## 사진 출처

- `assets/img/visitors-2013.webp` — 옛 체험갤러리 2013년 게시물(박준형·김지혜 부부 방문)
- 나머지 `hero-aisle`·`pack-500g`·`berry-macro`·`picking`·`flower`·`rows`·`growing`·`hand` — 2026년 12월 농장 촬영

## 제작

온기웹 스튜디오 (2026-12)

## 2026-12-16 수정

- 주소를 `송촌리 98-4`(지번)로 통일 — 도로명 `북한강로 585`와 함께 표기

## 2026-12-21 수정

- 사업자등록증상 도로명 주소(`경기도 남양주시 조안면 북한강로 585`)를 앞에 두고 지번 `(송촌리 98-4)`를 괄호로 병기 — 화면·검색설명·JSON-LD·llms.txt·OG 그림
- 대표 주소를 새 도메인 `https://ssangsong.kr/`(가비아)으로 전환 (canonical·og·JSON-LD·sitemap·robots·llms)
- 옛 홈페이지 메인 배너 아이 사진(`girl-berry.webp`) 삭제 — 사장님 확인 결과 손녀가 아니어서 사이트에서 뺌

## 2026-12-22 수정

- 파비콘 추가: 루트 `favicon.ico`(16·32·48 멀티), `favicon-48x48.png`·`favicon-96x96.png`·`favicon-192x192.png`, `apple-touch-icon.png`(180×180) — `assets/img/favicon.svg` 원본을 그대로 변환
- 네이버 서치어드바이저 소유확인 파일 `naver9c446828ceb78fcbb1fe8ca53a729c6e.html`을 사이트 루트에 포함
