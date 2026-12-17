# LazShop — แอปพลิเคชัน E-Commerce สไตล์ Lazada (React Native / Expo + Firebase)

แอปพลิเคชัน E-Commerce บนมือถือ พัฒนาด้วย **React Native (Expo SDK 58)** และ **Firebase (Authentication + Cloud Firestore)** ออกแบบครบทั้ง 3 บทบาทผู้ใช้งาน พร้อมระบบแกลเลอรีรูปภาพสินค้าหลายมุมมองและป้องกันรูปเสีย ตามเกณฑ์ประเมิน **K1: System**, **K2: Structure**, และ **K3: AI**

---

## บทบาทผู้ใช้งานทั้ง 3 ฝั่ง (3 User Roles)

### 1. ฝั่งผู้ซื้อ (Buyer) — แถบเมนู 4 แท็บ
- **หน้าแรก (`HomeScreen`):** ค้นหาสินค้าแบบ Real-time, กรองตามหมวดหมู่ (`ทั้งหมด`, `Electronics`, `Fashion`, `Home & Living`, `Gadgets`), เรียงลำดับราคา (ค่าเริ่มต้น, ต่ำไปสูง, สูงไปต่ำ), แสดงการ์ดสินค้า 2 คอลัมน์พร้อมป้ายแจ้งเตือน `เหลือน้อย` และ `สินค้าหมด`, รวมถึง Seed สินค้าตัวอย่าง 8 รายการพร้อมรูปหลายมุมมองอัตโนมัติ
- **รายละเอียดสินค้า (`ProductDetailScreen`):**
  - **แกลเลอรีรูปภาพสินค้า (Image Carousel/Slider):** ปัดซ้าย-ขวาดูรูปหลายมุมมอง พร้อมตัวเลขบอกลำดับรูป (เช่น `1/4`)
  - **Thumbnails Strip:** กดที่รูปย่อด้านล่างเพื่อสลับมุมมองได้ทันที
  - **Zoom / Fullscreen Viewer:** กดที่รูปภาพเพื่อเปิดดูแบบเต็มจอ
  - แสดงสต็อกคงเหลือ ตัวเลือกจำนวน และปุ่มเพิ่มลงตะกร้า (ปิดปุ่มอัตโนมัติเมื่อ `stock == 0`)
- **AI ผู้ช่วยช้อป (`AiAssistantScreen`):** โครงสร้างหน้าจอสำหรับผู้ช่วย AI แนะนำสินค้า
- **ตะกร้าสินค้า (`CartScreen`):** แสดง Badge จำนวนสินค้าบนแถบเมนูด้านล่างแบบ Real-time
- **ประวัติสั่งซื้อ/โปรไฟล์ (`OrderHistoryScreen`):** แสดงข้อมูลผู้ใช้ ปุ่มสลับเข้าโหมดผู้ขาย และปุ่มออกจากระบบ

### 2. ฝั่งผู้ขาย (Seller Center) — แถบเมนู 3 แท็บ (`src/screens/seller/`)
- **ภาพรวมร้านค้า (`SellerDashboardScreen`):** คำนวณยอดขายรวมของร้าน จำนวนชิ้นที่ขายได้ จำนวนสินค้าทั้งหมด และสถานะคลังสินค้าเฉพาะของร้าน (`sellerId == currentUser.uid`)
- **จัดการสินค้า (`SellerProductsScreen`):** เพิ่มสินค้าใหม่ แก้ไขราคา/จำนวนสต็อก และลบสินค้า (มีหน้าต่างยืนยันก่อนลบ) รองรับการใส่รูปภาพหลัก (`imageUrl`) และรูปภาพเพิ่มเติมหลายมุมมอง (`images`) พร้อมปุ่ม **"สุ่มลิงก์รูปสินค้าตัวอย่าง"** สำหรับทดสอบ
- **จัดการคำสั่งซื้อ (`SellerOrdersScreen`):** แสดงออเดอร์ที่มีสินค้าของร้านนี้ พร้อมชื่อ-ที่อยู่-เบอร์โทรลูกค้า และปุ่มอัปเดตสถานะจัดส่ง (`กำลังเตรียมจัดส่ง` -> `จัดส่งแล้ว` -> `จัดส่งสำเร็จ`) ลง Firestore แบบ Real-time รวมถึงปุ่มออกจากระบบ

### 3. ฝั่งผู้ดูแลระบบ (Admin) — แถบเมนู 3 แท็บ (`src/screens/admin/`)
- **ภาพรวมแพลตฟอร์ม (`AdminDashboardScreen`):** สรุปสถิติจากทุก Collection (`users`, `products`, `orders`) ได้แก่ ยอดขายรวมทั้งระบบ (Total GMV), จำนวนออเดอร์ทั้งหมด, จำนวนผู้ซื้อ, จำนวนผู้ขาย, และหมวดหมู่สินค้าขายดีที่สุด
- **จัดการผู้ใช้งาน (`AdminUsersScreen`):** แสดงรายชื่อผู้ใช้ทั้งหมดพร้อมป้ายบทบาท (`buyer` / `seller` / `admin`) และปุ่มระงับบัญชี (`Ban`) / ปลดแบน (`Unban`)
- **ตรวจสอบสินค้า (`AdminProductsScreen`):** แสดงสินค้าทั้งหมดจากทุกร้านค้า กดดูรูปหลายมุมมองและรายละเอียดได้ และลบสินค้าที่ผิดกฎออกจากระบบได้ทันที พร้อมปุ่มออกจากระบบ

---

## เกณฑ์ประเมิน K1, K2, K3

