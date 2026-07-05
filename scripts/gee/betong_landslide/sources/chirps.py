"""
chirps.py — ข้อมูลปริมาณน้ำฝนสะสมจาก CHIRPS (ตัวกระตุ้นให้เกิดดินถล่ม)

ปริมาณฝนสะสมย้อนหลัง (antecedent rainfall) มักช่วงเวลา 15-30 วัน เป็นหนึ่งใน
ตัวแปรที่ทำนายดินถล่มจากฝนได้ดีที่สุด เพราะสะท้อนระดับความอิ่มตัวของน้ำในดิน
มากกว่าปริมาณฝนของพายุลูกเดียว
"""

from __future__ import annotations

import logging

import ee

log = logging.getLogger("betong_landslide.sources.chirps")


def get_chirps_cumulative_rainfall(aoi: ee.Geometry, start: str, end: str) -> ee.Image:
    """คืนค่าปริมาณฝนสะสมรายวัน (มม.) จาก CHIRPS ตลอดช่วงเวลาที่กำหนด

    Raises
    ------
    ValueError: ถ้าไม่พบข้อมูล CHIRPS ในช่วงเวลา/พื้นที่ที่ระบุ
    """
    collection = (
        ee.ImageCollection("UCSB-CHG/CHIRPS/DAILY")
        .filterBounds(aoi)
        .filterDate(start, end)
    )
    count = collection.size().getInfo()
    if count == 0:
        raise ValueError(f"ไม่พบข้อมูล CHIRPS ในช่วง {start} ถึง {end} สำหรับพื้นที่นี้")
    log.info("CHIRPS: รวมภาพรายวัน %d ภาพ สำหรับ %s ถึง %s", count, start, end)
    return collection.sum().rename("rainfall_cumulative_mm").clip(aoi)
