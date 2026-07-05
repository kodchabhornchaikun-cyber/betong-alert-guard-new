"""
conftest.py — ค่าตั้งต้นร่วมกันของชุดทดสอบ (pytest fixtures)

Unit test ใน test_config.py / test_api.py ตรวจสอบ "รูปร่าง" ของโค้ด (validation,
routing, schema) เท่านั้น — ไม่เรียก Earth Engine จริง จึงปลอมการยืนยันตัวตนไว้ที่นี่
เพื่อให้รันได้โดยไม่ต้องมีเครดิต GEE จริงหรือการเชื่อมต่ออินเทอร์เน็ต

การทดสอบแบบเชื่อมต่อ Earth Engine จริงอยู่ใน test_integration_live.py ซึ่งจะถูก
ข้าม (skip) โดยอัตโนมัติเว้นแต่ตั้งค่า RUN_GEE_INTEGRATION_TESTS=1
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

# ให้ import `api` และ `betong_landslide` ได้ไม่ว่าจะรัน pytest จากไดเรกทอรีใด
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

os.environ.setdefault("EE_PROJECT", "test-project")


@pytest.fixture(autouse=True)
def _mock_earth_engine_auth(monkeypatch):
    """ปลอมการยืนยันตัวตนกับ Earth Engine ให้สำเร็จทันทีโดยไม่เรียกเครือข่ายจริง"""
    from betong_landslide import auth

    def _fake_initialize(project: str, service_account_key: str | None = None) -> None:
        auth._initialized = True

    monkeypatch.setattr(auth, "initialize_earth_engine", _fake_initialize)
    yield
