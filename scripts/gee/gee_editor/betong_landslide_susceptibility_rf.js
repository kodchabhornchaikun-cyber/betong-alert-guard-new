/**
 * ==========================================================================
 * แผนที่ความเสี่ยงดินถล่ม (Landslide Susceptibility Map) อำเภอเบตง จังหวัดยะลา
 * วิธี: Random Forest classifier บน Google Earth Engine (Code Editor, JavaScript)
 * ==========================================================================
 *
 * วิธีใช้: คัดลอกโค้ดทั้งหมดนี้ไปวางในหน้า Code Editor
 * https://code.earthengine.google.com/ แล้วกด Run
 *
 * ⚠️ ข้อควรระวังสำคัญ: นี่คือ "แผนที่ความเสี่ยงเชิงพื้นที่แบบสถิต" (static
 * susceptibility) ที่บอกว่า "พื้นที่ไหนมีสภาพภูมิประเทศ/สิ่งแวดล้อมคล้ายจุดที่
 * เคยเกิดดินถล่ม" เท่านั้น ไม่ใช่ระบบพยากรณ์/เตือนภัยที่บอกว่า "จะเกิดเมื่อไหร่"
 * ความแม่นยำขึ้นอยู่กับคุณภาพและปริมาณของจุดดินถล่ม (training data) ที่ป้อนเข้าไป
 * โดยตรง — อ่านหัวข้อ "ข้อจำกัดและการตรวจสอบผล" ท้ายไฟล์นี้ก่อนนำผลลัพธ์ไปใช้งานจริง
 */

// ==========================================================================
// ส่วนที่ 0: ค่าตั้งค่าหลักของสคริปต์ (แก้ตรงนี้ที่เดียว ไม่ต้องไล่แก้ทั้งไฟล์)
// ==========================================================================

// --- ข้อมูล training (จุดดินถล่มจริง) ---
// TODO: เปลี่ยนเป็น asset id ของคุณเอง (Table ที่ import จุดพิกัดดินถล่มจริงไว้แล้ว)
// วิธี import: แท็บ Assets (ด้านซ้ายของ Code Editor) > NEW > Table Upload
// (.csv ที่มีคอลัมน์ lon/lat หรือ .shp/.kml/.geojson ก็ได้)
var HAS_LANDSLIDE_INVENTORY = false; // <-- เปลี่ยนเป็น true เมื่อมี asset จริงแล้ว
var LANDSLIDE_ASSET_ID = 'users/your_username/betong_landslide_inventory';

// ถ้ายังไม่มีข้อมูลจริง ("HAS_LANDSLIDE_INVENTORY = false"):
//   แนะนำแหล่งข้อมูลจุดดินถล่มของไทยที่ควรขอ/สืบค้นเพิ่มเติม:
//   - กรมทรัพยากรธรณี (DMR): ฐานข้อมูลพื้นที่เสี่ยงภัยดินถล่ม/ธรณีพิบัติภัย
//     https://www.dmr.go.th (ค้นหา "พื้นที่เสี่ยงภัยดินถล่ม" หรือติดต่อสำนักธรณีวิทยาสิ่งแวดล้อม)
//   - กรมทรัพยากรน้ำ และ ปภ. (กรมป้องกันและบรรเทาสาธารณภัย): ประวัติเหตุการณ์ภัยพิบัติ
//   - NASA Global Landslide Catalog (GLC): https://gpm.nasa.gov/landslides/index.html
//     (ครอบคลุมทั่วโลกแต่ความละเอียด/ครบถ้วนในไทยจำกัด ใช้เป็นข้อมูลเสริมเท่านั้น)
//   สคริปต์นี้จะสร้างจุดตัวอย่างสมมติ (DEMO) ไว้ให้แทน เพื่อให้รันทดสอบทั้ง pipeline ได้
//   ⚠️ จุดสมมตินี้ "กุขึ้นมาเอง" ไม่ใช่ตำแหน่งดินถล่มจริง ห้ามใช้ผลลัพธ์จากจุดเหล่านี้
//   ไปใช้ตัดสินใจใด ๆ ในพื้นที่จริงเด็ดขาด — ใช้เพื่อทดสอบว่าโค้ดรันได้ถูกต้องเท่านั้น

// --- พื้นที่ศึกษา (AOI) ---
var USE_GAUL_BOUNDARY = true;     // true = ใช้ขอบเขตอำเภอจาก FAO GAUL, false = ใช้ AOI สำรอง/ของคุณเอง
var FALLBACK_CENTER_LON = 101.0730; // พิกัดโดยประมาณศูนย์กลางอำเภอเบตง (ใช้เมื่อ GAUL ไม่ตรง)
var FALLBACK_CENTER_LAT = 5.7746;
var FALLBACK_BUFFER_M = 15000;      // รัศมี AOI สำรอง (เมตร)

// --- DEM ---
// ตัวเลือก: 'SRTM' | 'COPERNICUS' | 'ALOS'  (ดูการเปรียบเทียบในส่วนที่ 2)
var DEM_SOURCE = 'COPERNICUS';

// --- ปัจจัยเสริมที่ต้องมี dataset ของคุณเอง (ปิดไว้เป็นค่าเริ่มต้น) ---
// asset ถนน: ใช้ทั้งเป็นตัวแปร "ระยะห่างจากถนน" (predictor, ตัวเลือก) และเป็นฐาน
// สำหรับ "ภาพรวมความเสี่ยงบนถนน" ในส่วนที่ 19 (บังคับต้องมี ถ้าต้องการผลลัพธ์นั้น)
// วิธีได้ asset นี้ง่ายที่สุดในโปรเจกต์นี้: รัน `node scripts/export-roads-geojson.mjs`
// (แปลงโครงข่ายถนนเบตงจริงที่มีอยู่แล้วใน src/lib/betong-roads.ts เป็นไฟล์ .geojson)
// แล้วอัปโหลดไฟล์นั้นเป็น Table asset ผ่านแท็บ Assets > NEW > Shape files
var INCLUDE_ROADS = false; // true เมื่อมี asset ถนน (เช่น export จาก OSM) แล้ว
var ROADS_ASSET_ID = 'users/your_username/betong_roads';

// --- ช่วงเวลาของข้อมูลรายปี (NDVI, ฝนสะสม, ความชื้นในดิน) ---
var YEAR_START = '2024-01-01';
var YEAR_END = '2025-01-01';

// --- ภาพรวมความเสี่ยงบนถนน (ส่วนที่ 19) ---
var ROAD_RISK_BUFFER_M = 100; // รัศมี (เมตร) รอบเส้นถนนที่ใช้สรุปค่าความเสี่ยงเฉลี่ย

