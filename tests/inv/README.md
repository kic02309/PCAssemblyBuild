# Inven 음성 재고조사 시험 (v38.00)

가짜 컴퓨존 목록·상세 화면과 가짜 저장 서버로 `cz_inv.js`의 음성 재고조사를 시험합니다. 실제 컴퓨존에는 아무것도 저장하지 않습니다.

    npm i jsdom@24
    node tests/inv/run.js            # 말 알아듣기 · 비교 · 모아서 저장 (부품)
    node tests/inv/run2.js           # 다른 상품 화면 · 저장 실패 · 중간에 멈춤
    node tests/inv/run3.js           # 음성 테스트 버튼 (저장 안 됨 · 실제 기록과 안 섞임)
    TAB=iworks node tests/inv/run4.js   # 본체(아이웍스) 칸
    node tests/inv/run5.js           # 손으로 입력하는 기존 화면 그대로
