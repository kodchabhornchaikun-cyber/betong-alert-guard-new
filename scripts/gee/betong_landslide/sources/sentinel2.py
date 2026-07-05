"""
sentinel2.py — ข้อมูลภาพถ่ายเชิงแสง Sentinel-2 และการคำนวณ NDVI

NDVI (Normalized Difference Vegetation Index) บ่งชี้ความหนาแน่นของพืชพรรณ
ค่าที่ลดลงอย่างฉับพลันในพื้นที่ลาดชันมักบ่งชี้ถึงการสูญเสียพืชปกคลุมดิน
ซึ่งเป็นสัญญาณหนึ่งของดินถล่ม
"""

from __future__ import annotations

import logging

import ee

log = logging.getLogger("betong_landslide.sources.sentinel2")

# ค่าคุณภาพเมฆสูงสุดที่ยอมรับได้ของภาพหนึ่งฉาก (percent) — กรองฉากที่มีเมฆเยอะเกินไปทิ้ง
MAX_CLOUDY_PIXEL_PERCENTAGE = 40


def mask_s2_clouds(image: ee.Image) -> ee.Image:
    """ปิดบัง (mask) เมฆ/ไอน้ำในภาพ Sentinel-2 SR ด้วยแถบ QA60

    QA60 เป็น bitmask: บิตที่ 10 = เมฆทึบ, บิตที่ 11 = cirrus (เมฆบาง)
    พิกเซลจะถูกเก็บไว้ก็ต่อเมื่อทั้งสองบิตเป็น 0 (ไม่มีเมฆ)
    """
    qa = image.select("QA60")
    cloud_bit = 1 << 10
    cirrus_bit = 1 << 11
    mask = qa.bitwiseAnd(cloud_bit).eq(0).And(qa.bitwiseAnd(cirrus_bit).eq(0))
    return image.updateMask(mask).divide(10000).copyProperties(image, ["system:time_start"])


def compute_ndvi(image: ee.Image) -> ee.Image:
    """เพิ่มแถบ NDVI ที่คำนวณจาก NIR (B8) และ Red (B4) ของ Sentinel-2"""
    ndvi = image.normalizedDifference(["B8", "B4"]).rename("NDVI")
    return image.addBands(ndvi)


def compute_ndmi(image: ee.Image) -> ee.Image:
    """เพิ่มแถบ NDMI (Normalized Difference Moisture Index) จาก NIR (B8) และ SWIR1 (B11)

    บ่งชี้ความชื้นของพืชพรรณ/ผิวดิน — ใช้เป็นข้อมูลประกอบการแสดงผล (ปัจจุบันยังไม่ถูกใช้ใน
    สูตรคำนวณความเสี่ยงฝั่งเว็บแอป ดู src/lib/risk-score.ts ของโปรเจกต์นี้)
    """
    ndmi = image.normalizedDifference(["B8", "B11"]).rename("NDMI")
    return image.addBands(ndmi)


def get_sentinel2_ndvi_composite(aoi: ee.Geometry, start: str, end: str) -> ee.Image:
    """คืนค่าภาพ NDVI แบบ median composite (ตัดเมฆแล้ว) ของช่วงเวลาที่กำหนด

    Parameters
    ----------
    aoi: พื้นที่ศึกษา
    start, end: ช่วงวันที่รูปแบบ 'YYYY-MM-DD'

    Raises
    ------
    ValueError: ถ้าไม่พบภาพ Sentinel-2 ในช่วงเวลา/พื้นที่ที่ระบุ
    """
    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(aoi)
        .filterDate(start, end)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", MAX_CLOUDY_PIXEL_PERCENTAGE))
        .map(mask_s2_clouds)
        .map(compute_ndvi)
    )
    count = collection.size().getInfo()
    if count == 0:
        raise ValueError(f"ไม่พบภาพ Sentinel-2 ในช่วง {start} ถึง {end} สำหรับพื้นที่นี้")
    log.info("Sentinel-2: พบ %d ฉาก สำหรับ %s ถึง %s", count, start, end)
    return collection.select("NDVI").median().clip(aoi)


def get_sentinel2_indices_composite(aoi: ee.Geometry, start: str, end: str) -> tuple[ee.Image, int]:
    """คืนค่าภาพ composite ที่มีทั้งแถบ NDVI และ NDMI พร้อมจำนวนฉากที่ใช้คำนวณ

    คืนจำนวนฉาก (scene count) มาด้วย เพื่อให้ผู้เรียกใช้ (เช่น sync_locations.py) นำไปใช้
    เป็นตัวชี้วัด "ความครบถ้วนของข้อมูล" (data availability) โดยไม่ต้องเรียก .getInfo() ซ้ำ
    """
    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(aoi)
        .filterDate(start, end)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", MAX_CLOUDY_PIXEL_PERCENTAGE))
        .map(mask_s2_clouds)
        .map(compute_ndvi)
        .map(compute_ndmi)
    )
    count = collection.size().getInfo()
    if count == 0:
        raise ValueError(f"ไม่พบภาพ Sentinel-2 ในช่วง {start} ถึง {end} สำหรับพื้นที่นี้")
    log.info("Sentinel-2: พบ %d ฉาก สำหรับ %s ถึง %s (NDVI+NDMI)", count, start, end)
    composite = collection.select(["NDVI", "NDMI"]).median().clip(aoi)
    return composite, count