// --- เกณฑ์ระดับความเสี่ยง 4 ชั้น + สี — ใช้ค่าเดียวกับหน้าแดชบอร์ดเว็บแอป
// (src/lib/risk-score.ts: RISK_THRESHOLDS และ src/lib/mock-data.ts: riskColor/riskLabel)
// เพื่อให้สีที่เห็นในสคริปต์นี้กับสีที่เห็นในแอปตรงกันทุกจุด
var RISK_THRESHOLD_WATCH_PCT = 35;    // >= นี้ = เฝ้าระวัง (เหลือง)
var RISK_THRESHOLD_WARNING_PCT = 55;  // >= นี้ = เตือนภัย (ส้ม)
var RISK_THRESHOLD_CRITICAL_PCT = 75; // >= นี้ = วิกฤต (แดง)
var RISK_LEVEL_COLORS = ['16a34a', 'eab308', 'f97316', 'dc2626']; // ปลอดภัย, เฝ้าระวัง, เตือนภัย, วิกฤต
var RISK_LEVEL_LABELS_TH = ['ปลอดภัย', 'เฝ้าระวัง', 'เตือนภัย', 'วิกฤต'];
var RISK_LEVEL_LABELS_EN = ['safe', 'watch', 'warning', 'critical'];

// --- Random Forest ---
var RF_NUM_TREES = 300;      // อยู่ในช่วง 100-500 ตามที่แนะนำ
var RF_SEED = 42;            // fix seed เพื่อให้ผลทำซ้ำได้ (reproducible)
var TRAIN_FRACTION = 0.7;    // แบ่ง train/test แบบ 70/30
var SAMPLE_SCALE = 30;       // เมตร — ใช้ตอน sample ค่าปัจจัยที่จุด training และตอน export

// --- เกณฑ์สร้างจุด non-landslide (class = 0) ---
var LOW_SLOPE_THRESHOLD_DEG = 10; // สุ่มจุด non-landslide เฉพาะพื้นที่ชันน้อยกว่านี้
var SAFE_DISTANCE_FROM_LANDSLIDE_M = 500; // และต้องห่างจากจุดดินถล่มจริงอย่างน้อยเท่านี้

print('========== ค่าตั้งค่าที่ใช้ในการรันครั้งนี้ ==========');
print('DEM ที่เลือกใช้:', DEM_SOURCE);
print('มีข้อมูลจุดดินถล่มจริงหรือไม่:', HAS_LANDSLIDE_INVENTORY);

// ==========================================================================
// ส่วนที่ 1: กำหนดพื้นที่ศึกษา (AOI) — อำเภอเบตง จังหวัดยะลา
// ==========================================================================
//
// ใช้ FAO/GAUL/2015/level2 กรองด้วยชื่อจังหวัด/อำเภอเป็นหลัก ถ้าไม่พบ (เช่น ชื่อ
// สะกดไม่ตรงกับฐานข้อมูล หรือ GAUL ไม่มีอำเภอนี้แยกไว้) จะ fallback ไปใช้วงกลม
// รัศมี 15 กม. รอบจุดศูนย์กลางอำเภอเบตงแทนโดยอัตโนมัติ

var gaul2 = ee.FeatureCollection('FAO/GAUL/2015/level2');
var betongGaul = gaul2
  .filter(ee.Filter.eq('ADM0_NAME', 'Thailand'))
  .filter(ee.Filter.eq('ADM1_NAME', 'Yala'))
  .filter(ee.Filter.eq('ADM2_NAME', 'Betong'));

var fallbackAoi = ee.Geometry.Point([FALLBACK_CENTER_LON, FALLBACK_CENTER_LAT])
  .buffer(FALLBACK_BUFFER_M);

var gaulCount = betongGaul.size(); // ee.Number (server-side) ใช้ตัดสินใจว่าพบขอบเขตหรือไม่

var aoi = ee.Geometry(
  ee.Algorithms.If(
    gaulCount.gt(0),
    betongGaul.geometry(),
    fallbackAoi
  )
);

// รายงานให้ทราบว่าใช้ขอบเขตจากแหล่งไหน (เรียก getInfo ครั้งเดียวตอนเริ่มสคริปต์)
gaulCount.evaluate(function (n) {
  if (n > 0) {
    print('พบขอบเขตอำเภอเบตงใน FAO GAUL 2015 (' + n + ' feature) — ใช้ขอบเขตจริงของอำเภอ');
  } else {
    print(
      '⚠️ ไม่พบ ADM2_NAME="Betong" ใน FAO GAUL 2015 (Thailand > Yala) — ' +
      'ใช้ AOI สำรอง (วงกลมรัศมี ' + (FALLBACK_BUFFER_M / 1000) + ' กม. รอบจุดศูนย์กลาง) แทน ' +
      'หากต้องการขอบเขตที่แม่นยำกว่านี้ ให้ import shapefile ของคุณเอง (ดูคำแนะนำด้านล่าง)'
    );
  }
});

// --- ถ้าต้องการใช้ shapefile ของคุณเอง (เช่น ขอบเขตจากกรมการปกครองที่แม่นยำกว่า GAUL) ---
// 1. ไปที่แท็บ "Assets" (ด้านซ้ายของ Code Editor) > กด "NEW" > "Shape files"
//    อัปโหลดไฟล์ .shp + .dbf + .shx + .prj (หรือ .geojson/.kml) ของขอบเขตอำเภอเบตง
// 2. เมื่ออัปโหลดเสร็จจะได้ asset id เช่น 'users/your_username/betong_boundary'
// 3. ตั้ง USE_GAUL_BOUNDARY = false ที่ส่วนที่ 0 แล้วแทนที่บรรทัด `var aoi = ...` ด้านบนด้วย:
//    var aoi = ee.FeatureCollection('users/your_username/betong_boundary').geometry();
if (!USE_GAUL_BOUNDARY) {
  aoi = fallbackAoi; // เปลี่ยนบรรทัดนี้เป็น asset ของคุณเองตามคำแนะนำข้างต้นถ้ามี shapefile แล้ว
}

Map.centerObject(aoi, 11);
Map.addLayer(aoi, { color: 'red' }, 'ขอบเขตพื้นที่ศึกษา (AOI)', true, 0.3);
print('พื้นที่ศึกษา (ตร.กม. โดยประมาณ):', aoi.area(1).divide(1e6));

