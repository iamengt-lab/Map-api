# 어디까지

OpenStreetMap에서 실제 장소를 검색하고 자동차 경로 거리와 예상 시간을 확인하는 웹앱입니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## Vercel 배포

GitHub에 저장소를 올린 뒤 Vercel에서 **Add New → Project**를 선택해 저장소를 Import하면 됩니다. 프레임워크는 Vite, 빌드 명령은 `npm run build`, 출력 디렉터리는 `dist`로 설정되어 있습니다. 환경 변수나 Redis 설정은 필요하지 않습니다.

## 데이터 제공

- 장소 검색: [OpenStreetMap Nominatim](https://nominatim.org/)
- 자동차 경로와 거리: [OSRM](https://project-osrm.org/) 공개 데모 서버
- 지도 보기: [OpenStreetMap](https://www.openstreetmap.org/)

지도 데이터 출처를 화면에 표시합니다. 공개 Nominatim 및 OSRM 데모 서버는 사용량과 서비스 정책의 적용을 받으므로, 이 앱은 소규모 사용을 전제로 합니다. 서비스 사용량이 늘어나면 자체 호스팅 또는 별도 제공자로 이전해야 합니다.
