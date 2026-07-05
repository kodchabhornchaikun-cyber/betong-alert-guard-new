"""
api.py — REST API สำหรับระบบติดตาม/เฝ้าระวังดินถล่มอำเภอเบตง (FastAPI)

ให้บริการ endpoint แยกตามชนิดข้อมูล (Sentinel-1, Sentinel-2/NDVI, CHIRPS, SRTM)
พร้อมทั้ง endpoint สำหรับผลลัพธ์ที่รวมข้อมูลแล้ว (candidate landslide polygons)
และ endpoint สำหรับสั่ง export เป็น GeoTIFF/GeoJSON

รันด้วย:
    uvicorn api:app --reload --host 0.0.0.0 --port 8000

แล้วเปิดดู interactive docs ได้ที่ http://localhost:8000/docs
"""

from __future__ import annotations

import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from betong_landslide import auth, export
from betong_landslide.config import (
    BETONG_LAT,
    BETONG_LON,
    DEFAULT_BUFFER_KM,
    DEFAULT_VIS_PARAMS,
    SCALE_CHIRPS,
    SCALE_S1,
    SCALE_S2,
    SCALE_SRTM,
    AOIConfig,
    get_settings,
)
from betong_landslide.detection import detect_landslide_candidates
from betong_landslide.logging_utils import configure_logging
from betong_landslide.schemas import (
    AOIResponse,
    ExportDataset,
    ExportRequest,
    ExportResponse,
    ExportTarget,
    HealthResponse,
    TaskStatusResponse,
    TileMapResponse,
)
from betong_landslide.sources.chirps import get_chirps_cumulative_rainfall
from betong_landslide.sources.sentinel1 import compute_sar_change
from betong_landslide.sources.sentinel2 import get_sentinel2_ndvi_composite
from betong_landslide.sources.srtm import get_srtm_terrain

configure_logging()
log = logging.getLogger("betong_landslide.api")

# สถานะงาน export แบบ local เก็บไว้ในหน่วยความจำของโปรเซส (in-memory)
# หมายเหตุ: ถ้า deploy แบบหลาย worker/instance หรือรีสตาร์ทบ่อย ควรย้ายไปเก็บใน
# ฐานข้อมูล/คิวจริง (เช่น Redis, Postgres) แทน — งาน export ไป Drive ไม่มีปัญหานี้
# เพราะ Earth Engine เก็บสถานะไว้ฝั่งเซิร์ฟเวอร์ของตัวเองอยู่แล้ว (ดู export.get_drive_task_status)
_LOCAL_JOBS: dict[str, dict[str, Any]] = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    """ยืนยันตัวตนกับ Earth Engine เพียงครั้งเดียวตอนแอปเริ่มทำงาน

    การ initialize ทุก request จะช้าและสิ้นเปลืองโดยไม่จำเป็น จึงทำครั้งเดียวที่นี่
    แล้วให้ทุก request ที่ตามมาใช้ session เดิมร่วมกัน
    """
    settings = get_settings()
    settings.validate()
    auth.ensure_initialized(project=settings.ee_project, service_account_key=settings.ee_service_account_key)
    log.info("Earth Engine พร้อมใช้งาน (project=%s)", settings.ee_project)
    yield


app = FastAPI(
    title="Betong Landslide Monitoring API",
    description="API สำหรับดึงและส่งออกข้อมูล Sentinel-1, Sentinel-2 (NDVI), CHIRPS, SRTM "
    "ของพื้นที่อำเภอเบตง จังหวัดยะลา เพื่อสนับสนุนระบบเฝ้าระวังดินถล่ม",
    version="1.0.0",
    lifespan=lifespan,
)

# อนุญาตให้เว็บฟรอนต์เอนด์ (เช่น แดชบอร์ดของโครงการ) เรียก API นี้จากคนละ origin ได้
# ปรับ allow_origins ให้เจาะจงโดเมนจริงก่อนนำขึ้น production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helper: คำนวณช่วง baseline จากช่วงเฝ้าระวังที่ผู้ใช้ระบุ
# ---------------------------------------------------------------------------