// ==========================================================================
// ส่วนที่ 2: DEM — เปรียบเทียบ 3 แหล่ง แล้วเลือกใช้ 1 แหล่ง
// ==========================================================================
//
// เปรียบเทียบ:
//   - USGS/SRTMGL1_003 (SRTM 30m): เก็บข้อมูลปี 2000 ด้วยเรดาร์ C-band ครั้งเดียว
//     ข้อจำกัด: ค่าระดับความสูงรวม "ยอดเรือนยอดป่า" ปนอยู่ (ไม่ใช่พื้นดินแท้จริง)
//     และมักมีจุดข้อมูลขาดหาย (void) ในพื้นที่ลาดชันมาก ซึ่งพบได้บ่อยในภูมิประเทศ
//     แบบเบตงที่เป็นเขาสูงชันและป่าทึบ — เป็นข้อมูลที่เก่าที่สุดในสามตัวเลือกนี้
//   - COPERNICUS/DEM/GLO30 (Copernicus GLO-30): มาจากภารกิจ TanDEM-X (~2010-2015)
//     ผ่านการปรับแก้/เติมช่องว่างอย่างเป็นระบบ ถือเป็นหนึ่งใน DEM ความละเอียด 30m
//     แบบเปิดที่มีคุณภาพดีที่สุดในปัจจุบัน และมีแถบ 'HEM' บอกค่าความคลาดเคลื่อนแนวดิ่ง
//     ต่อพิกเซลด้วย (ใช้ประเมินความน่าเชื่อถือเชิงพื้นที่ได้)
//   - JAXA/ALOS/AW3D30/V4_1 (ALOS World 3D): มาจากภาพสเตอริโอทางแสง (optical,
//     ALOS PRISM ปี 2006-2011) ทำงานได้ดีในพื้นที่พืชพรรณหนาแน่นเช่นกัน เป็นอีกหนึ่ง
//     ทางเลือกที่น่าเชื่อถือสำหรับภูมิประเทศป่าเขา
//
// ==> คำแนะนำ: สำหรับพื้นที่ป่าเขาชันอย่างเบตง แนะนำ "COPERNICUS/DEM/GLO30" เป็นค่า
//     เริ่มต้น เพราะทันสมัยกว่า SRTM ผ่านการปรับแก้ช่องว่างอย่างเป็นระบบ และมีข้อมูล
//     ความคลาดเคลื่อนกำกับ — ALOS AW3D30 เป็นทางเลือกสำรองที่ดีรองลงมา ส่วน SRTM
//     ควรใช้เพื่อเปรียบเทียบ/อ้างอิงในงานวิจัยเก่าเท่านั้น

var demSRTM = ee.Image('USGS/SRTMGL1_003').select('elevation').rename('elevation');
var demCopernicus = ee.ImageCollection('COPERNICUS/DEM/GLO30')
  .filterBounds(aoi).select('DEM').mosaic().rename('elevation');
var demALOS = ee.ImageCollection('JAXA/ALOS/AW3D30/V4_1')
  .filterBounds(aoi).select('DSM').mosaic().rename('elevation');

// เปรียบเทียบค่าเฉลี่ย/ส่วนเบี่ยงเบนมาตรฐานของระดับความสูงในพื้นที่ศึกษาแบบคร่าว ๆ
// (ช่วยดูว่าค่าที่ได้จากแต่ละแหล่งต่างกันมากน้อยแค่ไหนก่อนตัดสินใจเลือกใช้)
var demCompareReducer = ee.Reducer.mean().combine({ reducer2: ee.Reducer.stdDev(), sharedInputs: true });
print('เปรียบเทียบ DEM — SRTM (mean, stdDev):',
  demSRTM.reduceRegion({ reducer: demCompareReducer, geometry: aoi, scale: 30, maxPixels: 1e9, bestEffort: true }));
print('เปรียบเทียบ DEM — Copernicus GLO-30 (mean, stdDev):',
  demCopernicus.reduceRegion({ reducer: demCompareReducer, geometry: aoi, scale: 30, maxPixels: 1e9, bestEffort: true }));
print('เปรียบเทียบ DEM — ALOS AW3D30 (mean, stdDev):',
  demALOS.reduceRegion({ reducer: demCompareReducer, geometry: aoi, scale: 30, maxPixels: 1e9, bestEffort: true }));

var demSourceMap = { SRTM: demSRTM, COPERNICUS: demCopernicus, ALOS: demALOS };
var dem = demSourceMap[DEM_SOURCE].clip(aoi);

// --- ความชัน (slope) และทิศทางลาดชัน (aspect) — หน่วยองศา ---
var slope = ee.Terrain.slope(dem).rename('slope');
var aspect = ee.Terrain.aspect(dem).rename('aspect');
var elevation = dem.rename('elevation');

// --- ความโค้งของพื้นผิว (curvature) ---
// ใช้ Laplacian kernel เป็นตัวประมาณค่าความโค้งทั่วไป (general curvature) อย่างง่าย:
// ค่าบวกมาก = พื้นผิวโค้งเว้า/มีแนวโน้มกักเก็บน้ำ (concave, เช่น ร่องเขา),
// ค่าลบมาก = พื้นผิวโค้งนูน/มีแนวโน้มระบายน้ำเร็ว (convex, เช่น สันเขา)
// ⚠️ นี่เป็นค่าประมาณอย่างง่าย ไม่ใช่การแยก profile/plan curvature แบบเต็มรูปแบบ
// (ซึ่งต้องคำนวณอนุพันธ์อันดับสองแยกตามแนวความชันและแนวตั้งฉาก) — เพียงพอสำหรับใช้
// เป็นตัวแปรร่วมใน Random Forest แต่ไม่ควรตีความค่าตัวเลขนี้เชิงฟิสิกส์โดยตรง
var laplacianKernel = ee.Kernel.laplacian8(1, false);
var curvature = dem.convolve(laplacianKernel).rename('curvature');

// --- TWI (Topographic Wetness Index) ---
// สูตรมาตรฐาน: TWI = ln( พื้นที่รับน้ำสะสม / tan(ความชัน) )
// ใช้ค่าพื้นที่รับน้ำสะสม (upstream drainage area, หน่วย ตร.กม.) จาก MERIT Hydro
// (ความละเอียด ~90 ม.) แล้วแปลงเป็น ตร.ม. ก่อนคำนวณ
// ⚠️ ข้อจำกัด: MERIT Hydro (~90ม.) กับ DEM ที่เลือก (~30ม.) มีความละเอียดไม่เท่ากัน
// เมื่อนำมารวมกัน Earth Engine จะ resample แบบ nearest-neighbor โดยปริยายตอนที่มีการ
// sample/export จริง ค่า TWI ที่ได้จึงเป็นค่าประมาณ ไม่ใช่ค่าที่คำนวณจาก DEM ความ
// ละเอียดเดียวกันทั้งหมด (การคำนวณ flow accumulation ที่ 30ม. ต้องใช้เครื่องมือ
// ภายนอก เช่น SAGA GIS/WhiteboxTools ซึ่งอยู่นอกขอบเขตของ Earth Engine ล้วน ๆ)
var merit = ee.Image('MERIT/Hydro/v1_0_1').clip(aoi);
var flowAccumKm2 = merit.select('upa'); // หน่วย ตร.กม.
var flowAccumM2 = flowAccumKm2.multiply(1e6); // แปลงเป็น ตร.ม.
var slopeRad = slope.multiply(Math.PI / 180);
var twi = flowAccumM2.divide(slopeRad.tan().max(0.001)).log().rename('twi');

