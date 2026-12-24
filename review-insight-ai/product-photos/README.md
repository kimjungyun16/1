# 샘플 제품 사진

`frontend/public/products/`의 사진 3장은 실제 제품이 아니라 3D 모델을 물리 기반 렌더러(Mitsuba 3)로 촬영한 이미지입니다.
다시 만들려면 `pip install mitsuba pyoidn pillow numpy` 후 `python shot.py cream,tube,ampoule 1200 900 256`, `python final.py cream,tube,ampoule`을 실행합니다. 글꼴과 저장 경로는 스크립트 안의 `FD`, `d` 값을 환경에 맞게 바꾸세요.