def _resolve_periods(start_date: str, end_date: str, baseline_days: int) -> tuple[str, str, str, str]:
    try:
        monitor_start_dt = datetime.strptime(start_date, "%Y-%m-%d")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"start_date รูปแบบไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD): {exc}")

    baseline_end = start_date
    baseline_start = (monitor_start_dt - timedelta(days=baseline_days)).strftime("%Y-%m-%d")
    return baseline_start, baseline_end, start_date, end_date


def _resolve_aoi(lon: float | None, lat: float | None, buffer_km: float | None) -> AOIConfig:
    return AOIConfig(
        lon=lon if lon is not None else BETONG_LON,
        lat=lat if lat is not None else BETONG_LAT,
        buffer_km=buffer_km if buffer_km is not None else DEFAULT_BUFFER_KM,
    )


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------


@app.get("/health", response_model=HealthResponse, tags=["system"])
def health() -> HealthResponse:
    """ตรวจสอบว่า API พร้อมใช้งานและเชื่อมต่อ Earth Engine สำเร็จหรือไม่"""
    settings = get_settings()
    return HealthResponse(ee_initialized=auth.is_initialized(), project=settings.ee_project)


# ---------------------------------------------------------------------------
# Tile Map endpoints — คืน URL ของ tile (XYZ) สำหรับแต่ละชุดข้อมูล
# ---------------------------------------------------------------------------


@app.get("/api/v1/tiles/sentinel1-sar-change", response_model=TileMapResponse, tags=["tiles"])
def tiles_sentinel1_sar_change(
    start_date: str = Query(..., description="วันที่เริ่มช่วงเฝ้าระวัง YYYY-MM-DD"),
    end_date: str = Query(..., description="วันที่สิ้นสุดช่วงเฝ้าระวัง YYYY-MM-DD"),
    baseline_days: int = Query(30, ge=1, le=365),
    lon: float | None = Query(None),
    lat: float | None = Query(None),
    buffer_km: float | None = Query(None, gt=0),
) -> TileMapResponse:
    """Tile map ของค่าเปลี่ยนแปลง backscatter SAR (Sentinel-1) ระหว่างช่วง baseline กับช่วงเฝ้าระวัง"""
    aoi_cfg = _resolve_aoi(lon, lat, buffer_km)
    aoi = aoi_cfg.to_geometry()
    baseline_start, baseline_end, monitor_start, monitor_end = _resolve_periods(start_date, end_date, baseline_days)

    try:
        image = compute_sar_change(aoi, baseline_start, baseline_end, monitor_start, monitor_end)
        tile = export.get_tile_layer_url(image, DEFAULT_VIS_PARAMS["sentinel1_sar_change"])
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return TileMapResponse(
        dataset="sentinel1_sar_change",
        tile_url=tile["tile_url"],
        map_id=tile["map_id"],
        vis_params=DEFAULT_VIS_PARAMS["sentinel1_sar_change"],
        aoi=AOIResponse(lon=aoi_cfg.lon, lat=aoi_cfg.lat, buffer_km=aoi_cfg.buffer_km),
        start_date=start_date,
        end_date=end_date,
    )


@app.get("/api/v1/tiles/sentinel2-ndvi", response_model=TileMapResponse, tags=["tiles"])
def tiles_sentinel2_ndvi(
    start_date: str = Query(..., description="วันที่เริ่มช่วง YYYY-MM-DD"),
    end_date: str = Query(..., description="วันที่สิ้นสุดช่วง YYYY-MM-DD"),
    lon: float | None = Query(None),
    lat: float | None = Query(None),
    buffer_km: float | None = Query(None, gt=0),
) -> TileMapResponse:
    """Tile map ของ NDVI composite (Sentinel-2) ในช่วงเวลาที่กำหนด"""
    aoi_cfg = _resolve_aoi(lon, lat, buffer_km)
    aoi = aoi_cfg.to_geometry()

    try:
        image = get_sentinel2_ndvi_composite(aoi, start_date, end_date)
        tile = export.get_tile_layer_url(image, DEFAULT_VIS_PARAMS["sentinel2_ndvi"])
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return TileMapResponse(
        dataset="sentinel2_ndvi",
        tile_url=tile["tile_url"],
        map_id=tile["map_id"],
        vis_params=DEFAULT_VIS_PARAMS["sentinel2_ndvi"],
        aoi=AOIResponse(lon=aoi_cfg.lon, lat=aoi_cfg.lat, buffer_km=aoi_cfg.buffer_km),
        start_date=start_date,
        end_date=end_date,
    )


