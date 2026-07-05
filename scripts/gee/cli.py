"""
cli.py — เครื่องมือบรรทัดคำสั่ง (CLI) สำหรับรัน workflow ติดตามดินถล่มอำเภอเบตงแบบครบวงจร

ทำหน้าที่เป็น "ตัวเรียกใช้" (orchestrator) เท่านั้น ตรรกะจริงทั้งหมดอยู่ใน
แพ็กเกจ betong_landslide/ ซึ่งใช้ร่วมกับ REST API (api.py) ได้ — ไม่มีโค้ดซ้ำซ้อน
ระหว่างสองทางเข้าใช้งานนี้

ตัวอย่างการใช้งาน
------------------
    # ดาวน์โหลดผลลัพธ์ทั้งหมดมาเก็บไว้ในเครื่อง (เหมาะกับพื้นที่เล็ก/ทดสอบ)
    python cli.py \\
        --project my-gcp-project-id \\
        --start-date 2026-05-01 --end-date 2026-07-01 \\
        --baseline-days 30 \\
        --out-dir ./output --export-target local

    # ส่งออกไป Google Drive แทน (เหมาะกับพื้นที่ใหญ่/production) โดยใช้ service account
    python cli.py \\
        --project my-gcp-project-id \\
        --service-account-key ./service_account.json \\
        --start-date 2026-05-01 --end-date 2026-07-01 \\
        --export-target drive --drive-folder betong-landslide
"""

from __future__ import annotations

import argparse
import logging
import sys
from datetime import datetime, timedelta
from pathlib import Path

from betong_landslide import auth, export
from betong_landslide.config import AOIConfig, BETONG_LAT, BETONG_LON, DEFAULT_BUFFER_KM, SCALE_CHIRPS, SCALE_S1, SCALE_S2, SCALE_SRTM
from betong_landslide.detection import detect_landslide_candidates
from betong_landslide.logging_utils import configure_logging
from betong_landslide.sources.chirps import get_chirps_cumulative_rainfall
from betong_landslide.sources.sentinel1 import compute_sar_change
from betong_landslide.sources.sentinel2 import get_sentinel2_ndvi_composite
from betong_landslide.sources.srtm import get_srtm_terrain

configure_logging()
log = logging.getLogger("betong_landslide.cli")


def run_workflow(args: argparse.Namespace) -> None:
    auth.initialize_earth_engine(project=args.project, service_account_key=args.service_account_key)

    aoi_cfg = AOIConfig(lon=args.lon, lat=args.lat, buffer_km=args.buffer_km)
    aoi = aoi_cfg.to_geometry()
    log.info(
        "พื้นที่ศึกษา: รัศมี %.2f กม. รอบพิกัด (%.4f, %.4f) [อำเภอเบตง จังหวัดยะลา]",
        aoi_cfg.buffer_km, aoi_cfg.lat, aoi_cfg.lon,
    )

    monitor_start = args.start_date
    monitor_end = args.end_date
    baseline_end = monitor_start
    baseline_start = (
        datetime.strptime(monitor_start, "%Y-%m-%d") - timedelta(days=args.baseline_days)
    ).strftime("%Y-%m-%d")

    log.info("ช่วง baseline: %s ถึง %s", baseline_start, baseline_end)
    log.info("ช่วงเฝ้าระวัง: %s ถึง %s", monitor_start, monitor_end)

    # --- ดึงข้อมูลแต่ละแหล่ง ---------------------------------------------------
    ndvi_baseline = get_sentinel2_ndvi_composite(aoi, baseline_start, baseline_end)
    ndvi_monitor = get_sentinel2_ndvi_composite(aoi, monitor_start, monitor_end)
    sar_change = compute_sar_change(aoi, baseline_start, baseline_end, monitor_start, monitor_end)
    rainfall = get_chirps_cumulative_rainfall(aoi, baseline_start, monitor_end)
    terrain = get_srtm_terrain(aoi)

    # --- รวมข้อมูลเป็นพื้นที่ต้องสงสัยดินถล่ม (vector) ----------------------------
    candidates = detect_landslide_candidates(sar_change, ndvi_baseline, ndvi_monitor, terrain, aoi)

    # --- รวมผลลัพธ์ราสเตอร์ทั้งหมดที่จะ export ------------------------------------
    raster_outputs = {
        "betong_sentinel1_sar_change": (sar_change, SCALE_S1),
        "betong_sentinel2_ndvi_monitor": (ndvi_monitor, SCALE_S2),
        "betong_chirps_rainfall_cumulative": (rainfall, SCALE_CHIRPS),
        "betong_srtm_terrain": (terrain, SCALE_SRTM),
    }

    if args.export_target == "drive":
        for name, (image, scale) in raster_outputs.items():
            export.export_image_to_drive(image, name, aoi, scale, args.drive_folder)
        export.export_vector_to_drive(candidates, "betong_landslide_candidates", args.drive_folder)
        log.info(
            "ส่งงาน export ทั้งหมดเข้าคิวแล้ว ติดตามความคืบหน้าได้ที่ "
            "https://code.earthengine.google.com/tasks"
        )
    else:  # local
        out_dir = Path(args.out_dir)
        for name, (image, scale) in raster_outputs.items():
            export.export_image_local(image, aoi, scale, out_dir / f"{name}.tif")
        export.export_vector_local(candidates, out_dir / "betong_landslide_candidates.geojson")
        log.info("บันทึกผลลัพธ์ทั้งหมดไว้ที่ %s", out_dir.resolve())


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Workflow ติดตามดินถล่มอำเภอเบตง จังหวัดยะลา ด้วย Google Earth Engine",
    )
    parser.add_argument("--project", required=True, help="GCP project ID ที่เปิดใช้งาน Earth Engine แล้ว")
    parser.add_argument(
        "--service-account-key",
        default=None,
        help="พาธไปยัง service-account JSON key (ถ้าไม่ระบุ จะใช้ interactive login แทน)",
    )

    parser.add_argument("--lon", type=float, default=BETONG_LON, help="ลองจิจูดจุดศูนย์กลาง AOI")
    parser.add_argument("--lat", type=float, default=BETONG_LAT, help="ละติจูดจุดศูนย์กลาง AOI")
    parser.add_argument("--buffer-km", type=float, default=DEFAULT_BUFFER_KM, help="รัศมี AOI หน่วยกิโลเมตร")

    parser.add_argument("--start-date", required=True, help="วันที่เริ่มช่วงเฝ้าระวัง (YYYY-MM-DD)")
    parser.add_argument("--end-date", required=True, help="วันที่สิ้นสุดช่วงเฝ้าระวัง (YYYY-MM-DD)")
    parser.add_argument(
        "--baseline-days", type=int, default=30,
        help="ความยาวช่วง baseline ก่อน --start-date (วัน)",
    )

    parser.add_argument(
        "--export-target", choices=["local", "drive"], default="local",
        help="เขียน GeoTIFF/GeoJSON ลงเครื่องโดยตรง หรือส่งงาน export เข้าคิว Earth Engine ไป Google Drive",
    )
    parser.add_argument("--out-dir", default="./output", help="โฟลเดอร์ปลายทางบนเครื่อง (โหมด local)")
    parser.add_argument(
        "--drive-folder", default="betong_landslide_monitoring",
        help="โฟลเดอร์ปลายทางบน Google Drive (โหมด drive)",
    )

    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        run_workflow(args)
    except Exception as exc:  # noqa: BLE001 - จุดดักจับข้อผิดพลาดสุดท้ายของ CLI
        log.error("Workflow ล้มเหลว: %s", exc)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
