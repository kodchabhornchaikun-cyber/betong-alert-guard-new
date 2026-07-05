"""
sync_locations.py — ดึงข้อมูลจริงจาก Earth Engine มาอัปเดตตาราง `locations` ใน Supabase

แทนที่ข้อมูลจำลอง (supabase/functions/satellite-sim ที่สุ่มค่าจากชุดข้อมูลตัวอย่าง) ด้วย
ค่าจริงที่คำนวณจาก Sentinel-2 (NDVI/NDMI), CHIRPS (ฝนสะสม), SRTM (ความชัน) และ SMAP
(ความชื้นในดิน) สำหรับพิกัด (lat, lng) ของแต่ละจุดตรวจวัดในตาราง

ฟิลด์ที่อัปเดต (ดูสูตรคำนวณความเสี่ยงจริงที่ src/lib/risk-score.ts ของโปรเจกต์นี้):
    slope, rainfall, ndvi        -> ใช้ตรงในสูตรคำนวณความเสี่ยง (คะแนน 0-100)
    soil_moisture                -> ใช้ในสูตรคำนวณความเสี่ยงเช่นกัน (ผ่าน rainfallScore)
    ndmi                         -> เก็บไว้แสดงผลเท่านั้น ปัจจุบันยังไม่ถูกใช้ในสูตร
    confidence                   -> ตัวชี้วัด "ความครบถ้วนของข้อมูลดาวเทียม" (data
                                     availability) ไม่ใช่ความมั่นใจของสูตรความเสี่ยง —
                                     เป็นคนละความหมายกับที่ satellite-sim เคยสุ่มไว้

ต้องมีก่อนรัน (สำหรับข้อมูลจริง)
--------------------------------
1) เครดิต Earth Engine จริง (EE_PROJECT + การยืนยันตัวตน — ดู README.md หัวข้อ 1-4)
2) SUPABASE_SERVICE_ROLE_KEY จาก Supabase Dashboard > Project Settings > API
   ⚠️ คนละตัวกับ VITE_SUPABASE_PUBLISHABLE_KEY ที่ใช้ฝั่งเบราว์เซอร์ — service role key
   บายพาส Row Level Security ได้ทั้งหมด ห้าม commit เข้า git และห้ามใช้ฝั่ง client เด็ดขาด

โหมดข้อมูลจำลอง (Mock fallback)
--------------------------------
ยังไม่มี EE_PROJECT / ยังเชื่อมต่อ Earth Engine ไม่ได้? สคริปต์นี้จะ **สลับไปใช้ข้อมูลจำลอง
โดยอัตโนมัติ** (สุ่มค่าในช่วงเดียวกับ supabase/functions/satellite-sim) แทนที่จะรันไม่ได้เฉย ๆ
เพื่อให้ทดสอบ pipeline ทั้งหมด (Supabase, dashboard, LINE broadcast) ได้ก่อน โดยไม่ต้องรอสมัคร
Earth Engine เสร็จ — เมื่อตั้งค่า EE_PROJECT ให้ถูกต้องแล้ว (เช่น หลังสมัคร GCP/Earth Engine
เรียบร้อย) แค่รันคำสั่งเดิมอีกครั้ง (ไม่ต้องแก้โค้ด) สคริปต์จะสลับไปดึงข้อมูลจริงให้เองทันที
ค่าที่ได้จากโหมดนี้จะขึ้น log ว่า "[MOCK]" กำกับไว้ชัดเจนเสมอ ไม่ปะปนกับข้อมูลจริง

การรัน
-------
    python sync_locations.py --dry-run     # คำนวณค่าทั้งหมดแล้ว "แสดงผลอย่างเดียว" ไม่เขียนลง DB
    python sync_locations.py               # คำนวณแล้วอัปเดต Supabase จริง (ใช้ข้อมูลจริงถ้าเชื่อม EE ได้)
    python sync_locations.py --mock        # บังคับใช้ข้อมูลจำลอง แม้จะตั้งค่า EE ไว้แล้วก็ตาม
"""

from __future__ import annotations

import argparse
import logging
import os
import random
import sys
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

import ee
import httpx

from betong_landslide import auth
from betong_landslide.config import SCALE_CHIRPS, SCALE_S2, SCALE_SMAP, SCALE_SRTM, get_settings
from betong_landslide.logging_utils import configure_logging
from betong_landslide.sources.chirps import get_chirps_cumulative_rainfall
from betong_landslide.sources.sentinel2 import get_sentinel2_indices_composite
from betong_landslide.sources.smap import get_surface_soil_moisture
from betong_landslide.sources.srtm import get_srtm_terrain

configure_logging()
log = logging.getLogger("betong_landslide.sync_locations")

