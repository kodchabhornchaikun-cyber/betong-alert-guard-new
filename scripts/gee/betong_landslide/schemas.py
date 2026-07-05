"""
schemas.py — Pydantic models สำหรับ request/response ของ REST API (api.py)

แยกไว้คนละไฟล์จาก api.py เพื่อให้ route handler อ่านง่าย และเผื่อกรณีต้องนำ
model เหล่านี้ไปใช้ซ้ำ (เช่น เขียน client SDK หรือ integration test) โดยไม่ต้อง
import ทั้งแอป FastAPI
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class ExportDataset(str, Enum):
    """ชุดข้อมูลที่รองรับการ export"""

    SENTINEL1_SAR_CHANGE = "sentinel1_sar_change"
    SENTINEL2_NDVI = "sentinel2_ndvi"
    CHIRPS_RAINFALL = "chirps_rainfall"
    SRTM_TERRAIN = "srtm_terrain"
    LANDSLIDE_CANDIDATES = "landslide_candidates"  # ผลลัพธ์แบบเวกเตอร์เท่านั้น


class ExportTarget(str, Enum):
    """ปลายทางของการ export"""

    LOCAL = "local"
    DRIVE = "drive"


class AOIResponse(BaseModel):
    lon: float
    lat: float
    buffer_km: float


class HealthResponse(BaseModel):
    status: str = "ok"
    ee_initialized: bool
    project: str


class TileMapResponse(BaseModel):
    """ผลลัพธ์สำหรับแสดงผลบนแผนที่แบบ Tile (XYZ) โดยไม่ต้องดาวน์โหลดไฟล์"""

    dataset: str
    tile_url: str = Field(..., description="URL template รูปแบบ {z}/{x}/{y} ใช้กับ Leaflet/Mapbox ได้ทันที")
    map_id: str
    vis_params: dict[str, Any]
    aoi: AOIResponse
    start_date: str
    end_date: str


class ExportRequest(BaseModel):
    """คำขอ export ข้อมูลเป็น GeoTIFF (ราสเตอร์) หรือ GeoJSON (เวกเตอร์)"""

    dataset: ExportDataset
    start_date: str = Field(..., description="วันที่เริ่มต้นของช่วงเฝ้าระวัง (YYYY-MM-DD)")
    end_date: str = Field(..., description="วันที่สิ้นสุดของช่วงเฝ้าระวัง (YYYY-MM-DD)")
    baseline_days: int = Field(30, ge=1, le=365, description="ความยาวช่วง baseline ก่อนหน้า start_date (วัน)")

    lon: float | None = Field(None, description="พิกัดลองจิจูดจุดศูนย์กลาง AOI (ค่าเริ่มต้น: เบตง)")
    lat: float | None = Field(None, description="พิกัดละติจูดจุดศูนย์กลาง AOI (ค่าเริ่มต้น: เบตง)")
    buffer_km: float | None = Field(None, gt=0, description="รัศมี AOI หน่วยกิโลเมตร (ค่าเริ่มต้น: 15)")

    target: ExportTarget = ExportTarget.LOCAL
    out_dir: str | None = Field(None, description="โฟลเดอร์ปลายทางบนเครื่อง (เมื่อ target=local)")
    drive_folder: str | None = Field(None, description="โฟลเดอร์ปลายทางบน Google Drive (เมื่อ target=drive)")


class ExportResponse(BaseModel):
    job_id: str
    dataset: ExportDataset
    target: ExportTarget
    status: str = Field(..., description="submitted | running | completed | failed")
    message: str
    detail: dict[str, Any] = Field(default_factory=dict)


class TaskStatusResponse(BaseModel):
    task_id: str
    state: str
    raw: dict[str, Any]
