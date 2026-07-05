"""
logging_utils.py — ตั้งค่า logging กลางให้ทั้ง CLI (cli.py) และ API (api.py) เรียกใช้ร่วมกัน

ข้อความ log ในโปรเจกต์นี้เป็นภาษาไทยทั้งหมด แต่ console ของ Windows (cmd/PowerShell)
มักใช้ codepage เริ่มต้นเป็น cp1252/cp874 ไม่ใช่ UTF-8 ทำให้ตัวอักษรไทยแสดงผลผิดเพี้ยน
(mojibake) หรือบางกรณีอาจ raise UnicodeEncodeError ฟังก์ชันนี้บังคับให้ stdout/stderr
เขียนด้วย UTF-8 เสมอ โดยไม่ต้องพึ่งให้ผู้ใช้ตั้งค่า `chcp 65001` เอง (แต่ถ้าตั้งค่าไว้ก็
ไม่มีผลกระทบใด ๆ)
"""

from __future__ import annotations

import logging
import sys


def configure_logging(level: int = logging.INFO) -> None:
    # TextIOWrapper.reconfigure ใช้ได้ตั้งแต่ Python 3.7 ขึ้นไป — เปลี่ยน encoding ของ
    # stream ที่เปิดอยู่แล้วโดยไม่ต้องปิด/เปิดใหม่
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)-8s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        force=True,
    )