# --- ค่าตั้งค่าของสคริปต์นี้โดยเฉพาะ ---
BUFFER_M = 300              # รัศมีรอบแต่ละจุดตรวจวัดที่ใช้คำนวณค่าเฉลี่ย (เมตร)
RAINFALL_WINDOW_DAYS = 30    # ฝนสะสมย้อนหลังกี่วัน (ตัวกระตุ้นระยะสั้น ต่างจาก susceptibility รายปี)
NDVI_WINDOW_DAYS = 60        # หน้าต่างเวลาดึงภาพ Sentinel-2 (ยาวกว่าปกติ เพื่อให้พอมีฉากไร้เมฆ)
EXPECTED_S2_SCENES = 6       # ใช้คำนวณ "confidence" (data availability) แบบคร่าว ๆ เท่านั้น
SOIL_MOISTURE_MAX_MM = 50    # ค่าความชื้นผิวดิน (มม.) ที่ถือว่า "อิ่มตัวเต็มที่" ใช้ปรับสเกลเป็น 0-100


@dataclass
class SupabaseSettings:
    """อ่านค่าตั้งค่า Supabase จาก environment variable (ดู .env.example)"""

    url: str = field(default_factory=lambda: os.getenv("SUPABASE_URL", ""))
    service_role_key: str = field(default_factory=lambda: os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""))

    def validate(self) -> None:
        if not self.url or not self.service_role_key:
            raise ValueError(
                "ต้องตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ก่อนรันสคริปต์นี้ "
                "(ดูคำแนะนำใน README.md หัวข้อ 'ซิงก์ข้อมูลจริงเข้า Supabase')"
            )


def scale_soil_moisture_pct(mm: float | None) -> int | None:
    """แปลงความชื้นผิวดิน (มม., 0-5 ซม.) เป็นค่า 0-100 ให้เข้ากับ schema เดิมของตาราง

    เป็นการปรับสเกลแบบประมาณ (clamp ที่ SOIL_MOISTURE_MAX_MM แล้ว normalize) ไม่ใช่ค่า
    volumetric water content ที่ผ่านการสอบเทียบ — ถ้าต้องการความแม่นยำกว่านี้ ควรใช้ข้อมูล
    จาก GISTDA SMAP โดยตรงแทน (ดูคอมเมนต์ใน betong_landslide/sources/smap.py)
    """
    if mm is None:
        return None
    clamped = max(0.0, min(mm, SOIL_MOISTURE_MAX_MM))
    return round(clamped / SOIL_MOISTURE_MAX_MM * 100)


def generate_mock_values() -> dict[str, Any]:
    """สุ่มค่าจำลอง 1 ชุด (ช่วงตัวเลขเดียวกับ supabase/functions/satellite-sim/dataset.ts)

    ⚠️ ไม่ใช่ข้อมูลดาวเทียมจริง ใช้เฉพาะทดสอบ pipeline ตอนยังไม่มีเครดิต Earth Engine เท่านั้น
    ห้ามใช้ค่าจากฟังก์ชันนี้ประกอบการตัดสินใจ/แจ้งเตือนสถานการณ์จริงเด็ดขาด
    """
    return {
        "slope": round(random.uniform(1, 60), 1),
        "rainfall": round(random.uniform(0, 250), 1),
        "ndvi": round(random.uniform(0, 1), 3),
        "ndmi": round(random.uniform(0, 1), 3),
        "soil_moisture": round(random.uniform(0, 100)),
        "confidence": 78 + round(random.uniform(0, 19)),
    }


