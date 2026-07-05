"""test_sync_locations.py — ทดสอบ pure logic ของ sync_locations.py (ไม่ต้องพึ่ง Earth Engine/Supabase)"""

from sync_locations import generate_mock_values, scale_soil_moisture_pct


def test_scale_soil_moisture_pct_none_passthrough():
    assert scale_soil_moisture_pct(None) is None


def test_scale_soil_moisture_pct_scales_linearly():
    assert scale_soil_moisture_pct(0) == 0
    assert scale_soil_moisture_pct(25) == 50
    assert scale_soil_moisture_pct(50) == 100


def test_scale_soil_moisture_pct_clamps_out_of_range():
    assert scale_soil_moisture_pct(100) == 100  # เกิน SOIL_MOISTURE_MAX_MM -> clamp ที่ 100
    assert scale_soil_moisture_pct(-5) == 0      # ติดลบ -> clamp ที่ 0


def test_generate_mock_values_within_expected_ranges():
    # สุ่มหลายรอบเพื่อลดโอกาสที่ค่าขอบเขต (edge case) จะหลุดผ่านการทดสอบโดยบังเอิญ
    for _ in range(200):
        values = generate_mock_values()
        assert 1 <= values["slope"] <= 60
        assert 0 <= values["rainfall"] <= 250
        assert 0 <= values["ndvi"] <= 1
        assert 0 <= values["ndmi"] <= 1
        assert 0 <= values["soil_moisture"] <= 100
        assert 78 <= values["confidence"] <= 97
