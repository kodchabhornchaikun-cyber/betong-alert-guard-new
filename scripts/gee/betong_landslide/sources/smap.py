"""
smap.py — ความชื้นในดิน (surface soil moisture) จาก NASA-USDA Enhanced SMAP

ใช้ประกอบกับปริมาณฝนสะสม (CHIRPS) เป็นตัวบ่งชี้ระดับความอิ่มตัวของน้ำในดิน ซึ่งเป็น
ปัจจัยกระตุ้นดินถล่มที่สำคัญอีกตัวหนึ่ง

⚠️ ความละเอียดของชุดข้อมูลนี้หยาบมาก (~10 กม./พิกเซล) เหมาะสำหรับภาพรวมระดับภูมิภาค
เท่านั้น ถ้าต้องการความละเอียดที่เหมาะกับพื้นที่ไทยมากกว่านี้ พิจารณาใช้ข้อมูลจาก GISTDA
SMAP API แทน (ดูตัวแปรแวดล้อม GISTDA_SMAP_API_KEY ที่มีอยู่แล้วในโปรเจกต์นี้ — ยังไม่ได้
เชื่อมต่อในสคริปต์นี้ เป็นแนวทางต่อยอดในอนาคต)
"""

from __future__ import annotations

import logging

import ee

log = logging.getLogger("betong_landslide.sources.smap")


def get_surface_soil_moisture(aoi: ee.Geometry, start: str, end: str) -> ee.Image:
    """คืนค่าความชื้นผิวดินเฉลี่ย (surface soil moisture, 0-5 ซม., หน่วยมิลลิเมตร)

    Raises
    ------
    ValueError: ถ้าไม่พบข้อมูล SMAP ในช่วงเวลา/พื้นที่ที่ระบุ
    """
    collection = (
        ee.ImageCollection("NASA_USDA/HSL/SMAP10KM_soil_moisture")
        .filterBounds(aoi)
        .filterDate(start, end)
    )
    count = collection.size().getInfo()
    if count == 0:
        raise ValueError(f"ไม่พบข้อมูล SMAP ในช่วง {start} ถึง {end} สำหรับพื้นที่นี้")
    log.info("SMAP: พบ %d ภาพ สำหรับ %s ถึง %s", count, start, end)
    return collection.select("ssm").mean().rename("soil_moisture_mm").clip(aoi)
