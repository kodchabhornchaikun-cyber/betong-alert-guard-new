"""
test_integration_live.py — ทดสอบแบบเชื่อมต่อ Earth Engine จริง (integration test)

ต่างจาก test_config.py/test_api.py ตรงที่ไฟล์นี้เรียก Earth Engine ผ่านเครือข่ายจริง
จึงต้องมีเครดิต Earth Engine ที่ใช้งานได้จริง (ตั้งค่าผ่าน .env หรือ environment
variables — ดู README.md หัวข้อ "การยืนยันตัวตน") และจะถูกข้าม (skip) โดยอัตโนมัติ
ถ้าไม่ได้ตั้งค่า RUN_GEE_INTEGRATION_TESTS=1 เพื่อไม่ให้ CI/รัน pytest ปกติล้มเหลว
เพราะขาดเครดิต

วิธีรัน (ต้อง authenticate ไว้ก่อนแล้ว):
    RUN_GEE_INTEGRATION_TESTS=1 EE_PROJECT=your-project pytest tests/test_integration_live.py -v
"""

from __future__ import annotations

import os

import pytest

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_GEE_INTEGRATION_TESTS") != "1",
    reason="ข้ามการทดสอบแบบเชื่อมต่อจริง — ตั้งค่า RUN_GEE_INTEGRATION_TESTS=1 เพื่อรัน (ต้องมีเครดิต Earth Engine จริง)",
)


@pytest.fixture(scope="module")
def aoi():
    from betong_landslide import auth
    from betong_landslide.config import AOIConfig, get_settings

    settings = get_settings()
    settings.validate()
    auth.initialize_earth_engine(project=settings.ee_project, service_account_key=settings.ee_service_account_key)
    return AOIConfig().to_geometry()


def test_srtm_terrain_returns_expected_bands(aoi):
    from betong_landslide.sources.srtm import get_srtm_terrain

    terrain = get_srtm_terrain(aoi)
    band_names = terrain.bandNames().getInfo()
    assert set(band_names) == {"elevation", "slope", "aspect"}


def test_chirps_rainfall_returns_positive_values(aoi):
    import ee

    from betong_landslide.sources.chirps import get_chirps_cumulative_rainfall

    rainfall = get_chirps_cumulative_rainfall(aoi, "2026-05-01", "2026-05-31")
    stats = rainfall.reduceRegion(
        reducer=ee.Reducer.mean(), geometry=aoi, scale=5000, maxPixels=1e9
    ).getInfo()
    assert stats["rainfall_cumulative_mm"] >= 0