// ==========================================================================
// ส่วนที่ 3: NDVI จาก Sentinel-2 — ค่าเฉลี่ยรายปี (ปกคลุมพืชพรรณ)
// ==========================================================================
//
// NDVI ต่ำในพื้นที่ลาดชันบ่งชี้พืชปกคลุมน้อย/ดินโล่งเปลือย ซึ่งสัมพันธ์กับความเสี่ยง
// ดินถล่มที่สูงขึ้น (รากพืชช่วยยึดเกาะดิน) ใช้ค่าเฉลี่ยตลอดปีแทนภาพเดี่ยว เพื่อลด
// ผลกระทบจากเมฆ/ฤดูกาลที่พบบ่อยในพื้นที่ฝนตกชุกอย่างเบตง

function maskS2Clouds(image) {
  var qa = image.select('QA60');
  var cloudBit = 1 << 10;
  var cirrusBit = 1 << 11;
  var mask = qa.bitwiseAnd(cloudBit).eq(0).and(qa.bitwiseAnd(cirrusBit).eq(0));
  return image.updateMask(mask).divide(10000).copyProperties(image, ['system:time_start']);
}

var s2Collection = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi)
  .filterDate(YEAR_START, YEAR_END)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 40))
  .map(maskS2Clouds);

print('Sentinel-2: จำนวนฉากที่ใช้คำนวณ NDVI รายปี:', s2Collection.size());

var ndvi = s2Collection
  .map(function (image) { return image.normalizedDifference(['B8', 'B4']).rename('ndvi'); })
  .mean()
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 4: ระยะห่างจากลำน้ำ (distance to rivers)
// ==========================================================================
//
// ใช้ MERIT Hydro (ความละเอียด ~90 ม.) สร้างโครงข่ายลำน้ำโดยกำหนดพื้นที่รับน้ำสะสม
// (upstream drainage area) ขั้นต่ำที่ถือว่าเป็น "ลำน้ำ" แล้วคำนวณระยะห่างแบบ
// Euclidean ด้วย fastDistanceTransform (แปลงจากหน่วยพิกเซลเป็นเมตรด้วย pixelArea)
//
// หมายเหตุ: ถ้าคุณมีข้อมูลโครงข่ายแม่น้ำเชิงเส้น (เช่น HydroRIVERS ที่ upload เป็น
// asset เอง) จะแม่นยำกว่านี้ — แค่แทนที่ตัวแปร streamMask ด้วย mask ที่ได้จากการ
// paint เส้นแม่น้ำนั้นแทน เช่น:
//   var riverLines = ee.FeatureCollection('users/your_username/hydrorivers_betong');
//   var streamMask = ee.Image().byte().paint(riverLines, 1).unmask(0);
var STREAM_THRESHOLD_KM2 = 1; // พื้นที่รับน้ำขั้นต่ำ (ตร.กม.) ที่นับว่าเป็นลำน้ำ
var streamMask = merit.select('upa').gte(STREAM_THRESHOLD_KM2);

var distanceToRiver = streamMask
  .fastDistanceTransform(256)
  .sqrt()
  .multiply(ee.Image.pixelArea().sqrt())
  .rename('dist_to_river')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 5: ระยะห่างจากถนน (distance to roads) — ปัจจัยเสริม (ถ้ามี dataset)
// ==========================================================================
//
// Earth Engine Data Catalog ไม่มีชุดข้อมูลถนนทั่วโลกที่ครอบคลุมประเทศไทยแบบสำเร็จรูป
// วิธีที่แนะนำ: ดาวน์โหลดโครงข่ายถนนจาก OpenStreetMap (เช่นผ่าน https://export.hotosm.org
// หรือ Overpass API) เฉพาะพื้นที่เบตง แล้ว upload เป็น asset (Table) เข้า Earth Engine
// จากนั้นตั้ง INCLUDE_ROADS = true และ ROADS_ASSET_ID ในส่วนที่ 0
var distanceToRoad;
if (INCLUDE_ROADS) {
  var roads = ee.FeatureCollection(ROADS_ASSET_ID);
  var roadMask = ee.Image().byte().paint(roads, 1).unmask(0);
  distanceToRoad = roadMask
    .fastDistanceTransform(256)
    .sqrt()
    .multiply(ee.Image.pixelArea().sqrt())
    .rename('dist_to_road')
    .clip(aoi);
} else {
  print('INCLUDE_ROADS = false — ข้ามปัจจัยระยะห่างจากถนน (ดูคำแนะนำเพิ่มข้อมูลในคอมเมนต์ส่วนที่ 5)');
}

// ==========================================================================
// ส่วนที่ 6: ปริมาณน้ำฝนสะสมรายปี จาก CHIRPS
// ==========================================================================
//
// ใช้ปริมาณฝนสะสมเฉลี่ยรายปี (ผลรวมฝนรายวันตลอด 1 ปี) เป็นตัวแทนภูมิอากาศระยะยาว
// ของพื้นที่ (static covariate สำหรับแผนที่ความเสี่ยงเชิงพื้นที่)
// ⚠️ นี่คนละแนวคิดกับ "ฝนสะสมช่วงสั้นก่อนเกิดเหตุ" (antecedent rainfall) ที่ใช้ในระบบ
// เตือนภัย/ตรวจจับเหตุการณ์แบบ real-time — ถ้าต้องการระบบเตือนภัยแบบ dynamic ควรใช้
// ฝนสะสม 15-30 วันล่าสุดแทน (ดูตัวอย่างได้ใน scripts/gee/betong_landslide/sources/chirps.py
// ของโปรเจกต์นี้ ซึ่งเป็นสคริปต์ Python สำหรับงานเฝ้าระวังแบบ near real-time)
var rainfall = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY')
  .filterBounds(aoi)
  .filterDate(YEAR_START, YEAR_END)
  .sum()
  .rename('rainfall')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 7: ชนิดดิน (soil texture) — ใช้แทนข้อมูลธรณีวิทยา
// ==========================================================================
//
// Earth Engine Data Catalog ไม่มีแผนที่ธรณีวิทยา/ชั้นหินทั่วโลกที่เปิดให้ใช้ฟรีโดยตรง
// จึงใช้ "ชนิดเนื้อดิน" (soil texture class, USDA system) จาก OpenLandMap แทนเป็น
// ตัวแปรใกล้เคียงที่สุดที่เข้าถึงได้ (ความละเอียด 250 ม. ที่ผิวดิน 0 ซม.)
// ถ้าต้องการความแม่นยำด้านธรณีวิทยาจริง แนะนำขอแผนที่ธรณีวิทยาจากกรมทรัพยากรธรณี
// (DMR) มาทำเป็น asset ของคุณเอง (แทนที่ตัวแปร soilTexture ด้านล่างได้เลย)
var soilTexture = ee.Image('OpenLandMap/SOL/SOL_TEXTURE-CLASS_USDA-TT_M/v02')
  .select('b0') // ชั้นดินที่ผิว (0 ซม.)
  .rename('soil_texture')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 7.5: ความชื้นในดิน (soil moisture) จาก NASA-USDA Enhanced SMAP
