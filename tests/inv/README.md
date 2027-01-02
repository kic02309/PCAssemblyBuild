# Inven 음성 재고조사 시험 (v38.00)

가짜 컴퓨존 목록·상세 화면과 가짜 저장 서버로 `cz_inv.js`의 음성 재고조사를 시험합니다. 실제 컴퓨존에는 아무것도 저장하지 않습니다.

    npm i jsdom@24
    node tests/inv/run.js            # 말 알아듣기 · 비교 · 모아서 저장 (부품)
    node tests/inv/run2.js           # 다른 상품 화면 · 저장 실패 · 중간에 멈춤
    node tests/inv/run3.js           # 음성 테스트 버튼 (저장 안 됨 · 실제 기록과 안 섞임)
    TAB=iworks node tests/inv/run4.js   # 본체(아이웍스) 칸
    node tests/inv/run5.js           # 손으로 입력하는 기존 화면 그대로
    TAB=recom node tests/inv/run4r.js   # 본체(추천조립) 칸
    node tests/inv/run6.js           # 구역 카드 (전산 N개 중 M개)
    node tests/inv/run7.js           # 말한 시각
    node tests/inv/run8.js           # 말하는 동안만 로그인 유지 요청
    node tests/inv/run9.js           # 손으로 친 것(엔터/넣기) vs 음성(잠깐 멈추면 자동)
    node tests/inv/run10.js          # 최종값 불러오기 (미리보기 · 못 찾음 · 여럿 · 다른 분류 · 저장)
