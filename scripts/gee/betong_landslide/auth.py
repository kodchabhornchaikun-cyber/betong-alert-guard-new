"""
auth.py — การยืนยันตัวตน (Authentication) และ initialize ไคลเอนต์ Google Earth Engine

รองรับ 2 รูปแบบ:
  1. Interactive (เหมาะกับเครื่อง dev/local): `ee.Authenticate()` จะเปิดเบราว์เซอร์
     ให้ล็อกอินครั้งแรก แล้วแคช OAuth token ไว้ในเครื่อง ครั้งต่อไปไม่ต้องล็อกอินซ้ำ
  2. Service Account (เหมาะกับ production/cron/serverless): ใช้ไฟล์ JSON key ของ
     GCP service account ที่มีสิทธิ์ Earth Engine — ไม่ต้องเปิดเบราว์เซอร์ จึงใช้กับ
     งานที่รันอัตโนมัติ (scheduled job) หรือรันบนเซิร์ฟเวอร์ได้

ดูขั้นตอนสมัคร/ตั้งค่า Google Cloud Project และ Earth Engine แบบละเอียดใน README.md
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

import ee

log = logging.getLogger("betong_landslide.auth")

# ป้องกันการเรียก ee.Initialize() ซ้ำโดยไม่จำเป็น — สำคัญมากสำหรับ API server ที่รับ
# หลาย request พร้อมกัน (ไม่ต้องการยืนยันตัวตนใหม่ทุกครั้งที่มี request เข้ามา)
_initialized = False


def initialize_earth_engine(project: str, service_account_key: str | None = None) -> None:
    """ยืนยันตัวตนและ initialize ไคลเอนต์ Earth Engine

    Parameters
    ----------
    project:
        GCP project ID ที่เปิดใช้งาน Earth Engine แล้ว (บังคับ ไม่ว่าจะยืนยันตัวตน
        แบบใดก็ตาม เนื่องจาก Earth Engine API เวอร์ชันปัจจุบันต้องระบุ project เสมอ)
    service_account_key:
        พาธไปยังไฟล์ service-account JSON key ถ้าระบุ จะ initialize แบบ
        non-interactive (ไม่ต้องเปิดเบราว์เซอร์) ซึ่งเหมาะกับ cron job หรือ
        API server ฝั่ง production ถ้าไม่ระบุ จะ fallback ไปใช้ interactive OAuth
        flow (เหมาะกับการพัฒนาบนเครื่อง local)

    Raises
    ------
    FileNotFoundError
        ถ้าระบุ service_account_key แต่หาไฟล์ไม่พบ
    ee.EEException
        ถ้า project ไม่ได้ลงทะเบียนใช้งาน Earth Engine หรือ credentials ไม่ถูกต้อง
    """
    global _initialized

    try:
        if service_account_key:
            key_path = Path(service_account_key).expanduser().resolve()
            if not key_path.is_file():
                raise FileNotFoundError(f"ไม่พบไฟล์ service account key: {key_path}")

            # อีเมลของ service account ฝังอยู่ในไฟล์ key เอง จึงอ่านออกมาใช้ได้เลย
            with open(key_path, "r", encoding="utf-8") as f:
                key_data = json.load(f)
            client_email = key_data["client_email"]

            credentials = ee.ServiceAccountCredentials(client_email, str(key_path))
            ee.Initialize(credentials, project=project)
            log.info("Initialize Earth Engine ด้วย service account: %s", client_email)
        else:
            # ถ้าเคยล็อกอินสำเร็จมาก่อนแล้วบนเครื่องนี้ ee.Authenticate() จะไม่เปิด
            # เบราว์เซอร์ซ้ำ (ใช้ token ที่แคชไว้)
            ee.Authenticate()
            ee.Initialize(project=project)
            log.info("Initialize Earth Engine ด้วย interactive user credentials")

        _initialized = True
    except Exception as exc:  # noqa: BLE001 - ส่งต่อ error แบบชัดเจน อ่านง่าย
        log.error("Initialize Earth Engine ไม่สำเร็จ: %s", exc)
        raise


def ensure_initialized(project: str, service_account_key: str | None = None) -> None:
    """เรียก initialize_earth_engine เฉพาะครั้งแรกเท่านั้น (idempotent)

    ใช้ตอน API server เริ่มทำงาน (startup event) เพื่อยืนยันตัวตนเพียงครั้งเดียว
    แล้วให้ทุก request ที่ตามมาใช้ session เดิมร่วมกัน แทนที่จะ initialize ใหม่
    ทุกครั้งที่มี request เข้ามา ซึ่งจะช้าและสิ้นเปลืองโดยไม่จำเป็น
    """
    if _initialized:
        log.debug("Earth Engine initialize ไว้แล้ว ข้ามการ initialize ซ้ำ")
        return
    initialize_earth_engine(project=project, service_account_key=service_account_key)


def is_initialized() -> bool:
    """คืนค่า True ถ้า initialize_earth_engine ทำงานสำเร็จไปแล้วอย่างน้อยหนึ่งครั้ง"""
    return _initialized