@app.get("/api/v1/tiles/chirps-rainfall", response_model=TileMapResponse, tags=["tiles"])
def tiles_chirps_rainfall(
    start_date: str = Query(..., description="วันที่เริ่มช่วง YYYY-MM-DD"),
    end_date: str = Query(..., description="วันที่สิ้นสุดช่วง YYYY-MM-DD"),
    lon: float | None = Query(None),
    lat: float | None = Query(None),
    buffer_km: float | None = Query(None, gt=0),
) -> TileMapResponse:
    """Tile map ของปริมาณฝนสะสม (CHIRPS) ในช่วงเวลาที่กำหนด"""
    aoi_cfg = _resolve_aoi(lon, lat, buffer_km)
    aoi = aoi_cfg.to_geometry()

    try:
        image = get_chirps_cumulative_rainfall(aoi, start_date, end_date)
        tile = export.get_tile_layer_url(image, DEFAULT_VIS_PARAMS["chirps_rainfall"])
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return TileMapResponse(
        dataset="chirps_rainfall",
        tile_url=tile["tile_url"],
        map_id=tile["map_id"],
        vis_params=DEFAULT_VIS_PARAMS["chirps_rainfall"],
        aoi=AOIResponse(lon=aoi_cfg.lon, lat=aoi_cfg.lat, buffer_km=aoi_cfg.buffer_km),
        start_date=start_date,
        end_date=end_date,
    )


@app.get("/api/v1/tiles/srtm-terrain", response_model=TileMapResponse, tags=["tiles"])
def tiles_srtm_terrain(
    band: str = Query("elevation", pattern="^(elevation|slope|aspect)$", description="แถบที่ต้องการแสดงผล"),
    lon: float | None = Query(None),
    lat: float | None = Query(None),
    buffer_km: float | None = Query(None, gt=0),
) -> TileMapResponse:
    """Tile map ของภูมิประเทศ (SRTM DEM) — เลือกแถบ elevation/slope/aspect ได้"""
    aoi_cfg = _resolve_aoi(lon, lat, buffer_km)
    aoi = aoi_cfg.to_geometry()

    image = get_srtm_terrain(aoi)
    if band == "aspect":
        # ทิศทางลาดเอียง (องศา 0-360) ไม่มีค่าเริ่มต้นใน DEFAULT_VIS_PARAMS เพราะแสดงผล
        # เป็นสีแบบวนรอบ (circular) ต่างจาก elevation/slope ที่เป็นสเกลเชิงเส้น
        vis_params = {"bands": ["aspect"], "min": 0, "max": 360, "palette": ["FFFFFF", "0000FF", "FFFFFF"]}
    else:
        vis_params = DEFAULT_VIS_PARAMS[f"srtm_{band}"]
    tile = export.get_tile_layer_url(image, vis_params)

    return TileMapResponse(
        dataset=f"srtm_{band}",
        tile_url=tile["tile_url"],
        map_id=tile["map_id"],
        vis_params=vis_params,
        aoi=AOIResponse(lon=aoi_cfg.lon, lat=aoi_cfg.lat, buffer_km=aoi_cfg.buffer_km),
        start_date="",
        end_date="",
    )


# ---------------------------------------------------------------------------
# ผลลัพธ์ที่รวมข้อมูลแล้ว — คืนค่าเป็น GeoJSON โดยตรง (ไม่ใช่ tile)
# ---------------------------------------------------------------------------


