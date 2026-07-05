"""
sentinel1.py — ข้อมูล SAR (Synthetic Aperture Radar) จากดาวเทียม Sentinel-1

จุดเด่นของ SAR คือทะลุผ่านเมฆและถ่ายภาพได้ทั้งกลางวัน-กลางคืน ซึ่งสำคัญมากสำหรับ
พื้นที่ฝนตกชุกอย่างเบตงที่ภาพถ่ายเชิงแสง (optical) มักถูกเมฆบดบัง

หลักการตรวจจับ: พื้นดินที่โล่งเปลือย (bare soil) จากรอยดินถล่มมักสะท้อนคลื่นเรดาร์
(backscatter) แรงกว่าป่าทึบที่มีเรือนยอดขรุขระ การเปลี่ยนแปลงค่า backscatter
อย่างมีนัยสำคัญระหว่างสองช่วงเวลาจึงเป็นสัญญาณของการเปลี่ยนแปลงพื้นผิว
"""

from __future__ import annotations

import logging

import ee

log = logging.getLogger("betong_landslide.sources.sentinel1")


def refined_lee_filter(image: ee.Image, band: str, kernel_size: int = 7) -> ee.Image:
    """กรอง speckle noise ของแถบ SAR หนึ่งแถบ ด้วยตัวกรองแบบ adaptive (คล้าย Lee filter)

    ภาพ SAR มักมี speckle (สัญญาณรบกวนแบบเกรนละเอียด) ปะปนอยู่เสมอ ตัวกรองแบบ
    น้ำหนักตาม mean/variance นี้ช่วยลดผลบวกลวง (false positive) ในการตรวจจับ
    การเปลี่ยนแปลง โดยใช้ทรัพยากรประมวลผลน้อยกว่า Refined Lee filter แบบเต็มรูปแบบ
    ซึ่งให้ผลลัพธ์ต่างกันไม่มากสำหรับงานเฝ้าระวังลักษณะนี้
    """
    band_img = image.select(band)
    mean = band_img.reduceNeighborhood(ee.Reducer.mean(), ee.Kernel.square(kernel_size))
    variance = band_img.reduceNeighborhood(ee.Reducer.variance(), ee.Kernel.square(kernel_size))
    # ถ่วงน้ำหนักไปทาง mean ของบริเวณใกล้เคียงเมื่อ variance สูง (แนวโน้มเป็น speckle)
    # และคงค่าดั้งเดิมไว้เมื่อ variance ต่ำ
    weight = variance.divide(variance.add(mean.pow(2).max(1e-6)))
    filtered = band_img.multiply(ee.Image(1).subtract(weight)).add(mean.multiply(weight))
    return filtered.rename(band)


def get_sentinel1_collection(aoi: ee.Geometry, start: str, end: str) -> ee.ImageCollection:
    """คืนค่า collection ของ Sentinel-1 GRD ที่กรองแล้ว (VV+VH, IW mode, ขาลง)

    Raises
    ------
    ValueError: ถ้าไม่พบภาพ Sentinel-1 ในช่วงเวลา/พื้นที่ที่ระบุ
    """
    collection = (
        ee.ImageCollection("COPERNICUS/S1_GRD")
        .filterBounds(aoi)
        .filterDate(start, end)
        .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VV"))
        .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VH"))
        .filter(ee.Filter.eq("instrumentMode", "IW"))
        .filter(ee.Filter.eq("orbitProperties_pass", "DESCENDING"))
    )
    count = collection.size().getInfo()
    if count == 0:
        raise ValueError(f"ไม่พบภาพ Sentinel-1 ในช่วง {start} ถึง {end} สำหรับพื้นที่นี้")
    log.info("Sentinel-1: พบ %d ฉาก สำหรับ %s ถึง %s", count, start, end)
    return collection


def compute_sar_change(
    aoi: ee.Geometry,
    baseline_start: str,
    baseline_end: str,
    monitor_start: str,
    monitor_end: str,
) -> ee.Image:
    """คำนวณค่าเปลี่ยนแปลง backscatter (หน่วย dB) ระหว่างช่วง baseline กับช่วงเฝ้าระวัง

    คืนค่าภาพที่มี 2 แถบ: VV_change, VH_change (ค่าบวก/ลบตามทิศทางการเปลี่ยนแปลง)
    """

    def mean_db(start: str, end: str) -> ee.Image:
        col = get_sentinel1_collection(aoi, start, end)
        vv = col.select("VV").map(lambda img: refined_lee_filter(img, "VV")).mean()
        vh = col.select("VH").map(lambda img: refined_lee_filter(img, "VH")).mean()
        return vv.addBands(vh)

    baseline = mean_db(baseline_start, baseline_end)
    monitor = mean_db(monitor_start, monitor_end)

    change = monitor.subtract(baseline).rename(["VV_change", "VH_change"])
    return change.clip(aoi)
