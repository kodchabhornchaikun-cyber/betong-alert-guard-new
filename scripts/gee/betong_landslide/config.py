"""
config.py — ค่าคงที่และการตั้งค่าของโครงการติดตามดินถล่มอำเภอเบตง

รวมทุกอย่างที่ "ปรับแต่งได้" ไว้ในที่เดียว เพื่อไม่ให้ค่าคงที่กระจัดกระจาย
อยู่ในหลายไฟล์ (ยากต่อการดูแลรักษาและปรับจูนภายหลัง)
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

# python-dotenv โหลดไฟล์ .env (ถ้ามี) เข้าสู่ os.environ โดยอัตโนมัติ — สะดวกสำหรับ
# การพัฒนาบนเครื่อง local โดยไม่ต้อง export ตัวแปรแวดล้อมเองทุกครั้ง
try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover - dotenv เป็น optional convenience เท่านั้น
    pass

# ---------------------------------------------------------------------------
# พื้นที่ศึกษา (Area of Interest) — อำเภอเบตง จังหวัดยะลา
# ---------------------------------------------------------------------------

# พิกัดโดยประมาณของศูนย์กลางอำเภอเบตง จังหวัดยะลา
BETONG_LON = 101.0730
BETONG_LAT = 5.7746
DEFAULT_BUFFER_KM = 15  # รัศมี (กม.) รอบจุดศูนย์กลางที่นับเป็นพื้นที่ศึกษา

# ---------------------------------------------------------------------------
# ความละเอียด (สเกล, หน่วยเมตร) ที่ใช้ตอนดึง/ส่งออกข้อมูลแต่ละชนิด
#
# ใช้ความละเอียดดั้งเดิม (native resolution) ของแต่ละดาวเทียม/ชุดข้อมูล
# เพื่อเลี่ยงการ resample โดยไม่ตั้งใจ ซึ่งอาจทำให้ผลลัพธ์คลาดเคลื่อน
# ---------------------------------------------------------------------------
SCALE_S1 = 10        # Sentinel-1 GRD (SAR)
SCALE_S2 = 10        # Sentinel-2 (แถบ B4/B8 ที่ใช้คำนวณ NDVI)
SCALE_CHIRPS = 5000  # CHIRPS Daily rainfall (~5.5 กม.)
SCALE_SRTM = 30      # SRTM 30m DEM
SCALE_SMAP = 10000   # NASA-USDA SMAP10KM soil moisture (~10 กม.)

# ---------------------------------------------------------------------------
# เกณฑ์ (threshold) สำหรับตรวจหาพื้นที่ที่มีแนวโน้มเป็นดินถล่ม
#
# ค่าเหล่านี้เป็นจุดเริ่มต้นแบบระมัดระวัง (conservative) เท่านั้น ไม่ได้ผ่านการ
# สอบเทียบ (calibrate) กับฐานข้อมูลดินถล่มจริง — ควรปรับจูนก่อนนำไปใช้แจ้งเตือน
# ในสถานการณ์จริง
# ---------------------------------------------------------------------------
SAR_CHANGE_DB_THRESHOLD = 3.0   # ค่าเปลี่ยนแปลง backscatter (VV หรือ VH) หน่วย dB
NDVI_DROP_THRESHOLD = 0.25      # ค่า NDVI ที่ลดลง (บ่งชี้พืชพรรณสูญเสีย)
SLOPE_MIN_DEGREES = 15.0        # ดินถล่มแทบไม่เกิดบนพื้นที่ราบ
MIN_MAPPING_UNIT_PIXELS = 8     # ตัดกลุ่มพิกเซลขนาดเล็ก (speckle) ทิ้ง


# ---------------------------------------------------------------------------
# ค่าพารามิเตอร์การแสดงผล (visualization) เริ่มต้น สำหรับสร้าง Tile Map (XYZ)
# ของแต่ละชุดข้อมูล — ใช้กับ ee.Image.getMapId() ใน export.py
# ---------------------------------------------------------------------------
DEFAULT_VIS_PARAMS: dict[str, dict] = {
    "sentinel1_sar_change": {
        "bands": ["VV_change"],
        "min": -5,
        "max": 5,
        "palette": ["0000FF", "FFFFFF", "FF0000"],  # น้ำเงิน=ลดลง แดง=เพิ่มขึ้น
    },
    "sentinel2_ndvi": {
        "bands": ["NDVI"],
        "min": -0.2,
        "max": 0.9,
        "palette": ["8B4513", "FFFF00", "008000"],  # น้ำตาล -> เหลือง -> เขียวเข้ม
    },
    "chirps_rainfall": {
        "bands": ["rainfall_cumulative_mm"],
        "min": 0,
        "max": 500,
        "palette": ["FFFFFF", "00BFFF", "0000FF", "800080"],
    },
    "srtm_elevation": {
        "bands": ["elevation"],
        "min": 0,
        "max": 2000,
        "palette": ["006633", "E5FFCC", "662A00", "D8D8D8", "F5F5F5"],
    },
    "srtm_slope": {
        "bands": ["slope"],
        "min": 0,
        "max": 60,
        "palette": ["FFFFFF", "FFFF00", "FF8000", "FF0000"],
    },
}


@dataclass
class AOIConfig:
    """พื้นที่ศึกษา แสดงเป็นวงกลมรอบจุดศูนย์กลาง (lon, lat, รัศมีเป็นกม.)"""

    lon: float = BETONG_LON
    lat: float = BETONG_LAT
    buffer_km: float = DEFAULT_BUFFER_KM

    def to_geometry(self):
        """แปลงเป็น ee.Geometry — เรียกได้หลังจาก ee.Initialize() เท่านั้น"""
        import ee  # นำเข้าตอนเรียกใช้ ไม่ใช่ตอน import โมดูล เพื่อให้ import config
        # ได้โดยไม่ต้องพึ่ง Earth Engine (เช่น ตอนรัน unit test ที่ไม่มีเครดิต GEE)

        point = ee.Geometry.Point([self.lon, self.lat])
        return point.buffer(self.buffer_km * 1000)


@dataclass
class Settings:
    """ค่าตั้งค่าที่อ่านจากตัวแปรแวดล้อม (environment variables) / ไฟล์ .env

    ดูตัวอย่างค่าที่ต้องตั้งได้ใน `.env.example`
    """

    # หมายเหตุ: ใช้ default_factory (ไม่ใช่ os.getenv(...) ตรง ๆ ในค่าเริ่มต้น) เพื่อให้
    # อ่านตัวแปรแวดล้อม "ตอนสร้างอินสแตนซ์" ไม่ใช่ตอน import โมดูลครั้งแรก — สำคัญมาก
    # สำหรับการทดสอบที่ monkeypatch environment variable ระหว่างรัน test

    # GCP project ID ที่เปิดใช้งาน Earth Engine API แล้ว (บังคับ)
    ee_project: str = field(default_factory=lambda: os.getenv("EE_PROJECT", ""))
    # path ไปยัง service-account JSON key (ถ้าไม่ตั้งค่า จะใช้ interactive login แทน)
    ee_service_account_key: str | None = field(
        default_factory=lambda: os.getenv("EE_SERVICE_ACCOUNT_KEY") or None
    )

    # ค่าเริ่มต้นของ API server
    api_host: str = field(default_factory=lambda: os.getenv("API_HOST", "0.0.0.0"))
    api_port: int = field(default_factory=lambda: int(os.getenv("API_PORT", "8000")))

    # โฟลเดอร์สำหรับผลลัพธ์ที่ export แบบ local
    default_out_dir: Path = field(default_factory=lambda: Path(os.getenv("OUTPUT_DIR", "./output")))
    # โฟลเดอร์ปลายทางบน Google Drive สำหรับผลลัพธ์ที่ export แบบ drive
    default_drive_folder: str = field(
        default_factory=lambda: os.getenv("DRIVE_FOLDER", "betong_landslide_monitoring")
    )

    def validate(self) -> None:
        """ตรวจสอบว่าตั้งค่าที่จำเป็นครบก่อนเริ่ม initialize Earth Engine"""
        if not self.ee_project:
            raise ValueError(
                "ไม่พบ EE_PROJECT — ต้องตั้งค่า GCP project ID ที่เปิดใช้งาน Earth "
                "Engine ผ่านตัวแปรแวดล้อม EE_PROJECT หรือไฟล์ .env "
                "(ดูขั้นตอนใน README.md หัวข้อ 'การตั้งค่า Google Cloud Project')"
            )


def get_settings() -> Settings:
    """คืนค่า Settings ปัจจุบัน (อ่านจาก environment ทุกครั้งที่เรียก)"""
    return Settings()
