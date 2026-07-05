# ระบบติดตาม/เฝ้าระวังดินถล่ม อำเภอเบตง จังหวัดยะลา (Google Earth Engine)

ระบบดึงและวิเคราะห์ข้อมูลดาวเทียม/ภูมิสารสนเทศจาก [Google Earth Engine (GEE)](https://earthengine.google.com/)
สำหรับสนับสนุนการเฝ้าระวังดินถล่มในพื้นที่อำเภอเบตง จังหวัดยะลา ประกอบด้วย:

| แหล่งข้อมูล | ใช้ตรวจจับอะไร |
|---|---|
| **Sentinel-1** (SAR) | การเปลี่ยนแปลงพื้นผิวดิน (backscatter) — ทะลุเมฆได้ ใช้ได้ทั้งกลางวัน-กลางคืน |
| **Sentinel-2** (Optical) | ค่า **NDVI** — บ่งชี้การสูญเสียพืชปกคลุมดิน |
| **CHIRPS** | ปริมาณฝนสะสม — ตัวกระตุ้นหลักของดินถล่มจากฝน |
| **SRTM DEM** | ความชัน/ทิศลาดเอียง — ปัจจัยความเสี่ยงเชิงพื้นที่ |

ผลลัพธ์จากทั้ง 4 แหล่งจะถูกนำมารวมกัน (fusion) เพื่อคัดกรอง **พื้นที่ต้องสงสัยว่าเป็นดินถล่ม**
และส่งออกได้ทั้งแบบไฟล์ (**GeoTIFF**, **GeoJSON**) และแบบ **Tile Map (XYZ)** สำหรับแสดงผลบนแผนที่เว็บ

> 📍 มองหาแผนที่ **ความเสี่ยงดินถล่มเชิงพื้นที่ (susceptibility) ด้วย Random Forest** ที่รันบน
> Google Earth Engine Code Editor โดยตรง (คนละแบบกับระบบเฝ้าระวัง near real-time ในโฟลเดอร์นี้)
> ดูได้ที่ [`gee_editor/`](gee_editor) แทน

> ⚠️ **ข้อจำกัดสำคัญ**: เกณฑ์ตรวจจับในโค้ดนี้ (`betong_landslide/config.py`) เป็นค่าเริ่มต้นแบบระมัดระวัง
> **ยังไม่ได้ผ่านการสอบเทียบ (calibrate)** กับฐานข้อมูลดินถล่มจริงในพื้นที่ ห้ามนำไปใช้เป็นระบบ
> แจ้งเตือนสาธารณะโดยตรงโดยไม่ผ่านการตรวจสอบ/ปรับจูนกับผู้เชี่ยวชาญด้านธรณีวิทยาก่อน

---

## โครงสร้างโปรเจกต์

```
scripts/gee/
├── api.py                      # REST API (FastAPI) — จุดเริ่มสำหรับรัน API server
├── cli.py                      # เครื่องมือบรรทัดคำสั่ง — จุดเริ่มสำหรับรัน workflow แบบ batch
├── sync_locations.py            # ซิงก์ข้อมูลจริงเข้าตาราง locations ใน Supabase (แทน satellite-sim)
├── requirements.txt
├── .env.example                # ตัวอย่างค่าตั้งค่า (คัดลอกเป็น .env)
├── betong_landslide/            # ไลบรารีหลัก (ใช้ร่วมกันทั้ง cli.py, api.py, sync_locations.py)
│   ├── config.py                #   ค่าคงที่ของโครงการ (AOI, สเกล, threshold, vis params)
│   ├── auth.py                  #   ยืนยันตัวตน + initialize Earth Engine
│   ├── logging_utils.py         #   ตั้งค่า logging (แก้ปัญหาแสดงผลภาษาไทยบน Windows)
│   ├── detection.py             #   ตรรกะรวมข้อมูล (fusion) หาพื้นที่เสี่ยงดินถล่ม
│   ├── export.py                #   ส่งออก GeoTIFF / GeoJSON / Tile Map (XYZ)
│   ├── schemas.py                #   Pydantic models ของ REST API
│   └── sources/                  #   โมดูลดึงข้อมูลรายชนิด
│       ├── sentinel1.py          #     SAR + speckle filter + ค่าเปลี่ยนแปลง backscatter
│       ├── sentinel2.py          #     cloud mask + NDVI + NDMI
│       ├── chirps.py             #     ปริมาณฝนสะสม
│       ├── srtm.py               #     elevation/slope/aspect
│       └── smap.py               #     ความชื้นผิวดิน (SMAP)
├── gee_editor/                   # สคริปต์ JS สำหรับ GEE Code Editor (แผนที่ susceptibility ด้วย RF)
└── tests/
    ├── conftest.py               #   ปลอมการยืนยันตัวตน EE สำหรับ unit test
    ├── test_config.py            #   unit test (ไม่ต้องมีเครดิต GEE จริง)
    ├── test_api.py               #   unit test ของ REST API (routing/validation)
    └── test_integration_live.py  #   integration test (ต้องมีเครดิต GEE จริง, ข้ามอัตโนมัติถ้าไม่ตั้งค่า)
```

`cli.py` และ `api.py` เป็นเพียง "ตัวเรียกใช้" (orchestrator/entry point) เท่านั้น — ตรรกะจริงทั้งหมด
อยู่ใน `betong_landslide/` เพื่อไม่ให้โค้ดซ้ำซ้อนกันระหว่างสองทางเข้าใช้งาน และเพื่อให้ทดสอบ/พัฒนาต่อได้ง่าย

---

## 1) การสมัครและตั้งค่า Google Cloud Project + Earth Engine

ทำครั้งเดียวต่อโครงการ (ไม่ต้องทำซ้ำทุกครั้งที่รันโค้ด)

1. **สร้าง/เลือก Google Cloud Project**
   - เข้า [console.cloud.google.com](https://console.cloud.google.com/) แล้วสร้างโปรเจกต์ใหม่ (หรือใช้โปรเจกต์เดิม)
   - จดจำ **Project ID** ไว้ (จะใช้เป็นค่า `EE_PROJECT` ในขั้นตอนถัดไป)

2. **เปิดใช้งาน Earth Engine API**
   - ไปที่ [APIs & Services > Library](https://console.cloud.google.com/apis/library) ค้นหา **"Earth Engine API"** แล้วกด **Enable**

3. **ลงทะเบียน Project กับ Earth Engine**
   - ไปที่ https://code.earthengine.google.com/register
   - เลือกประเภทการใช้งาน (Noncommercial สำหรับงานวิจัย/หน่วยงานรัฐ/การศึกษา หรือ Commercial ตามความเหมาะสม)
   - เลือก **"Use with an existing Cloud Project"** แล้วเลือก Project ที่สร้างไว้ในข้อ 1
   - รอการอนุมัติ (โดยทั่วไปจะได้รับสิทธิ์ใช้งานทันทีหรือภายในไม่กี่นาทีสำหรับบัญชีทั่วไป)

4. **(สำหรับ production/cron/server เท่านั้น) สร้าง Service Account**
   - ไปที่ [IAM & Admin > Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts) กด **Create Service Account**
   - ให้สิทธิ์ (Role) เป็น **"Earth Engine Resource Viewer"** (หรือ **"Earth Engine Resource Writer"**
     ถ้าต้องการ export ข้อมูลไป Google Drive/Cloud Storage ด้วย)
   - ไปที่แท็บ **Keys** ของ service account นั้น กด **Add Key > Create new key > JSON** เพื่อดาวน์โหลดไฟล์ JSON key
   - เก็บไฟล์นี้ไว้ในที่ปลอดภัย **ห้าม commit เข้า git** (โปรเจกต์นี้ ignore ไฟล์ `.env` ให้แล้ว
     แต่ไฟล์ key ควรเก็บนอกโฟลเดอร์โปรเจกต์หรือเพิ่มใน `.gitignore` เองด้วย)

---

## 2) การติดตั้ง

ต้องมี Python 3.10 ขึ้นไป

```bash
cd scripts/gee

# แนะนำให้สร้าง virtual environment แยกจาก Python หลักของเครื่อง
python -m venv .venv
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

---

## 3) การตั้งค่า (.env)

```bash
cp .env.example .env
```

แล้วแก้ไข `.env`:

```dotenv
EE_PROJECT=my-gcp-project-id          # Project ID จากขั้นตอนที่ 1
# EE_SERVICE_ACCOUNT_KEY=./service_account.json   # ใส่เฉพาะโหมด production (ดูหัวข้อถัดไป)
```

---

## 4) การยืนยันตัวตน (Authentication)

โค้ดนี้รองรับ 2 รูปแบบ (ดู `betong_landslide/auth.py`) — เลือกใช้อัตโนมัติตามว่ามีการตั้งค่า
`EE_SERVICE_ACCOUNT_KEY` หรือไม่:

### แบบที่ 1: Interactive (สำหรับพัฒนาบนเครื่อง local)

ไม่ต้องตั้งค่า `EE_SERVICE_ACCOUNT_KEY` — ครั้งแรกที่รัน โปรแกรมจะเปิดเบราว์เซอร์ให้ล็อกอิน
ด้วยบัญชี Google ที่ลงทะเบียน Earth Engine ไว้ แล้วแคช OAuth token ไว้ในเครื่อง รันครั้งต่อไป
จะไม่ถามซ้ำ

### แบบที่ 2: Service Account (สำหรับ production/cron/server)

ตั้งค่า `EE_SERVICE_ACCOUNT_KEY=./service_account.json` ชี้ไปยังไฟล์ JSON key ที่สร้างไว้ในขั้นตอนที่ 1
ข้อ 4 — ไม่ต้องเปิดเบราว์เซอร์ เหมาะกับงานที่รันอัตโนมัติหรือรันบนเซิร์ฟเวอร์ที่ไม่มีหน้าจอ

---

## 5) วิธีรัน — CLI (batch workflow)

รันครบ pipeline ครั้งเดียว (ดึงข้อมูลทั้ง 4 แหล่ง คำนวณพื้นที่เสี่ยง แล้ว export):

```bash
# Export ลงเครื่องโดยตรง (เหมาะกับพื้นที่เล็ก/ทดสอบ)
python cli.py \
    --project my-gcp-project-id \
    --start-date 2026-05-01 --end-date 2026-07-01 \
    --baseline-days 30 \
    --out-dir ./output --export-target local

# Export ไป Google Drive (เหมาะกับพื้นที่ใหญ่/production) ด้วย service account
python cli.py \
    --project my-gcp-project-id \
    --service-account-key ./service_account.json \
    --start-date 2026-05-01 --end-date 2026-07-01 \
    --export-target drive --drive-folder betong-landslide
```

ผลลัพธ์ที่ได้ (โหมด local): `output/betong_sentinel1_sar_change.tif`,
`output/betong_sentinel2_ndvi_monitor.tif`, `output/betong_chirps_rainfall_cumulative.tif`,
`output/betong_srtm_terrain.tif`, `output/betong_landslide_candidates.geojson`

ดูพารามิเตอร์ทั้งหมด: `python cli.py --help`

---

## 6) วิธีรัน — REST API

```bash
uvicorn api:app --reload --host 0.0.0.0 --port 8000
```

เปิด **interactive API docs** (Swagger UI) ได้ที่ http://localhost:8000/docs — ทดสอบ endpoint
ทุกตัวได้จากหน้านี้โดยตรงโดยไม่ต้องเขียนโค้ดเรียกเอง

### รายการ Endpoint

| Method | Path | คำอธิบาย |
|---|---|---|
| GET | `/health` | ตรวจสอบสถานะ API และการเชื่อมต่อ Earth Engine |
| GET | `/api/v1/tiles/sentinel1-sar-change` | Tile map ค่าเปลี่ยนแปลง SAR backscatter |
| GET | `/api/v1/tiles/sentinel2-ndvi` | Tile map ของ NDVI composite |
| GET | `/api/v1/tiles/chirps-rainfall` | Tile map ของปริมาณฝนสะสม |
| GET | `/api/v1/tiles/srtm-terrain` | Tile map ของภูมิประเทศ (`?band=elevation\|slope\|aspect`) |
| GET | `/api/v1/landslide/candidates` | พื้นที่ต้องสงสัยดินถล่ม (คืนค่าเป็น **GeoJSON** โดยตรง) |
| POST | `/api/v1/export/geotiff` | สั่ง export ราสเตอร์เป็น GeoTIFF (local หรือ Drive) |
| POST | `/api/v1/export/geojson` | สั่ง export เวกเตอร์ (พื้นที่เสี่ยง) เป็น GeoJSON |
| GET | `/api/v1/export/status/{job_id}` | ตรวจสอบความคืบหน้าของงาน export |

### ตัวอย่างการเรียกด้วย curl

```bash
# ตรวจสุขภาพระบบ
curl "http://localhost:8000/health"

# ขอ tile map ของ NDVI ช่วงเดือนพฤษภาคม 2569
curl "http://localhost:8000/api/v1/tiles/sentinel2-ndvi?start_date=2026-05-01&end_date=2026-05-31"

# ขอพื้นที่ต้องสงสัยดินถล่มเป็น GeoJSON โดยตรง
curl "http://localhost:8000/api/v1/landslide/candidates?start_date=2026-05-01&end_date=2026-07-01&baseline_days=30"

# สั่ง export GeoTIFF ของ SRTM ไป Google Drive
curl -X POST "http://localhost:8000/api/v1/export/geotiff" \
    -H "Content-Type: application/json" \
    -d '{"dataset":"srtm_terrain","start_date":"2026-05-01","end_date":"2026-07-01","target":"drive","drive_folder":"betong-landslide"}'

# ตรวจสอบสถานะงาน export (ใช้ job_id ที่ได้จากคำสั่งก่อนหน้า)
curl "http://localhost:8000/api/v1/export/status/<job_id>"
```

### นำ Tile Map ไปแสดงบนแผนที่เว็บ (ตัวอย่าง Leaflet)

`tile_url` ที่ได้จาก endpoint กลุ่ม `/api/v1/tiles/*` เป็น URL template รูปแบบ `{z}/{x}/{y}`
นำไปใส่ใน `L.tileLayer(...)` ได้ทันที โดยไม่ต้องดาวน์โหลดไฟล์ราสเตอร์มาไว้ฝั่งไคลเอนต์:

```js
const res = await fetch(
  "http://localhost:8000/api/v1/tiles/sentinel2-ndvi?start_date=2026-05-01&end_date=2026-05-31"
);
const { tile_url } = await res.json();
L.tileLayer(tile_url, { attribution: "Google Earth Engine" }).addTo(map);
```

---

## 7) ซิงก์ข้อมูลจริงเข้า Supabase (แทนที่ satellite-sim)

โปรเจกต์นี้มีตาราง `locations` (คอลัมน์ `lat`, `lng`, `slope`, `rainfall`, `ndvi`, `ndmi`,
`soil_moisture`, `confidence`) ที่ขับเคลื่อนแดชบอร์ดหลัก ปัจจุบันถูกเติมด้วย **ข้อมูลสุ่ม**
จาก edge function `supabase/functions/satellite-sim` เท่านั้น — `sync_locations.py` เป็นสคริปต์
ที่ดึงพิกัดของแต่ละแถวมาคำนวณค่าจริงจาก Earth Engine แล้วเขียนกลับเข้าตารางเดียวกัน

ฟิลด์ที่คำนวณจริง: `slope` (SRTM), `ndvi`/`ndmi` (Sentinel-2), `rainfall` (CHIRPS ฝนสะสม 30 วัน
ล่าสุด — คนละแนวคิดกับฝนรายปีที่ `cli.py`/`api.py` ใช้), `soil_moisture` (SMAP, ปรับสเกลเป็น 0-100
แบบประมาณ) และ `confidence` (สัดส่วนภาพ Sentinel-2 ที่ไร้เมฆพอใช้งานได้ — เป็นตัวชี้วัด "ความครบถ้วน
ของข้อมูล" ไม่ใช่ความมั่นใจของสูตรคำนวณความเสี่ยง) สูตรคำนวณคะแนนความเสี่ยง/ระดับเตือนภัยที่แสดงบน
แดชบอร์ดอยู่ที่ `src/lib/risk-score.ts` ของเว็บแอป (คำนวณฝั่ง client จากค่าที่สคริปต์นี้เขียนไว้ ไม่ได้
คำนวณในสคริปต์นี้) — `sync_locations.py` มีหน้าที่แค่เติมค่าดิบที่ถูกต้องให้สูตรนั้นใช้เท่านั้น

### สิ่งที่ต้องมีก่อนรัน (สำหรับข้อมูลจริง)

1. ทำตามขั้นตอนที่ 1-4 ด้านบนให้ครบ (มี `EE_PROJECT` และยืนยันตัวตน Earth Engine ได้แล้ว)
2. เพิ่ม `SUPABASE_URL` และ `SUPABASE_SERVICE_ROLE_KEY` ใน `.env`
   (คีย์นี้ดูได้ที่ Supabase Dashboard > Project Settings > API — **คนละตัวกับ**
   `VITE_SUPABASE_PUBLISHABLE_KEY` ที่ใช้ในเว็บแอป ห้าม commit เข้า git และห้ามใช้ฝั่ง browser)

### 🔄 โหมดข้อมูลจำลอง (Mock fallback) — ใช้งานได้ทันทีแม้ยังไม่มี GCP/Earth Engine

**ต้องมี `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` เสมอ** (เพื่อรู้ว่าจะเขียนไปที่ไหน) แต่ **ไม่
จำเป็นต้องมี `EE_PROJECT`/เครดิต Earth Engine** — ถ้าสคริปต์เชื่อมต่อ Earth Engine ไม่สำเร็จ (ยังไม่ได้
ตั้งค่า, ยังไม่ได้ลงทะเบียน, หรือยืนยันตัวตนไม่ผ่าน) จะ**สลับไปใช้ข้อมูลจำลองให้อัตโนมัติ** (ค่าสุ่มใน
ช่วงเดียวกับ `supabase/functions/satellite-sim`) แทนที่จะรันไม่ผ่านไปเลย log ทุกบรรทัดของโหมดนี้จะขึ้น
`[MOCK]` กำกับไว้ชัดเจน ไม่ปะปนกับข้อมูลจริง

พูดง่าย ๆ คือ **รันคำสั่งเดียวกันได้ตลอด** ไม่ว่าจะมี GCP/Earth Engine หรือยังไม่มี:
- ตอนนี้ (ยังไม่ได้สมัคร Earth Engine) → รันแล้วได้ข้อมูลจำลอง เห็นแดชบอร์ดขยับ/ทดสอบทั้งระบบได้ก่อน
- วันที่สมัคร/จ่ายค่า GCP + ทำตามขั้นตอนที่ 1-4 เสร็จแล้ว → **รันคำสั่งเดิมอีกครั้งโดยไม่ต้องแก้โค้ด**
  จะสลับไปดึงข้อมูลจริงจาก Earth Engine ให้เองทันที

ถ้าต้องการบังคับใช้ข้อมูลจำลองไว้ก่อนเสมอ (เช่น ทดสอบโดยไม่อยากเผลอยิง quota ของ Earth Engine)
ใช้ flag `--mock` ได้โดยตรง

### วิธีรัน

```bash
# ทดสอบก่อน — คำนวณค่าทั้งหมดแล้วแสดงผลใน log อย่างเดียว ไม่เขียนลง Supabase
python sync_locations.py --dry-run

# เขียนค่าลงตาราง locations (ใช้ข้อมูลจริงถ้าเชื่อม Earth Engine ได้ ไม่งั้น fallback เป็น mock อัตโนมัติ)
python sync_locations.py

# บังคับใช้ข้อมูลจำลองเสมอ ไม่ว่าจะตั้งค่า Earth Engine ไว้แล้วหรือไม่
python sync_locations.py --mock
```

แนะนำให้รัน `--dry-run` ก่อนเสมอในการใช้งานครั้งแรก เพื่อตรวจดูว่าตัวเลขที่คำนวณได้สมเหตุสมผล
ก่อนเขียนทับข้อมูลจริงในฐานข้อมูล ต้องการรันอัตโนมัติเป็นรอบ ให้ตั้ง cron/Task Scheduler เรียกคำสั่ง
`python sync_locations.py` (ไม่ใส่ `--dry-run`) ตามความถี่ที่ต้องการ (เช่น วันละครั้ง)

---

## 8) การทดสอบ

### Unit test (ไม่ต้องมีเครดิต Earth Engine จริง)

ทดสอบ routing, การตรวจสอบ input (validation), และค่าตั้งค่าพื้นฐาน โดยปลอมการยืนยันตัวตน
(ดู `tests/conftest.py`) จึงรันได้ทุกที่ ไม่ต้องเชื่อมต่ออินเทอร์เน็ต:

```bash
pytest tests/ --ignore=tests/test_integration_live.py -v
```

### Integration test (ต้องมีเครดิต Earth Engine จริง)

เรียก Earth Engine จริงเพื่อยืนยันว่าดึงข้อมูลได้จริง — ข้ามโดยอัตโนมัติถ้าไม่ตั้งค่า
`RUN_GEE_INTEGRATION_TESTS=1` (ป้องกันไม่ให้ CI หรือเครื่องที่ไม่มีเครดิตล้มเหลว):

```bash
RUN_GEE_INTEGRATION_TESTS=1 pytest tests/test_integration_live.py -v
```

### ทดสอบด้วยตนเองผ่าน Swagger UI

รัน `uvicorn api:app --reload` แล้วเปิด http://localhost:8000/docs ทดลองยิง endpoint แต่ละตัว
พร้อมพื้นที่/ช่วงเวลาจริง ตรวจดูว่า `tile_url` เปิดดูภาพได้ และ `/api/v1/landslide/candidates`
คืนค่า GeoJSON ที่มีโครงสร้างถูกต้อง (ตรวจสอบเร็ว ๆ ได้ที่ [geojson.io](http://geojson.io))

---

## 9) การแก้ไขข้อผิดพลาดที่พบบ่อย (Troubleshooting)

| อาการ | สาเหตุที่เป็นไปได้ | วิธีแก้ |
|---|---|---|
| `EEException: Not signed up for use of Earth Engine` | Project ยังไม่ได้ลงทะเบียนกับ Earth Engine | ทำตามขั้นตอนที่ 1 ข้อ 3 (https://code.earthengine.google.com/register) |
| `EEException: ... does not have permission ...` | Service account ไม่มีสิทธิ์ Earth Engine | เพิ่ม role "Earth Engine Resource Viewer/Writer" ให้ service account (ขั้นตอนที่ 1 ข้อ 4) |
| `ValueError: ไม่พบภาพ ... สำหรับพื้นที่นี้` | ไม่มีภาพในช่วงเวลา/พื้นที่ที่ระบุ (เมฆเยอะเกิน, ช่วงเวลาสั้นเกิน) | ขยายช่วงวันที่ หรือเพิ่มค่า `CLOUDY_PIXEL_PERCENTAGE` ใน `sources/sentinel2.py` |
| Export ค้าง/error เรื่องขนาด request | ดาวน์โหลดแบบ local ติดข้อจำกัดขนาด synchronous ของ Earth Engine | ใช้ `--export-target drive` (CLI) หรือ `"target": "drive"` (API) แทนสำหรับพื้นที่ใหญ่ |
| `User memory limit exceeded` / งาน export ช้ามาก | พื้นที่ใหญ่/ความละเอียดสูงเกินไปสำหรับ synchronous export | ลดขนาด AOI (`--buffer-km`) หรือ export ไป Drive แทน |
| ตัวอักษรไทยใน log แสดงเป็นสัญลักษณ์แปลก ๆ บน Windows | Console ใช้ codepage ที่ไม่ใช่ UTF-8 (เช่น cp1252) | แก้ไว้แล้วใน `betong_landslide/logging_utils.py` (บังคับ UTF-8) — ถ้ายังเจอปัญหา ลองรัน `chcp 65001` ก่อน หรือตั้งค่า `set PYTHONUTF8=1` |
| เรียก API จากเว็บฟรอนต์เอนด์แล้วเจอ CORS error | Origin ของฟรอนต์เอนด์ไม่ได้รับอนุญาต | แก้ `allow_origins` ใน `api.py` (ปัจจุบันเปิดกว้างด้วย `"*"` สำหรับการพัฒนา — **ควรระบุโดเมนจริงก่อนขึ้น production**) |
| `ee.Authenticate()` เปิดเบราว์เซอร์ทุกครั้งที่รันบนเซิร์ฟเวอร์ | ไม่ได้ตั้งค่า `EE_SERVICE_ACCOUNT_KEY` บนสภาพแวดล้อม production | ตั้งค่า service account ตามขั้นตอนที่ 1 ข้อ 4 และหัวข้อที่ 4 แบบที่ 2 |
| `Address already in use` ตอนรัน uvicorn | มีโปรเซสอื่นใช้พอร์ต 8000 อยู่ | เปลี่ยนพอร์ต `--port 8001` หรือปิดโปรเซสเดิม |
| `sync_locations.py`: `ValueError: ต้องตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY` | ยังไม่ได้เพิ่มค่าเหล่านี้ใน `.env` | ดูขั้นตอนที่ 7 — คัดลอกค่าจาก Supabase Dashboard > Project Settings > API |
| `sync_locations.py`: HTTP 401/403 จาก Supabase | ใช้ผิดคีย์ (เช่น เผลอใช้ publishable/anon key แทน service role key) หรือคีย์หมดอายุ/ถูกหมุนใหม่ | ตรวจสอบว่าใช้ **service role key** (ไม่ใช่ anon key) และคัดลอกมาใหม่จาก Dashboard |
| `sync_locations.py`: บาง location ไม่ถูกอัปเดต (log ว่า "ข้าม") | จุดนั้นถูกเมฆบัง/อยู่นอกขอบเขตข้อมูลของแหล่งใดแหล่งหนึ่งในรอบนี้ | รันใหม่ภายหลัง หรือขยาย `NDVI_WINDOW_DAYS`/`RAINFALL_WINDOW_DAYS` ใน `sync_locations.py` |

---

## 10) แนวทางต่อยอด (Roadmap)

โปรเจกต์นี้ (`betong-alert-guard`) มีระบบแดชบอร์ด/แจ้งเตือนผ่าน LINE อยู่แล้ว
(`supabase/functions/line-webhook`, `line-broadcast`) และมีตาราง `locations` ที่เก็บค่า
`slope`, `rainfall`, `ndvi`, `ndmi`, `soil_moisture` ต่อจุดตรวจวัด ซึ่งปัจจุบันถูกเติมด้วย
**ข้อมูลจำลอง** จาก `supabase/functions/satellite-sim` (ดู `dataset.ts`) แนวทางต่อยอดที่เป็นไปได้:

- ✅ **แทนที่ข้อมูลจำลองด้วยข้อมูลจริง**: ทำแล้วผ่าน `sync_locations.py` (ดูหัวข้อที่ 7)
  — ยังต้องรันเองหรือ ตั้ง cron ตามหัวข้อถัดไป เพราะยังไม่ได้เชื่อมกับ scheduler อัตโนมัติ
- **ตั้งเวลารันอัตโนมัติ**: ใช้ cron (หรือ Cloud Scheduler) เรียก `sync_locations.py` เป็นรอบ
  (เช่น วันละครั้ง) แล้วส่งผลไปยัง Supabase/LINE broadcast เมื่อพบพื้นที่ต้องสงสัยใหม่ — ต้องรันบน
  เครื่อง/เซิร์ฟเวอร์ที่มี Python และเข้าถึง environment variables ทั้งฝั่ง Earth Engine และ Supabase
- **สอบเทียบ threshold**: ปรับค่าใน `betong_landslide/config.py`
  (`SAR_CHANGE_DB_THRESHOLD`, `NDVI_DROP_THRESHOLD`, `SLOPE_MIN_DEGREES`) โดยเทียบกับ
  ฐานข้อมูลดินถล่มจริงในพื้นที่ก่อนนำไปใช้แจ้งเตือนจริง
- **เพิ่มการยืนยันตัวตนของ API**: ก่อนเปิด `api.py` เป็น public endpoint ควรเพิ่ม API key/OAuth
  และจำกัด `allow_origins` ของ CORS ให้เจาะจงโดเมนจริง
- **ย้าย job store ของงาน export local**: ปัจจุบันสถานะงาน export แบบ local เก็บใน
  หน่วยความจำของโปรเซส (`api.py` ตัวแปร `_LOCAL_JOBS`) เหมาะกับ dev/instance เดียว
  ถ้า deploy แบบหลาย worker/instance ควรย้ายไปเก็บในฐานข้อมูล/คิวจริง (เช่น Redis, Postgres)
