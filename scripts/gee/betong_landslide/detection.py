"""
detection.py — รวมข้อมูลจากทุกแหล่ง (fusion) เพื่อคัดกรองพื้นที่เสี่ยงดินถล่ม

⚠️ นี่เป็นเพียงชั้นคัดกรองเบื้องต้น (coarse screening) สำหรับจัดลำดับความสำคัญ
พื้นที่ที่ควรลงตรวจสอบภาคสนามหรือตรวจสอบด้วยภาพความละเอียดสูงกว่า — ไม่ใช่แบบจำลอง
ความเสี่ยงที่ผ่านการสอบเทียบ (validated hazard model) ห้ามใช้เป็นระบบแจ้งเตือน
สาธารณะโดยไม่ผ่านการปรับจูน/ตรวจสอบกับข้อมูลดินถล่มจริงในพื้นที่ก่อน
"""

from __future__ import annotations

import ee

from .config import MIN_MAPPING_UNIT_PIXELS, NDVI_DROP_THRESHOLD, SAR_CHANGE_DB_THRESHOLD, SCALE_S2, SLOPE_MIN_DEGREES


def detect_landslide_candidates(
    sar_change: ee.Image,
    ndvi_baseline: ee.Image,
    ndvi_monitor: ee.Image,
    terrain: ee.Image,
    aoi: ee.Geometry,
) -> ee.FeatureCollection:
    """คัดกรองพิกเซลที่มีแนวโน้มเป็นดินถล่ม แล้วแปลงเป็นขอบเขต (vector polygon)

    พิกเซลจะถูกทำเครื่องหมายเมื่อเข้าเงื่อนไข "ทั้งหมด" ต่อไปนี้:
      - ค่าเปลี่ยนแปลง backscatter (SAR) เกินเกณฑ์ dB ที่กำหนด (พื้นผิวเปลี่ยนแปลง)
      - ค่า NDVI ลดลงเกินเกณฑ์ที่กำหนด (สูญเสียพืชปกคลุม)
      - ความชันเกินค่าต่ำสุดที่กำหนด (มีความชันเพียงพอให้เกิดดินถล่มได้)
    """
    ndvi_change = ndvi_monitor.subtract(ndvi_baseline).rename("NDVI_change")

    sar_flag = sar_change.select("VV_change").abs().gt(SAR_CHANGE_DB_THRESHOLD).Or(
        sar_change.select("VH_change").abs().gt(SAR_CHANGE_DB_THRESHOLD)
    )
    ndvi_flag = ndvi_change.lt(-NDVI_DROP_THRESHOLD)
    slope_flag = terrain.select("slope").gt(SLOPE_MIN_DEGREES)

    candidate_mask = sar_flag.And(ndvi_flag).And(slope_flag).selfMask()

    vectors = candidate_mask.reduceToVectors(
        geometry=aoi,
        scale=SCALE_S2,
        geometryType="polygon",
        eightConnected=True,
        labelProperty="candidate",
        maxPixels=1e9,
    )

    # ตัดกลุ่มพิกเซลขนาดเล็ก (speckle) ทิ้ง โดยประมาณพื้นที่ขั้นต่ำจาก
    # MIN_MAPPING_UNIT_PIXELS * scale^2 (ตารางเมตร)
    min_area_m2 = MIN_MAPPING_UNIT_PIXELS * (SCALE_S2 ** 2)
    vectors = vectors.map(lambda f: f.set("area_m2", f.geometry().area(1)))
    vectors = vectors.filter(ee.Filter.gte("area_m2", min_area_m2))

    return vectors
