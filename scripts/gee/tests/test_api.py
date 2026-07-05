"""
test_api.py — ทดสอบ REST API ในระดับ "รูปร่าง" (routing/validation/response schema)

ใช้การยืนยันตัวตนปลอม (ดู conftest.py) จึงรันได้โดยไม่ต้องมีเครดิต Earth Engine จริง
แต่ก็หมายความว่า endpoint ที่ต้องเรียกข้อมูลจริงจาก Earth Engine (เช่น tiles/*,
landslide/candidates) จะทดสอบได้แค่ path การตรวจสอบ input (validation) เท่านั้น —
การทดสอบผลลัพธ์จริงอยู่ใน test_integration_live.py
"""

from fastapi.testclient import TestClient

from api import app


def test_health_reports_initialized():
    with TestClient(app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["ee_initialized"] is True
        assert body["project"] == "test-project"


def test_tiles_sentinel2_ndvi_requires_dates():
    with TestClient(app) as client:
        resp = client.get("/api/v1/tiles/sentinel2-ndvi")  # ไม่ส่ง start_date/end_date
        assert resp.status_code == 422


def test_tiles_srtm_terrain_rejects_invalid_band():
    with TestClient(app) as client:
        resp = client.get("/api/v1/tiles/srtm-terrain", params={"band": "not-a-real-band"})
        assert resp.status_code == 422


def test_export_request_rejects_invalid_dataset():
    with TestClient(app) as client:
        resp = client.post(
            "/api/v1/export/geotiff",
            json={"dataset": "not-a-real-dataset", "start_date": "2026-05-01", "end_date": "2026-06-01"},
        )
        assert resp.status_code == 422


# หมายเหตุ: GET /api/v1/export/status/{job_id} เมื่อ job_id ไม่ใช่ local job ที่รู้จัก
# จะ fallback ไปเรียก ee.data.getTaskStatus ซึ่งต้องเชื่อมต่อ Earth Engine จริง —
# เคสนั้นถูกทดสอบใน test_integration_live.py แทน เพราะการยืนยันตัวตนปลอมในไฟล์นี้
# ไม่ได้ initialize ee client จริง จึงครอบคลุม path นี้ในระดับ unit test ไม่ได้
