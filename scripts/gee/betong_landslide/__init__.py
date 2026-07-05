"""
betong_landslide — ไลบรารีหลักสำหรับระบบติดตาม/เฝ้าระวังดินถล่ม
อำเภอเบตง จังหวัดยะลา บน Google Earth Engine (GEE)

โครงสร้างแพ็กเกจ:
    config.py        ค่าคงที่ของโครงการ (พื้นที่ศึกษา, สเกล, threshold) และ Settings
    auth.py          การยืนยันตัวตนและ initialize ไคลเอนต์ GEE
    sources/         โมดูลดึงข้อมูลรายชนิด (Sentinel-1, Sentinel-2, CHIRPS, SRTM)
    detection.py     ตรรกะรวมข้อมูล (fusion) เพื่อหาพื้นที่เสี่ยงดินถล่ม
    export.py        ฟังก์ชันส่งออกข้อมูล (GeoTIFF, GeoJSON, Tile Map)
    schemas.py       Pydantic models สำหรับ request/response ของ API

ทุกฟังก์ชันในแพ็กเกจนี้ถูกใช้ร่วมกันทั้งจาก CLI (cli.py) และ REST API (api.py)
เพื่อไม่ให้ตรรกะซ้ำซ้อนกันระหว่างสองทางเข้าใช้งาน
"""

__version__ = "1.0.0"