def fetch_locations(supa: SupabaseSettings) -> list[dict[str, Any]]:
    """ดึงรายการจุดตรวจวัดทั้งหมด (id, lat, lng) จากตาราง locations"""
    resp = httpx.get(
        f"{supa.url}/rest/v1/locations",
        params={"select": "id,lat,lng"},
        headers={"apikey": supa.service_role_key, "Authorization": f"Bearer {supa.service_role_key}"},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


def update_location(supa: SupabaseSettings, loc_id: str, values: dict[str, Any]) -> None:
    """อัปเดตแถวเดียวในตาราง locations ด้วย PostgREST PATCH"""
    resp = httpx.patch(
        f"{supa.url}/rest/v1/locations",
        params={"id": f"eq.{loc_id}"},
        headers={
            "apikey": supa.service_role_key,
            "Authorization": f"Bearer {supa.service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
        json=values,
        timeout=30,
    )
    resp.raise_for_status()


def build_points_fc(locations: list[dict[str, Any]]) -> ee.FeatureCollection:
    """สร้าง FeatureCollection ของวงกลมรัศมี BUFFER_M รอบแต่ละจุด พร้อม property 'loc_id'"""
    features = [
        ee.Feature(ee.Geometry.Point([loc["lng"], loc["lat"]]).buffer(BUFFER_M), {"loc_id": loc["id"]})
        for loc in locations
    ]
    return ee.FeatureCollection(features)


def reduce_mean_per_point(
    image: ee.Image, band: str, points_fc: ee.FeatureCollection, scale: int
) -> dict[str, float | None]:
    """คำนวณค่าเฉลี่ยของ band ที่ระบุ ณ ทุกจุดใน points_fc ด้วย reduceRegions เพียงครั้งเดียว

    ใช้ reduceRegions (ไม่ใช่ reduceRegion วนลูปทีละจุด) เพื่อให้ต้องเรียก .getInfo() แค่ครั้ง
    เดียวต่อ 1 ปัจจัย แทนที่จะเป็น 1 ครั้งต่อ 1 จุด — สำคัญมากเมื่อตาราง locations มีจำนวนแถว
    เพิ่มขึ้นในอนาคต (ลดจำนวนรอบสื่อสารกับ Earth Engine server)
    """
    reduced = image.select(band).reduceRegions(collection=points_fc, reducer=ee.Reducer.mean(), scale=scale)
    result: dict[str, float | None] = {}
    for f in reduced.getInfo()["features"]:
        props = f["properties"]
        result[props["loc_id"]] = props.get("mean")
    return result


def run_mock_sync(supa: SupabaseSettings, locations: list[dict[str, Any]], dry_run: bool) -> None:
    """อัปเดตทุกจุดด้วยข้อมูลจำลอง (ใช้ตอนยังเชื่อมต่อ Earth Engine จริงไม่ได้)"""
    log.warning(
        "กำลังรันในโหมดข้อมูลจำลอง (MOCK) — ค่าที่เขียนลง DB เป็นค่าสุ่ม ไม่ใช่ข้อมูลดาวเทียมจริง "
        "เมื่อตั้งค่า EE_PROJECT และยืนยันตัวตน Earth Engine สำเร็จแล้ว ให้รันคำสั่งเดิมอีกครั้ง "
        "(ไม่ต้องใส่ --mock) จะสลับไปดึงข้อมูลจริงให้อัตโนมัติ"
    )
    updated_at = datetime.now(timezone.utc).isoformat()
    updated_count = 0
    skipped_count = 0

    for loc in locations:
        values = generate_mock_values()
        values["updated_at"] = updated_at
        if dry_run:
            log.info("[MOCK][DRY RUN] %s -> %s", loc["id"], values)
        else:
            try:
                update_location(supa, loc["id"], values)
                log.info("[MOCK] อัปเดต %s สำเร็จ: %s", loc["id"], values)
            except httpx.HTTPStatusError as exc:
                log.error("[MOCK] อัปเดต %s ล้มเหลว: %s", loc["id"], exc.response.text)
                skipped_count += 1
                continue
        updated_count += 1

    log.info(
        "[MOCK] เสร็จสิ้น — อัปเดตสำเร็จ %d จุด, ข้าม %d จุด%s",
        updated_count, skipped_count, " (โหมด DRY RUN ไม่ได้เขียนลง DB จริง)" if dry_run else "",
    )


def run_sync(dry_run: bool, force_mock: bool = False) -> None:
    supa = SupabaseSettings()
    supa.validate()

    locations = fetch_locations(supa)
    if not locations:
        log.warning("ไม่พบข้อมูลในตาราง locations — ไม่มีอะไรให้อัปเดต")
        return
    log.info("พบ %d จุดตรวจวัดในตาราง locations", len(locations))

    # ลองต่อ Earth Engine จริงก่อนเสมอ (เว้นแต่สั่ง --mock บังคับ) ถ้าล้มเหลว (ยังไม่ได้ตั้งค่า
    # EE_PROJECT, ยังไม่ได้ลงทะเบียน Earth Engine, หรือยืนยันตัวตนไม่ผ่าน) ให้สลับไปโหมดจำลอง
    # แทนการหยุดรันไปเลย เพื่อให้ทดสอบส่วนที่เหลือของระบบได้ก่อนพร้อมค่อยเปิดใช้ของจริง
    use_mock = force_mock
    if not use_mock:
        try:
            settings = get_settings()
            settings.validate()
            auth.initialize_earth_engine(
                project=settings.ee_project, service_account_key=settings.ee_service_account_key
            )
        except Exception as exc:  # noqa: BLE001 - ตั้งใจดักทุก error ของการเชื่อมต่อ EE เพื่อ fallback
            log.warning(
                "เชื่อมต่อ Earth Engine ไม่สำเร็จ (%s) — สลับไปใช้ข้อมูลจำลอง (MOCK) แทนโดยอัตโนมัติ",
                exc,
            )
            use_mock = True

    if use_mock:
        run_mock_sync(supa, locations, dry_run)
        return

    points_fc = build_points_fc(locations)
    aoi = points_fc.geometry().bounds()

    end_dt = datetime.now(timezone.utc)
    end_str = end_dt.strftime("%Y-%m-%d")
    rainfall_start = (end_dt - timedelta(days=RAINFALL_WINDOW_DAYS)).strftime("%Y-%m-%d")
    ndvi_start = (end_dt - timedelta(days=NDVI_WINDOW_DAYS)).strftime("%Y-%m-%d")

    log.info("ดึงข้อมูลแต่ละแหล่ง (ช่วงฝน %s ถึง %s, ช่วง NDVI/NDMI %s ถึง %s)...",
             rainfall_start, end_str, ndvi_start, end_str)

    terrain = get_srtm_terrain(aoi)
    s2_composite, s2_scene_count = get_sentinel2_indices_composite(aoi, ndvi_start, end_str)
    rainfall = get_chirps_cumulative_rainfall(aoi, rainfall_start, end_str)
    soil_moisture = get_surface_soil_moisture(aoi, rainfall_start, end_str)

    # confidence (data availability) เป็นค่าเดียวกันสำหรับทุกจุดในรอบนี้ (ไม่แปรผันเชิงพื้นที่)
    # เพราะคำนวณจากจำนวนฉาก Sentinel-2 ที่ผ่านการกรองเมฆได้ทั้ง AOI ไม่ใช่ต่อจุด
    confidence_pct = round(min(s2_scene_count / EXPECTED_S2_SCENES, 1.0) * 100)
    log.info("Sentinel-2 ใช้ได้ %d ฉาก -> confidence (data availability) = %d%%", s2_scene_count, confidence_pct)

    slope_by_id = reduce_mean_per_point(terrain, "slope", points_fc, SCALE_SRTM)
    ndvi_by_id = reduce_mean_per_point(s2_composite, "NDVI", points_fc, SCALE_S2)
    ndmi_by_id = reduce_mean_per_point(s2_composite, "NDMI", points_fc, SCALE_S2)
    rainfall_by_id = reduce_mean_per_point(rainfall, "rainfall_cumulative_mm", points_fc, SCALE_CHIRPS)
    soil_by_id = reduce_mean_per_point(soil_moisture, "soil_moisture_mm", points_fc, SCALE_SMAP)

    updated_at = end_dt.isoformat()
    updated_count = 0
    skipped_count = 0

    for loc in locations:
        loc_id = loc["id"]
        values: dict[str, Any] = {
            "slope": slope_by_id.get(loc_id),
            "ndvi": ndvi_by_id.get(loc_id),
            "ndmi": ndmi_by_id.get(loc_id),
            "rainfall": rainfall_by_id.get(loc_id),
            "soil_moisture": scale_soil_moisture_pct(soil_by_id.get(loc_id)),
            "confidence": confidence_pct,
        }
        # ตัดฟิลด์ที่เป็น None ทิ้ง (เช่น จุดนั้นถูกเมฆบังจน Sentinel-2 ไม่มีค่า) เพื่อไม่ให้
        # เขียนทับค่าดี ๆ เดิมในฐานข้อมูลด้วยค่าว่าง
        values = {k: v for k, v in values.items() if v is not None}
        if not values:
            log.warning("จุด %s: ไม่มีค่าที่คำนวณได้เลย (อาจถูกเมฆบัง/นอกขอบเขตข้อมูล) — ข้าม", loc_id)
            skipped_count += 1
            continue
        values["updated_at"] = updated_at

        if dry_run:
            log.info("[DRY RUN] %s -> %s", loc_id, values)
        else:
            try:
                update_location(supa, loc_id, values)
                log.info("อัปเดต %s สำเร็จ: %s", loc_id, values)
            except httpx.HTTPStatusError as exc:
                log.error("อัปเดต %s ล้มเหลว: %s", loc_id, exc.response.text)
                skipped_count += 1
                continue
        updated_count += 1

    log.info(
        "เสร็จสิ้น — อัปเดตสำเร็จ %d จุด, ข้าม %d จุด%s",
        updated_count, skipped_count, " (โหมด DRY RUN ไม่ได้เขียนลง DB จริง)" if dry_run else "",
    )


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="ซิงก์ข้อมูลจริงจาก Earth Engine เข้าตาราง locations ใน Supabase",
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="คำนวณค่าทั้งหมดแล้วแสดงผลใน log เท่านั้น ไม่เขียนลง Supabase จริง",
    )
    parser.add_argument(
        "--mock", action="store_true",
        help="บังคับใช้ข้อมูลจำลองแทนของจริง แม้จะตั้งค่า Earth Engine ไว้แล้วก็ตาม (สำหรับทดสอบ)",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        run_sync(dry_run=args.dry_run, force_mock=args.mock)
    except Exception as exc:  # noqa: BLE001 - จุดดักจับข้อผิดพลาดสุดท้ายของสคริปต์
        log.error("ซิงก์ข้อมูลล้มเหลว: %s", exc)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