@app.get("/api/v1/landslide/candidates", tags=["analysis"])
def landslide_candidates(
    start_date: str = Query(..., description="วันที่เริ่มช่วงเฝ้าระวัง YYYY-MM-DD"),
    end_date: str = Query(..., description="วันที่สิ้นสุดช่วงเฝ้าระวัง YYYY-MM-DD"),
    baseline_days: int = Query(30, ge=1, le=365),
    lon: float | None = Query(None),
    lat: float | None = Query(None),
    buffer_km: float | None = Query(None, gt=0),
) -> dict[str, Any]:
    """คำนวณพื้นที่ต้องสงสัยว่าเป็นดินถล่ม (รวม SAR + NDVI + ความชัน) แล้วคืนค่าเป็น GeoJSON

    ⚠️ เป็นชั้นคัดกรองเบื้องต้น ไม่ใช่ผลการยืนยันดินถล่มที่ผ่านการตรวจสอบ —
    ใช้จัดลำดับความสำคัญพื้นที่ที่ควรตรวจสอบเพิ่มเติมเท่านั้น
    """
    aoi_cfg = _resolve_aoi(lon, lat, buffer_km)
    aoi = aoi_cfg.to_geometry()
    baseline_start, baseline_end, monitor_start, monitor_end = _resolve_periods(start_date, end_date, baseline_days)

    try:
        ndvi_baseline = get_sentinel2_ndvi_composite(aoi, baseline_start, baseline_end)
        ndvi_monitor = get_sentinel2_ndvi_composite(aoi, monitor_start, monitor_end)
        sar_change = compute_sar_change(aoi, baseline_start, baseline_end, monitor_start, monitor_end)
        terrain = get_srtm_terrain(aoi)
        candidates = detect_landslide_candidates(sar_change, ndvi_baseline, ndvi_monitor, terrain, aoi)
        geojson = candidates.getInfo()
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return geojson


# ---------------------------------------------------------------------------
# Export endpoints — GeoTIFF (raster) / GeoJSON (vector)
# ---------------------------------------------------------------------------


def _build_dataset_image(req: ExportRequest, aoi_cfg: AOIConfig):
    """สร้าง ee.Image/ee.FeatureCollection และ (scale, ชื่อไฟล์) ตาม dataset ที่ร้องขอ"""
    aoi = aoi_cfg.to_geometry()
    baseline_start, baseline_end, monitor_start, monitor_end = _resolve_periods(
        req.start_date, req.end_date, req.baseline_days
    )

    if req.dataset == ExportDataset.SENTINEL1_SAR_CHANGE:
        image = compute_sar_change(aoi, baseline_start, baseline_end, monitor_start, monitor_end)
        return image, aoi, SCALE_S1, "betong_sentinel1_sar_change", False
    if req.dataset == ExportDataset.SENTINEL2_NDVI:
        image = get_sentinel2_ndvi_composite(aoi, monitor_start, monitor_end)
        return image, aoi, SCALE_S2, "betong_sentinel2_ndvi", False
    if req.dataset == ExportDataset.CHIRPS_RAINFALL:
        image = get_chirps_cumulative_rainfall(aoi, baseline_start, monitor_end)
        return image, aoi, SCALE_CHIRPS, "betong_chirps_rainfall_cumulative", False
    if req.dataset == ExportDataset.SRTM_TERRAIN:
        image = get_srtm_terrain(aoi)
        return image, aoi, SCALE_SRTM, "betong_srtm_terrain", False
    if req.dataset == ExportDataset.LANDSLIDE_CANDIDATES:
        ndvi_baseline = get_sentinel2_ndvi_composite(aoi, baseline_start, baseline_end)
        ndvi_monitor = get_sentinel2_ndvi_composite(aoi, monitor_start, monitor_end)
        sar_change = compute_sar_change(aoi, baseline_start, baseline_end, monitor_start, monitor_end)
        terrain = get_srtm_terrain(aoi)
        candidates = detect_landslide_candidates(sar_change, ndvi_baseline, ndvi_monitor, terrain, aoi)
        return candidates, aoi, None, "betong_landslide_candidates", True

    raise HTTPException(status_code=400, detail=f"ไม่รู้จัก dataset: {req.dataset}")