// ==========================================================================
//
// ใช้ค่าเฉลี่ยรายปีเป็น static covariate เดียวกับแนวคิดที่ใช้กับ NDVI/ฝนสะสมข้างต้น
// (สอดคล้องกับ scripts/gee/betong_landslide/sources/smap.py ที่ใช้ dataset เดียวกัน
// สำหรับงานเฝ้าระวังแบบ near real-time ของโปรเจกต์นี้ ต่างกันแค่ช่วงเวลาเฉลี่ย)
// ⚠️ ข้อจำกัด: ความละเอียดหยาบมาก (~10 กม./พิกเซล) หยาบกว่า CHIRPS (~5.5 กม.) อีก
// การรวมกับปัจจัยอื่นที่ scale 30ม. ทำให้พื้นที่กว้างมากได้ค่าความชื้นดินซ้ำกันเป็นบล็อก
// ใหญ่เช่นเดียวกับข้อจำกัดของฝนสะสม/TWI/ระยะห่างจากแม่น้ำที่อธิบายไว้ด้านบน
var smapCollection = ee.ImageCollection('NASA_USDA/HSL/SMAP10KM_soil_moisture')
  .filterBounds(aoi)
  .filterDate(YEAR_START, YEAR_END);

print('SMAP: จำนวนภาพที่ใช้คำนวณความชื้นในดินเฉลี่ยรายปี:', smapCollection.size());

var soilMoisture = smapCollection
  .select('ssm')
  .mean()
  .rename('soil_moisture')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 8: รวมทุกปัจจัย (predictors) เป็นภาพเดียวแบบหลายแถบ (multi-band image)
// ==========================================================================
//
// ⚠️ ข้อจำกัดเรื่องความละเอียด: แต่ละปัจจัยมาจากแหล่งข้อมูลที่ความละเอียดต่างกันมาก
// (Sentinel-2/DEM ~10-30ม., MERIT Hydro ~90ม., CHIRPS ~5,500ม., OpenLandMap ~250ม.,
// SMAP ~10,000ม.)
// เมื่อ .addBands() รวมกันแล้วไปเรียกใช้ที่ scale เดียว (30ม.) Earth Engine จะ
// resample ปัจจัยที่หยาบกว่าด้วย nearest-neighbor โดยปริยาย ทำให้ค่าฝน/ดิน/TWI
// ในแต่ละพิกเซล 30ม. ที่อยู่ใกล้กันอาจซ้ำกันเป็นบล็อกใหญ่ — ไม่ใช่ข้อผิดพลาดของโค้ด
// แต่เป็นข้อจำกัดโดยธรรมชาติของข้อมูลต้นทาง ควรระบุไว้เมื่อรายงานผล
var predictorStack = elevation
  .addBands(slope)
  .addBands(aspect)
  .addBands(curvature)
  .addBands(ndvi)
  .addBands(twi)
  .addBands(distanceToRiver)
  .addBands(rainfall)
  .addBands(soilTexture)
  .addBands(soilMoisture);

if (INCLUDE_ROADS) {
  predictorStack = predictorStack.addBands(distanceToRoad);
}

predictorStack = predictorStack.toFloat().clip(aoi);
print('รายชื่อ band ของ predictor stack:', predictorStack.bandNames());

var predictorNames = predictorStack.bandNames();

// ==========================================================================
// ส่วนที่ 9: เตรียมข้อมูล training — จุดดินถล่ม (class=1) และจุดไม่ดินถล่ม (class=0)
// ==========================================================================

var landslidePoints; // ee.FeatureCollection ของจุด geometry ล้วน (ยังไม่มีค่าปัจจัย)

if (HAS_LANDSLIDE_INVENTORY) {
  // ใช้ inventory จริงที่ import ไว้แล้ว — รองรับทั้งกรณีที่ asset เป็น Point
  // FeatureCollection อยู่แล้ว หรือมี geometry ชนิดอื่นที่ .centroid() ได้
  landslidePoints = ee.FeatureCollection(LANDSLIDE_ASSET_ID)
    .map(function (f) { return ee.Feature(f.geometry().centroid(1)).set('class', 1); });
} else {
  // ⚠️ จุดตัวอย่าง (DEMO) ด้านล่างนี้ "กุขึ้นมาเอง" เพื่อให้ pipeline รันได้ครบทุกขั้นตอน
  // เท่านั้น ไม่ใช่ตำแหน่งดินถล่มจริงในอำเภอเบตง — ห้ามนำผลลัพธ์จากข้อมูลชุดนี้ไปใช้
  // ตัดสินใจใด ๆ ในสถานการณ์จริง เมื่อมี inventory จริงแล้วให้ตั้ง
  // HAS_LANDSLIDE_INVENTORY = true ที่ส่วนที่ 0 ทันที
  var demoCoords = [
    [101.050, 5.800], [101.100, 5.750], [101.020, 5.720], [101.120, 5.820],
    [101.080, 5.680], [101.040, 5.850], [101.140, 5.700], [100.980, 5.780],
    [101.060, 5.730], [101.110, 5.780]
  ];
  landslidePoints = ee.FeatureCollection(
    demoCoords.map(function (c) { return ee.Feature(ee.Geometry.Point(c), { class: 1 }); })
  );
  print('⚠️ กำลังใช้จุดดินถล่มตัวอย่าง (DEMO/สมมติ) — ดูคำเตือนในคอมเมนต์ส่วนที่ 9');
}

var numLandslidePoints = landslidePoints.size().getInfo();
print('จำนวนจุดดินถล่ม (class=1) ที่ใช้เทรน:', numLandslidePoints);

// --- สร้างจุด non-landslide (class=0): สุ่มในพื้นที่ชันน้อย + ห่างจากจุดดินถล่มจริง ---
var lowSlopeMask = slope.lt(LOW_SLOPE_THRESHOLD_DEG);

// พื้นที่ต้องห่างจากจุดดินถล่มอย่างน้อย SAFE_DISTANCE_FROM_LANDSLIDE_M เมตร:
// สร้าง mask จาก buffer รอบจุดดินถล่ม แล้วกลับด้าน (พื้นที่นอก buffer = ปลอดภัย)
var landslideBuffers = landslidePoints.map(function (f) {
  return f.buffer(SAFE_DISTANCE_FROM_LANDSLIDE_M);
});
var nearLandslideMask = ee.Image().byte().paint(landslideBuffers, 1).unmask(0);
var safeZoneMask = lowSlopeMask.and(nearLandslideMask.not()).rename('safe_zone').selfMask();

var nonLandslideRaw = safeZoneMask.stratifiedSample({
  numPoints: numLandslidePoints,
  classBand: 'safe_zone', // ระบุชื่อ band ตรง ๆ (ตั้งไว้ด้านบนด้วย .rename('safe_zone'))
  region: aoi,
  scale: SAMPLE_SCALE,
  geometries: true,
  seed: RF_SEED
});
var nonLandslidePoints = nonLandslideRaw.map(function (f) {
  return ee.Feature(f.geometry()).set('class', 0);
});
print('จำนวนจุด non-landslide (class=0) ที่สุ่มได้:', nonLandslidePoints.size());

