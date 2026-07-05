"""
srtm.py — ข้อมูลภูมิประเทศ (terrain) จาก SRTM 30m DEM

ความชัน (slope) เป็นปัจจัย "ความเสี่ยงเชิงพื้นที่" (predisposition) ของดินถล่ม —
พื้นที่ลาดชันมากมีโอกาสเกิดดินถล่มสูงกว่าพื้นที่ราบ โดยไม่ขึ้นกับเหตุการณ์ฝนหรือ
การเปลี่ยนแปลงพืชพรรณในช่วงเวลาใดเวลาหนึ่ง
"""

from __future__ import annotations

import ee


def get_srtm_terrain(aoi: ee.Geometry) -> ee.Image:
    """คืนค่าภาพซ้อน (stack) ของ elevation/slope/aspect จาก SRTM 30m DEM"""
    dem = ee.Image("USGS/SRTMGL1_003").clip(aoi)
    terrain = ee.Terrain.products(dem)  # เพิ่มแถบ slope, aspect, hillshade ให้อัตโนมัติ
    return terrain.select(["elevation", "slope", "aspect"])
