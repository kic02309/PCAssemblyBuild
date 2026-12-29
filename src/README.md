# 웹업무데이터 조각

`index.html` 은 이 폴더의 조각을 이어 붙여 만든 결과입니다. **고칠 때는 조각만 고치고, `index.html` 은 직접 고치지 않습니다.**

    node tools/pieces.js join          # 조각 → index.html (고친 뒤 · 배포 전)
    node tools/pieces.js check         # 둘이 한 글자도 안 다른지 확인
    node tools/pieces.js pull <파일>   # index.html 만 고친 버전을 조각에 나눠 담기
    node tools/pieces.js list          # 조각 목록

- `_main.part` : 뼈대 + 아직 안 옮긴 부분. `@@폴더/파일@@` 자리에 조각이 들어갑니다.
- `.js` 조각은 서로 이름을 같이 씁니다 (한 덩어리로 합쳐져 돌아감). `line/ stock/ quality/` 는 큰 화면 코드 안의 일부입니다.
- `css/` 조각은 **순서가 중요**합니다 (뒤의 것이 앞의 것을 덮어씀). 순서를 바꾸지 않습니다.
