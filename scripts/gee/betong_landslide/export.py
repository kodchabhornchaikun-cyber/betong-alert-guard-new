"""
export.py — ส่งออกผลลัพธ์เป็น GeoTIFF, GeoJSON หรือ Tile Map (XYZ)

รองรับ 2 ปลายทางสำหรับข้อมูลราสเตอร์/เวกเตอร์:
  - Local: ดาวน์โหลดไฟล์มาเก็บบนเครื่อง/เซิร์ฟเวอร์ที่รันโค้ดนี้โดยตรง (ผ่าน geemap)
    เหมาะกับพื้นที่ขนาดเล็ก/การพัฒนา แต่ติดข้อจำกัดขนาด request แบบ synchronous
    ของ Earth Engine
  - Google Drive: ส่งงาน export แบบ asynchronous เข้าคิวของ Earth Engine
    (ee.batch.Export) เหมาะกับพื้นที่ขนาดใหญ่/ความละเอียดสูง หรือ production
    pipeline ที่ไม่ต้องการให้ request ค้างรอ

Tile Map (XYZ): ใช้ `ee.Image.getMapId()` เพื่อขอ URL template แบบ {z}/{x}/{y}
ที่สามารถนำไปใส่ใน Leaflet/Mapbox/react-leaflet ได้ทันที โดยไม่ต้องดาวน์โหลด
ข้อมูลราสเตอร์ทั้งภาพมาไว้ฝั่งไคลเอนต์
"""

from __future__ import annotations

import logging
from pathlib import Path

import ee

log = logging.getLogger("betong_landslide.export")


# ---------------------------------------------------------------------------
# Tile Map (XYZ) — สำหรับแสดงผลบนแผนที่เว็บ (Leaflet/Mapbox) โดยไม่ต้องดาวน์โหลดไฟล์
# ---------------------------------------------------------------------------


def get_tile_layer_url(image: ee.Image, vis_params: dict) -> dict:
    """สร้าง URL template ของ tile แบบ XYZ ({z}/{x}/{y}) จากภาพ Earth Engine

    Returns
    -------
    dict ที่มีคีย์:
        tile_url: URL template พร้อมใช้กับไลบรารีแผนที่ (เช่น Leaflet L.tileLayer)
        map_id:   รหัสอ้างอิงภายในของ Earth Engine (ใช้สำหรับ debug/logging)
    """
    map_id_dict = image.getMapId(vis_params)
    tile_url = map_id_dict["tile_fetcher"].url_format
    return {"tile_url": tile_url, "map_id": map_id_dict["mapid"]}


# ---------------------------------------------------------------------------
# Export ไป Google Drive (asynchronous, เหมาะกับ production/พื้นที่ขนาดใหญ่)
# ---------------------------------------------------------------------------


def export_image_to_drive(
    image: ee.Image, description: str, aoi: ee.Geometry, scale: int, folder: str
) -> ee.batch.Task:
    """เริ่ม export ภาพไป Google Drive แบบ GeoTIFF (asynchronous)

    การ export ขนาดใหญ่/ความละเอียดเต็มต้องผ่านระบบ batch export ของ Earth Engine
    (ไม่ใช่การดาวน์โหลดแบบ synchronous) จึงคืนค่าเป็น `Task` ให้ผู้เรียกใช้
    ตรวจสอบสถานะเองได้ (`task.status()` หรือผ่าน endpoint
    `GET /api/v1/export/status/{task_id}` ของ API นี้)
    """
    task = ee.batch.Export.image.toDrive(
        image=image,
        description=description,
        folder=folder,
        fileNamePrefix=description,
        region=aoi,
        scale=scale,
        crs="EPSG:4326",
        maxPixels=1e10,
        fileFormat="GeoTIFF",
    )
    task.start()
    log.info("เริ่มงาน export ไป Drive '%s' (task id: %s)", description, task.id)
    return task


def export_vector_to_drive(fc: ee.FeatureCollection, description: str, folder: str) -> ee.batch.Task:
    """เริ่ม export FeatureCollection ไป Google Drive แบบ GeoJSON (asynchronous)"""
    task = ee.batch.Export.table.toDrive(
        collection=fc,
        description=description,
        folder=folder,
        fileNamePrefix=description,
        fileFormat="GeoJSON",
    )
    task.start()
    log.info("เริ่มงาน export ไป Drive '%s' (task id: %s)", description, task.id)
    return task


def get_drive_task_status(task_id: str) -> dict:
    """ตรวจสอบสถานะงาน export บน Google Drive จาก task id

    คืนค่า dict ตรงจาก Earth Engine เช่น
    {'state': 'COMPLETED' | 'RUNNING' | 'READY' | 'FAILED', ...}
    เรียกตรงไปที่ Earth Engine ทุกครั้ง (ไม่แคช) เพราะสถานะงานถูกเก็บฝั่งเซิร์ฟเวอร์
    ของ Earth Engine อยู่แล้ว ไม่จำเป็นต้องมี job store แยกต่างหากสำหรับกรณีนี้
    """
    statuses = ee.data.getTaskStatus([task_id])
    if not statuses:
        raise ValueError(f"ไม่พบงาน export ที่มี task id: {task_id}")
    return statuses[0]


# ---------------------------------------------------------------------------
# Export แบบ Local (synchronous, เหมาะกับพื้นที่เล็ก/การพัฒนา)
# ---------------------------------------------------------------------------


def export_image_local(image: ee.Image, aoi: ee.Geometry, scale: int, out_path: Path) -> None:
    """ดาวน์โหลดภาพมาเป็นไฟล์ GeoTIFF บนเครื่องโดยตรง

    ใช้ตัวช่วยดาวน์โหลดของ `geemap` ซึ่งสะดวกสำหรับพื้นที่เล็ก/การพัฒนา แต่ยังติด
    ข้อจำกัดขนาด request แบบ synchronous ของ Earth Engine — สำหรับพื้นที่ใหญ่/
    ความละเอียดสูงในระดับ production ให้ใช้ `export_image_to_drive` แทน
    """
    import geemap  # import แบบ lazy เพื่อไม่บังคับให้ผู้ที่ใช้แค่ Drive export ต้องติดตั้ง

    out_path.parent.mkdir(parents=True, exist_ok=True)
    geemap.ee_export_image(image, filename=str(out_path), scale=scale, region=aoi, file_per_band=False)
    log.info("บันทึกไฟล์ GeoTIFF: %s", out_path)


def export_vector_local(fc: ee.FeatureCollection, out_path: Path) -> None:
    """ดาวน์โหลด FeatureCollection มาเป็นไฟล์ GeoJSON บนเครื่องโดยตรง"""
    import geemap

    out_path.parent.mkdir(parents=True, exist_ok=True)
    geemap.ee_export_vector(fc, filename=str(out_path))
    log.info("บันทึกไฟล์ GeoJSON: %s", out_path)