def _run_local_export(job_id: str, req: ExportRequest, aoi_cfg: AOIConfig) -> None:
    """รัน export แบบ local เบื้องหลัง (background task) แล้วอัปเดตสถานะใน _LOCAL_JOBS"""
    _LOCAL_JOBS[job_id]["status"] = "running"
    try:
        image_or_fc, aoi, scale, name, is_vector = _build_dataset_image(req, aoi_cfg)
        out_dir = Path(req.out_dir or "./output")

        if is_vector:
            out_path = out_dir / f"{name}.geojson"
            export.export_vector_local(image_or_fc, out_path)
        else:
            out_path = out_dir / f"{name}.tif"
            export.export_image_local(image_or_fc, aoi, scale, out_path)

        _LOCAL_JOBS[job_id].update(status="completed", detail={"file": str(out_path.resolve())})
    except Exception as exc:  # noqa: BLE001 - เก็บ error ไว้ให้ตรวจสอบผ่าน status endpoint
        log.exception("งาน export local ล้มเหลว (job_id=%s)", job_id)
        _LOCAL_JOBS[job_id].update(status="failed", detail={"error": str(exc)})


@app.post("/api/v1/export/geotiff", response_model=ExportResponse, tags=["export"])
@app.post("/api/v1/export/geojson", response_model=ExportResponse, tags=["export"])
def submit_export(req: ExportRequest, background_tasks: BackgroundTasks) -> ExportResponse:
    """สั่ง export ข้อมูลเป็น GeoTIFF (ราสเตอร์) หรือ GeoJSON (เวกเตอร์)

    - target=local: รันเป็น background task แล้วดาวน์โหลดไฟล์ไว้ที่ out_dir บนเครื่อง
      ตรวจสอบความคืบหน้าได้ที่ GET /api/v1/export/status/{job_id}
    - target=drive: ส่งงานเข้าคิว Earth Engine ทันที (synchronous submission,
      asynchronous processing) แล้วคืน task id ของ Earth Engine มาเป็น job_id
    """
    aoi_cfg = _resolve_aoi(req.lon, req.lat, req.buffer_km)

    if req.target == ExportTarget.LOCAL:
        job_id = str(uuid.uuid4())
        _LOCAL_JOBS[job_id] = {"status": "submitted", "detail": {}}
        background_tasks.add_task(_run_local_export, job_id, req, aoi_cfg)
        return ExportResponse(
            job_id=job_id,
            dataset=req.dataset,
            target=req.target,
            status="submitted",
            message="งาน export กำลังรันเบื้องหลัง ตรวจสอบผลได้ที่ GET /api/v1/export/status/{job_id}",
        )

    # target == drive
    try:
        image_or_fc, aoi, scale, name, is_vector = _build_dataset_image(req, aoi_cfg)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    folder = req.drive_folder or "betong_landslide_monitoring"
    if is_vector:
        task = export.export_vector_to_drive(image_or_fc, name, folder)
    else:
        task = export.export_image_to_drive(image_or_fc, name, aoi, scale, folder)

    return ExportResponse(
        job_id=task.id,
        dataset=req.dataset,
        target=req.target,
        status="submitted",
        message="งาน export ถูกส่งเข้าคิว Earth Engine แล้ว ติดตามได้ที่ "
        "https://code.earthengine.google.com/tasks หรือ GET /api/v1/export/status/{job_id}",
        detail={"drive_folder": folder},
    )


@app.get("/api/v1/export/status/{job_id}", response_model=TaskStatusResponse, tags=["export"])
def export_status(job_id: str) -> TaskStatusResponse:
    """ตรวจสอบสถานะงาน export ทั้งแบบ local (background task) และแบบ drive (Earth Engine task)"""
    if job_id in _LOCAL_JOBS:
        job = _LOCAL_JOBS[job_id]
        return TaskStatusResponse(task_id=job_id, state=job["status"], raw=job.get("detail", {}))

    try:
        status = export.get_drive_task_status(job_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return TaskStatusResponse(task_id=job_id, state=status.get("state", "UNKNOWN"), raw=status)
