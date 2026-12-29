# 응모 레이더
경품 응모와 체험단 방문·후기 마감 관리를 위한 무료 정적 웹 앱입니다.
- GitHub Pages에서 설치 없이 이용
- 검색, 마감·로그인·SNS 조건 필터, 응모 및 체험단 상태 관리
- ICS 캘린더 다운로드, JSON 백업/복원
- 브라우저 localStorage에만 개인 기록 저장. 기기 간 자동 동기화는 지원하지 않습니다.
- 공개 JSON 피드 [날마다.이벤트](https://event.nalmada.net/events.json) ([연동 문서](https://event.nalmada.net/llms.txt))를 읽기 전용으로 연결합니다. 연결 실패 시 배포 시점의 공개 캐시로 넘어가며 기존 기록을 보존합니다. 수집 정보의 정확성은 원문을 확인하세요.
- 별도 서버, AI API, 자동 응모, 계정 및 결제 기능 없음.

로컬 개발: `python3 -m http.server 8765`, 테스트: `node test.mjs && node test-feed.mjs`.
개인 백업이나 개인 응모 이력을 공개 저장소에 커밋하지 마세요.
