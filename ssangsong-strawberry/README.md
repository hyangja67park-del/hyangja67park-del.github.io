# 쌍송유기농딸기체험농장 공식 홈페이지

경기도 남양주시 조안면 북한강로 585, 쌍송유기농딸기체험농장(대표 이향교)의 홈페이지입니다.

- 주소: https://hyangja67park-del.github.io/ssangsong-strawberry/
- 구성: `index.html` + `assets/css/style.css` + `assets/js/main.js` (정적 페이지, GitHub Pages)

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

## 제작

온기웹 스튜디오 (2026-12)