// รวมจุดทั้งสองกลุ่มเป็นชุดเดียว (เฉพาะ geometry + class เท่านั้น ยังไม่มีค่าปัจจัย)
var trainingPoints = landslidePoints
  .map(function (f) { return ee.Feature(f.geometry(), { class: f.get('class') }); })
  .merge(nonLandslidePoints);

Map.addLayer(landslidePoints, { color: 'FF0000' }, 'จุดดินถล่ม (class=1)');
Map.addLayer(nonLandslidePoints, { color: '00FF00' }, 'จุด non-landslide (class=0)');

// ==========================================================================
// ส่วนที่ 10: sample ค่าปัจจัยที่ตำแหน่งจุด training ด้วย sampleRegions
// ==========================================================================
var trainingData = predictorStack.sampleRegions({
  collection: trainingPoints,
  properties: ['class'],
  scale: SAMPLE_SCALE,
  geometries: true
});
print('ตัวอย่างข้อมูล training หลัง sampleRegions (แถวแรก):', trainingData.first());

// ==========================================================================
// ส่วนที่ 11: แบ่งข้อมูลเป็น train/test (70/30) ด้วย randomColumn
// ==========================================================================
var trainingDataWithRandom = trainingData.randomColumn('random', RF_SEED);
var trainSet = trainingDataWithRandom.filter(ee.Filter.lt('random', TRAIN_FRACTION));
var testSet = trainingDataWithRandom.filter(ee.Filter.gte('random', TRAIN_FRACTION));
print('จำนวนจุด train:', trainSet.size(), '| จำนวนจุด test:', testSet.size());

// ==========================================================================
// ส่วนที่ 12: เทรน Random Forest — โหมด PROBABILITY (ได้ค่าความน่าจะเป็น 0-1)
// ==========================================================================
var rfClassifierProbability = ee.Classifier.smileRandomForest({
  numberOfTrees: RF_NUM_TREES,
  bagFraction: 0.5,
  seed: RF_SEED
})
  .setOutputMode('PROBABILITY')
  .train({
    features: trainSet,
    classProperty: 'class',
    inputProperties: predictorNames
  });

// เทรนอีกชุดด้วยโหมด CLASSIFICATION (คลาส 0/1 แบบ discrete) ไว้ใช้ทำ confusion matrix
// โดยเฉพาะ — ใช้ training data/พารามิเตอร์ชุดเดียวกันทุกอย่าง ต่างกันแค่ output mode
var rfClassifierDiscrete = ee.Classifier.smileRandomForest({
  numberOfTrees: RF_NUM_TREES,
  bagFraction: 0.5,
  seed: RF_SEED
})
  .setOutputMode('CLASSIFICATION')
  .train({
    features: trainSet,
    classProperty: 'class',
    inputProperties: predictorNames
  });

// ==========================================================================
// ส่วนที่ 13: classify ทั้งพื้นที่ศึกษา → แผนที่ความเสี่ยงแบบต่อเนื่อง (0-1)
// ==========================================================================
var riskProbability = predictorStack
  .select(predictorNames)
  .classify(rfClassifierProbability)
  .rename('risk_probability')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 14: แปลงเป็นเปอร์เซ็นต์ + แบ่งระดับความเสี่ยงเป็น 4 ชั้นแบบเดียวกับแดชบอร์ดเว็บแอป
// ==========================================================================
// ใช้เกณฑ์/สีเดียวกับ src/lib/risk-score.ts (RISK_THRESHOLDS) และ
// src/lib/mock-data.ts (riskColor/riskLabel) ของเว็บแอปนี้ทุกประการ เพื่อให้ผลลัพธ์
// จากโมเดล RF นี้แสดงผลสอดคล้องกับสีที่ผู้ใช้เห็นในแดชบอร์ดจริง:
//   0 = ปลอดภัย (safe, เขียว)      : < 35%
//   1 = เฝ้าระวัง (watch, เหลือง)  : 35% - <55%
//   2 = เตือนภัย (warning, ส้ม)    : 55% - <75%
//   3 = วิกฤต (critical, แดง)      : >= 75%
var riskPercent = riskProbability.multiply(100).rename('risk_percent');

var riskClasses = ee.Image(0)
  .where(riskPercent.gte(RISK_THRESHOLD_WATCH_PCT).and(riskPercent.lt(RISK_THRESHOLD_WARNING_PCT)), 1)
  .where(riskPercent.gte(RISK_THRESHOLD_WARNING_PCT).and(riskPercent.lt(RISK_THRESHOLD_CRITICAL_PCT)), 2)
  .where(riskPercent.gte(RISK_THRESHOLD_CRITICAL_PCT), 3)
  .rename('risk_class')
  .clip(aoi);

// ==========================================================================
// ส่วนที่ 15: ประเมินความแม่นยำ — confusion matrix, overall accuracy, kappa, AUC-ROC
// ==========================================================================
//
// ⚠️ ทั้งหมดนี้ประเมินจาก "ชุดข้อมูลทดสอบ (test set)" ที่แบ่งไว้ในส่วนที่ 11 เท่านั้น
// ถ้าจุดดินถล่ม/non-landslide ที่ใช้มีจำนวนน้อยหรือกระจุกตัวอยู่ในบริเวณเดียว
// (เช่น จุด DEMO ในสคริปต์นี้) ค่าที่ได้จะไม่สะท้อนความแม่นยำจริงของแบบจำลอง —
// ตัวเลขจากส่วนนี้มีความหมายก็ต่อเมื่อใช้ inventory ดินถล่มจริงที่มีจำนวนเพียงพอ (สอบ
// ถามผู้เชี่ยวชาญด้านสถิติ/ธรณีวิทยา แต่โดยทั่วไปมักแนะนำอย่างน้อยหลักสิบถึงหลักร้อยจุด)

// --- Confusion matrix / overall accuracy / kappa (ใช้ classifier แบบ discrete) ---
var testClassified = testSet.classify(rfClassifierDiscrete);
var confusionMatrix = testClassified.errorMatrix('class', 'classification');
print('Confusion Matrix (แถว=จริง, คอลัมน์=ทำนาย):', confusionMatrix);
print('Overall Accuracy:', confusionMatrix.accuracy());
print('Kappa Coefficient:', confusionMatrix.kappa());

// เผื่อไว้ดู accuracy ฝั่ง training set ด้วย (ควรสูงกว่า test เสมอ — ถ้าสูงกว่ามาก
// แปลว่าโมเดล overfit กับข้อมูล training)
var trainAccuracy = trainSet.classify(rfClassifierDiscrete).errorMatrix('class', 'classification').accuracy();
print('Overall Accuracy (train set, เทียบดู overfitting):', trainAccuracy);