### K1: System & การปิดช่องโหว่ความปลอดภัย
1. **Authentication & Role Security:**
   - สมัครสมาชิกแยก 3 บทบาท (`buyer`, `seller`, `admin`) โดยบทบาท `admin` บังคับกรอกรหัสลับ **`ADMIN999`**
   - จัดเก็บข้อมูลผู้ใช้ใน Firestore collection `users` (`uid`, `email`, `fullName`, `role`, `isBanned`, `createdAt`)
   - ตรวจสอบ `isBanned` ทุกครั้งที่ล็อกอินและเมื่อสถานะ Auth เปลี่ยนแปลง หากถูกระงับจะดีดออกพร้อมแจ้งเตือน `"บัญชีของคุณถูกระงับการใช้งาน"`
   - ล็อกปุ่ม **ระงับบัญชี (Ban)** ใน `AdminUsersScreen` ไม่ให้แอดมินกดแบนบัญชีตัวเองได้
2. **Input Validation & Error Resilience:**
   - ตรวจสอบอีเมล/รหัสผ่านและแสดงข้อความแจ้งเตือนภาษาไทย ป้องกันแอป Crash
   - ฟอร์มสินค้าผู้ขายบังคับชื่อสินค้าห้ามว่าง ราคา `> 0` สต็อก `>= 0`
   - **`SafeImage.js` & Backward Compatibility:** มีตัวหมุนโหลดและ Fallback Image อัตโนมัติหากลิงก์รูปเสียหรือว่าง และ `normalizeProductImages()` จะสร้างชุดรูปหลายมุมมองให้อัตโนมัติสำหรับข้อมูลเก่าที่ยังไม่มี array `images`
   - **`orderService.js`:** บันทึก `sellerId` ลงในแต่ละรายการสินค้าใน array `items` ของ collection `orders` เพื่อความถูกต้องในการคำนวณยอดขายรายร้าน

### K2: Structure (แผนผังโฟลเดอร์)
```text
my-ecommerce/
├── App.js                        # Root Navigator แยกหน้าจอตาม role (buyer / seller / admin)
├── package.json
├── README.md
└── src/
    ├── config/
    │   └── firebase.js           # Firebase Auth & Cloud Firestore
    ├── context/
    │   └── ShopContext.js        # Global State (Auth, Role, Ban Check, Products, Cart)
    ├── services/
    │   ├── productService.js     # CRUD สินค้า, Auto Seed, normalizeProductImages
    │   ├── orderService.js       # จัดการออเดอร์พร้อม sellerId ต่อรายการสินค้า
    │   └── adminService.js       # วิเคราะห์ระบบและจัดการ Ban/Unban
    ├── utils/
    │   └── validation.js         # ตรวจสอบ Input ฝั่ง Auth และฝั่งผู้ขาย
    ├── components/
    │   ├── SafeImage.js          # โหลดรูปพร้อม Spinner และ Fallback Image
    │   ├── LoadingOverlay.js
    │   ├── ProductCard.js
    │   ├── BottomTabBar.js       # 4 แท็บ (Buyer)
    │   ├── SellerTabBar.js       # 3 แท็บ (Seller)
    │   └── AdminTabBar.js        # 3 แท็บ (Admin)
    └── screens/
        ├── LoginScreen.js
        ├── RegisterScreen.js
        ├── HomeScreen.js
        ├── ProductDetailScreen.js
        ├── CartScreen.js
        ├── CheckoutScreen.js
        ├── OrderHistoryScreen.js
        ├── AiAssistantScreen.js
        ├── seller/
        │   ├── SellerDashboardScreen.js
        │   ├── SellerProductsScreen.js
        │   └── SellerOrdersScreen.js
        └── admin/
            ├── AdminDashboardScreen.js
            ├── AdminUsersScreen.js
            └── AdminProductsScreen.js
```

### K3: AI Application (การประยุกต์ใช้ AI)
1. **ใช้ Antigravity ช่วยพัฒนาโค้ด:** ออกแบบสถาปัตยกรรมแบบ Modular แยก Service/Context/Components ชัดเจน ตรวจสอบ Edge Cases และปิดช่องโหว่ความปลอดภัย (K1)
2. **ฟีเจอร์ AI แนะนำสินค้าในแอป:** มีแท็บ `AI ผู้ช่วยช้อป` (`AiAssistantScreen`) ในเมนูหลักของฝั่งผู้ซื้อ
3. **โครงสร้างข้อมูล `orders` สำหรับวิเคราะห์ยอดขาย:** เก็บข้อมูล `items` (พร้อม `sellerId`, `category`, `price`, `quantity`), `totalAmount`, และ `status` ใน Firestore เพื่อใช้วิเคราะห์ยอดขายรวม (GMV) และหมวดหมู่สินค้าขายดีใน `AdminDashboardScreen` และ `SellerDashboardScreen`

---

## รหัสลับสมัครแอดมิน

- เลือกประเภทบัญชี **ผู้ดูแลระบบ (Admin)** ในหน้าสมัครสมาชิก (`RegisterScreen`)
- กรอกรหัสลับ: **`ADMIN999`**

---

## ขั้นตอนรันแอปด้วย Expo Go

1. ติดตั้งแพ็กเกจทั้งหมด:
   ```bash
   npm install
   ```
2. เปิดเซิร์ฟเวอร์พัฒนา Expo:
   ```bash
   npx expo start
   ```
3. เปิดแอป **Expo Go** บนสมาร์ตโฟน (iOS / Android) แล้วสแกน QR Code จาก Terminal เพื่อใช้งานทันที
