"""test_config.py — ทดสอบค่าคงที่/การตั้งค่าพื้นฐาน (ไม่ต้องพึ่ง Earth Engine)"""

from betong_landslide.config import BETONG_LAT, BETONG_LON, DEFAULT_BUFFER_KM, AOIConfig, get_settings


def test_aoi_config_defaults_to_betong():
    aoi = AOIConfig()
    assert aoi.lon == BETONG_LON
    assert aoi.lat == BETONG_LAT
    assert aoi.buffer_km == DEFAULT_BUFFER_KM


def test_settings_reads_current_environment(monkeypatch):
    """Settings ต้องอ่านค่าตอนสร้างอินสแตนซ์ ไม่ใช่ตอน import โมดูลครั้งแรก"""
    monkeypatch.setenv("EE_PROJECT", "unit-test-project")
    monkeypatch.setenv("API_PORT", "9001")

    settings = get_settings()

    assert settings.ee_project == "unit-test-project"
    assert settings.api_port == 9001


def test_settings_validate_raises_without_project(monkeypatch):
    monkeypatch.setenv("EE_PROJECT", "")
    settings = get_settings()

    try:
        settings.validate()
    except ValueError:
        return
    raise AssertionError("ควรต้อง raise ValueError เมื่อไม่มี EE_PROJECT")