// --- AUC-ROC โดยประมาณ (ใช้ค่าความน่าจะเป็นจาก classifier PROBABILITY บน test set) ---
var testWithProbability = testSet.classify(rfClassifierProbability, 'probability');

var rocThresholds = ee.List.sequence(0, 1, 0.05);
var rocPoints = ee.FeatureCollection(rocThresholds.map(function (t) {
  t = ee.Number(t);
  var predictedPositive = testWithProbability.filter(ee.Filter.gte('probability', t));
  var predictedNegative = testWithProbability.filter(ee.Filter.lt('probability', t));
  var tp = predictedPositive.filter(ee.Filter.eq('class', 1)).size();
  var fp = predictedPositive.filter(ee.Filter.eq('class', 0)).size();
  var fn = predictedNegative.filter(ee.Filter.eq('class', 1)).size();
  var tn = predictedNegative.filter(ee.Filter.eq('class', 0)).size();
  var tpr = ee.Number(tp).divide(ee.Number(tp).add(fn).max(1));
  var fpr = ee.Number(fp).divide(ee.Number(fp).add(tn).max(1));
  return ee.Feature(null, { threshold: t, tpr: tpr, fpr: fpr });
}));

print(ui.Chart.feature.byFeature(rocPoints, 'fpr', ['tpr'])
  .setChartType('ScatterChart')
  .setOptions({
    title: 'ROC Curve โดยประมาณ (จากชุดข้อมูลทดสอบ)',
    hAxis: { title: 'False Positive Rate' },
    vAxis: { title: 'True Positive Rate' },
    pointSize: 4
  }));

// คำนวณพื้นที่ใต้กราฟ (AUC) แบบ trapezoidal rule — ดึงค่ามาคำนวณฝั่ง client ครั้งเดียว
ee.Dictionary({
  fpr: rocPoints.aggregate_array('fpr'),
  tpr: rocPoints.aggregate_array('tpr')
}).evaluate(function (result) {
  var pairs = result.fpr.map(function (f, i) { return [f, result.tpr[i]]; });
  pairs.sort(function (a, b) { return a[0] - b[0]; });
  var auc = 0;
  for (var i = 1; i < pairs.length; i++) {
    var dx = pairs[i][0] - pairs[i - 1][0];
    var avgY = (pairs[i][1] + pairs[i - 1][1]) / 2;
    auc += dx * avgY;
  }
  print('ค่า AUC-ROC โดยประมาณ (คำนวณจาก test set ด้วยกฎสี่เหลี่ยมคางหมู):', auc);
});

// ==========================================================================
// ส่วนที่ 16: Variable Importance ของ Random Forest
// ==========================================================================
var explainDict = rfClassifierProbability.explain();
var importanceDict = ee.Dictionary(explainDict.get('importance'));
print('ความสำคัญของแต่ละปัจจัย (raw dictionary):', importanceDict);

var importanceFc = ee.FeatureCollection(
  importanceDict.keys().map(function (key) {
    return ee.Feature(null, { factor: key, importance: importanceDict.get(key) });
  })
);
print(ui.Chart.feature.byFeature(importanceFc, 'factor', ['importance'])
  .setChartType('ColumnChart')
  .setOptions({
    title: 'ความสำคัญของปัจจัยกระตุ้นดินถล่ม (Random Forest Variable Importance)',
    hAxis: { title: 'ปัจจัย' },
    vAxis: { title: 'ความสำคัญ (Gini importance)' },
    legend: { position: 'none' }
  }));

// ==========================================================================
// ส่วนที่ 17: แสดงผลบนแผนที่ + Legend (4 ระดับ สีเดียวกับแดชบอร์ดเว็บแอป)
// ==========================================================================
var riskPalette = RISK_LEVEL_COLORS; // ['16a34a','eab308','f97316','dc2626'] เขียว/เหลือง/ส้ม/แดง

Map.addLayer(elevation, { min: 0, max: 2000, palette: ['006633', 'E5FFCC', '662A00', 'D8D8D8', 'F5F5F5'] }, 'ระดับความสูง (Elevation)', false);
Map.addLayer(slope, { min: 0, max: 60, palette: ['FFFFFF', 'FFFF00', 'FF8000', 'FF0000'] }, 'ความชัน (Slope)', false);
Map.addLayer(ndvi, { min: -0.2, max: 0.9, palette: ['8B4513', 'FFFF00', '008000'] }, 'NDVI เฉลี่ยรายปี', false);
Map.addLayer(rainfall, { min: 0, max: 4000, palette: ['FFFFFF', '00BFFF', '0000FF', '800080'] }, 'ฝนสะสมรายปี (CHIRPS)', false);
Map.addLayer(soilMoisture, { min: 0, max: 50, palette: ['FFFFFF', 'A9D0F5', '0000FF'] }, 'ความชื้นในดิน (SMAP เฉลี่ยรายปี)', false);
Map.addLayer(riskPercent, { min: 0, max: 100, palette: riskPalette }, 'ความเสี่ยงดินถล่ม (%)', true);
Map.addLayer(riskClasses, { min: 0, max: 3, palette: riskPalette }, 'ระดับความเสี่ยงดินถล่ม (4 ชั้น)', true);

// Legend แบบ panel เล็ก ๆ มุมขวาล่างของแผนที่ — ข้อความ/สีตรงกับ src/lib/mock-data.ts ทุกจุด
var legend = ui.Panel({ style: { position: 'bottom-right', padding: '8px 15px' } });
legend.add(ui.Label('ระดับความเสี่ยงดินถล่ม', { fontWeight: 'bold', fontSize: '13px', margin: '0 0 6px 0' }));
RISK_LEVEL_LABELS_TH.forEach(function (label, i) {
  var colorBox = ui.Label('', {
    backgroundColor: '#' + riskPalette[i],
    padding: '8px', margin: '2px 6px 2px 0'
  });
  var row = ui.Panel([colorBox, ui.Label(label, { margin: '2px 0' })], ui.Panel.Layout.Flow('horizontal'));
  legend.add(row);
});
Map.add(legend);

// ==========================================================================
// ส่วนที่ 19: ภาพรวมความเสี่ยงบนถนน — บัฟเฟอร์รัศมี 100 ม. รอบเส้นถนน
// ==========================================================================
//
// ตอบโจทย์ข้อสุดท้าย: "เอาสีที่ได้ไปแสดงผลบนเส้นทางถนน โดยแสดงผลในรอบรัศมี 100 เมตร
// ของบริเวณนั้น" — ต้องมี asset ถนนจริงก่อน (ตั้ง INCLUDE_ROADS = true ในส่วนที่ 0)
// วิธีเร็วที่สุดในโปรเจกต์นี้: รัน `node scripts/export-roads-geojson.mjs` เพื่อแปลง
// โครงข่ายถนนเบตงจริงที่มีอยู่แล้วใน src/lib/betong-roads.ts เป็นไฟล์ .geojson แล้ว
// อัปโหลดเป็น Table asset (แท็บ Assets > NEW > Shape files) ตั้งชื่อ asset ตาม
// ROADS_ASSET_ID ด้านบน
//
// ขั้นตอน: บัฟเฟอร์แต่ละเส้นถนน ROAD_RISK_BUFFER_M เมตร → หาค่าเฉลี่ย risk_percent
// ในบัฟเฟอร์นั้นด้วย reduceRegion → จัดระดับ/สี 4 ชั้นเดียวกับส่วนที่ 14 → export
// เป็น GeoJSON ที่มี property risk_percent/risk_level/color ต่อเส้นถนน พร้อมนำไปแทนที่
// riskRoadSegments ใน src/lib/betong-roads.ts ของเว็บแอปได้โดยตรง
if (INCLUDE_ROADS) {
  var roadsForRiskOverlay = ee.FeatureCollection(ROADS_ASSET_ID);

  var roadRiskFeatures = roadsForRiskOverlay.map(function (road) {
    var buffered = road.buffer(ROAD_RISK_BUFFER_M);
    var stats = riskPercent.reduceRegion({
      reducer: ee.Reducer.mean(),
      geometry: buffered,
      scale: SAMPLE_SCALE,
      maxPixels: 1e9,
      bestEffort: true
    });
    var meanRiskPercent = ee.Number(stats.get('risk_percent'));

    var levelIndex = ee.Algorithms.If(
      meanRiskPercent.gte(RISK_THRESHOLD_CRITICAL_PCT), 3,
      ee.Algorithms.If(
        meanRiskPercent.gte(RISK_THRESHOLD_WARNING_PCT), 2,
        ee.Algorithms.If(meanRiskPercent.gte(RISK_THRESHOLD_WATCH_PCT), 1, 0)
      )
    );
    levelIndex = ee.Number(levelIndex);

    var labelsTh = ee.List(RISK_LEVEL_LABELS_TH);
    var labelsEn = ee.List(RISK_LEVEL_LABELS_EN);
    var colors = ee.List(RISK_LEVEL_COLORS);

    return road
      .buffer(ROAD_RISK_BUFFER_M) // เก็บ geometry เป็นบัฟเฟอร์ 100 ม. ไว้แสดงผลตรง ๆ บนแผนที่
      .set({
        risk_percent: meanRiskPercent,
        risk_level: labelsEn.get(levelIndex),
        risk_level_th: labelsTh.get(levelIndex),
        color: colors.get(levelIndex)
      });
  });

  print('ตัวอย่างผลลัพธ์ความเสี่ยงบนถนน (แถวแรก):', roadRiskFeatures.first());

  // แสดงผลบนแผนที่ทันที (สีตามระดับความเสี่ยงของแต่ละเส้นถนน) เพื่อตรวจสอบก่อน export
  var roadRiskStyled = roadRiskFeatures.map(function (f) {
    return f.set('style', { color: f.get('color'), fillColor: f.get('color'), width: 0, fillOpacity: 0.55 });
  });
  Map.addLayer(roadRiskStyled.style({ styleProperty: 'style' }), {}, 'ความเสี่ยงบนถนน (บัฟเฟอร์ 100 ม.)', true);

  Export.table.toDrive({
    collection: roadRiskFeatures,
    description: 'betong_road_risk_100m_buffer',
    folder: 'betong_landslide_susceptibility',
    fileNamePrefix: 'betong_road_risk_100m_buffer',
    fileFormat: 'GeoJSON'
  });
} else {
  print(
    '⚠️ INCLUDE_ROADS = false — ข้ามส่วนที่ 19 (ภาพรวมความเสี่ยงบนถนน) ' +
    'ตั้ง INCLUDE_ROADS = true และ ROADS_ASSET_ID ในส่วนที่ 0 หลังอัปโหลด asset ถนนแล้ว ' +
    '(ดูวิธีสร้าง asset ด้วย scripts/export-roads-geojson.mjs ในคอมเมนต์ส่วนที่ 19)'
  );
}

// ==========================================================================
// ส่วนที่ 18: Export ผลลัพธ์เป็น GeoTIFF ไป Google Drive
// ==========================================================================
Export.image.toDrive({
  image: riskProbability.addBands(riskPercent),
  description: 'betong_landslide_susceptibility_probability',
  folder: 'betong_landslide_susceptibility',
  fileNamePrefix: 'betong_landslide_susceptibility_probability',
  region: aoi,
  scale: SAMPLE_SCALE,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});

Export.image.toDrive({
  image: riskClasses,
  description: 'betong_landslide_susceptibility_classes',
  folder: 'betong_landslide_susceptibility',
  fileNamePrefix: 'betong_landslide_susceptibility_classes',
  region: aoi,
  scale: SAMPLE_SCALE,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});

// เผื่ออยากได้ predictor stack ทั้งหมดไว้ตรวจสอบ/ใช้งานต่อใน GIS อื่น ๆ ด้วย
Export.image.toDrive({
  image: predictorStack,
  description: 'betong_predictor_stack',
  folder: 'betong_landslide_susceptibility',
  fileNamePrefix: 'betong_predictor_stack',
  region: aoi,
  scale: SAMPLE_SCALE,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});

print(
  '========== เสร็จสิ้น — ไปที่แท็บ "Tasks" (ด้านขวาบน) แล้วกด RUN บนงาน export ==========\n' +
  'จะมี 3 งาน export เสมอ (raster สรุป/4-class/predictor stack) และมีงานที่ 4 เพิ่มเติม ' +
  '("betong_road_risk_100m_buffer", GeoJSON) เฉพาะเมื่อ INCLUDE_ROADS = true ' +
  'ทั้งหมดจะถูกส่งไปที่โฟลเดอร์ "betong_landslide_susceptibility" ใน Google Drive ' +
  'ของบัญชีที่ล็อกอินอยู่ในขณะนี้'
);

/**
 * ==========================================================================
 * ข้อจำกัดของแต่ละปัจจัย และคำแนะนำการตรวจสอบผล (validation)
 * ==========================================================================
 * ดูคำอธิบายละเอียดฉบับเต็มได้ที่ scripts/gee/gee_editor/README.md — สรุปสั้น ๆ
 * ที่ควรจำก่อนนำผลลัพธ์ไปใช้:
 *
 * 1) ผลลัพธ์ทั้งหมดขึ้นอยู่กับคุณภาพของจุด training โดยตรง จุด DEMO ในสคริปต์นี้
 *    ใช้ทดสอบโค้ดเท่านั้น ไม่มีความหมายทางสถิติ/ธรณีวิทยาใด ๆ ทั้งสิ้น
 * 2) นี่คือแผนที่ "ความเสี่ยงเชิงพื้นที่" (susceptibility) ไม่ใช่ "การเตือนภัยตามเวลาจริง"
 * 3) ต้องนำผลลัพธ์ไปตรวจสอบภาคสนาม (ground truth) ก่อนใช้งานจริงเสมอ
 */
