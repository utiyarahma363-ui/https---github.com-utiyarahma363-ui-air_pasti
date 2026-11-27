# PROMPT FOR AI / DEVELOPER: AIR PASTI WEB APPLICATION

```text
Act as a Senior Full-Stack Software Engineer and Geospatial Systems Architect. Build a production-ready, mobile-first web application named "AIR PASTI" - a localized clean water and refill gallon delivery marketplace with an integrated Geographic Information System (GIS) tailored for Bangka Island, Indonesia.

### 1. TECH STACK SPECIFICATIONS
- Backend: Node.js with Express.js REST API (modular directory structure: controllers, routes, models/queries, middlewares, config).
- Database: MySQL 8.4+ connected via mysql2 connection pool with promise support, referencing and expanding the provided `air_pasti.sql` schema.
- Frontend: Responsive, mobile-first UI using Node.js templating (EJS / Vite SPA) styled with Tailwind CSS (clean utility-first styling, lightweight bundle, fast loading times, touch-friendly UI).
- Geospatial & Maps: Leaflet.js / OpenStreetMap or Google Maps JavaScript API for interactive crisis hotspots and nearest depot discovery.
- Security: Passwords MUST be encrypted using bcrypt (salt rounds = 10). Authentication via JWT / secure HTTP-only cookies. Include Captcha protection (e.g., SVG-Captcha or Turnstile) on register and login endpoints.

### 2. DATABASE INTEGRATION (`air_pasti.sql`)
Incorporate the existing schema tables:
- `titik_prioritas`: Priority drought/crisis locations across Bangka (Sungailiat, Merawang, Pemali, etc.) with coordinates (latitude, longitude), crisis severity ('ringan', 'sedang', 'berat'), affected households, and verification status.
- `sumber_air`: Water source locations (bored wells, mined lakes/kolong, rivers, PDAM) with depth, quality ('layak', 'perlu_olah', 'tidak_layak'), and flow rate.
- `pesaing`: Competitor depots/AMDK with service radius and location.
- `pelanggan`: Customer profiles linked to priority zones with geocoordinates and subscription plans.
- `paket_layanan`: Services catalog (refill gallons, well drilling, filtration packages).
- `langganan` & `pengiriman`: Scheduled subscription management and delivery status tracking ('terkirim', 'tertunda', 'gagal').

Add/Extend the schema with:
- `users`: (user_id PK, full_name, phone_number, email, password_hash, role ENUM('pembeli', 'penjual', 'admin'), created_at).
- `depot_penjual`: (id_depot PK, user_id FK, depot_name, address, latitude, longitude, dinkes_license_number, halal_cert_number, verification_status ENUM('pending', 'verified', 'rejected'), created_at).
- `uji_kualitas`: (uji_id PK, id_depot FK, test_date, ph_level, tds_ppm, test_result, lab_name).
- `transaksi`: (id_transaksi PK, id_pelanggan FK, id_depot FK, id_paket FK, gallon_qty, subtotal, courier_fee, total_amount, payment_method, payment_proof_url, payment_status ENUM('pending', 'waiting_verification', 'paid', 'rejected'), created_at).

### 3. USER ROLES & DISTINCT PERMISSIONS (STRICT SEPARATION)
Do not blend or generalize the roles; each role must have distinct workflows and navigation bars:

1. BUYER (Pembeli):
   - Register and Login with Captcha verification.
   - Interactive map showing verified refill depots near their GPS location in Bangka.
   - Product catalog: Single gallon refill orders or weekly/monthly scheduled subscriptions.
   - Automated courier shipping calculator based on travel distance (Haversine formula between depot and delivery coordinates) + base fee.
   - Order checkout with manual payment proof upload (Bank transfer / QRIS screenshot, max 2MB, image/jpeg, image/png, image/webp).
   - Buyer Dashboard: View active subscriptions, next scheduled delivery date, complete purchase history, and 1-click reorder.

2. SELLER / REFILL WATER DEPOT (Penjual):
   - Merchant onboarding flow (like Gojek / Shopee food merchant onboarding).
   - Submit business credentials: depot location coordinates, halal certification, hygiene/health permit (Dinkes), and routine water lab tests (pH level 6.5–8.5 & TDS compliance).
   - Seller Dashboard: Manage incoming gallon orders, assign depot couriers, view daily sales revenue, update stock availability, and track delivery progress.

3. ADMINISTRATOR (Admin):
   - Real-time Analytics Dashboard pulling live metrics directly from MySQL:
     * Total Sales revenue (sum of paid transactions).
     * Total Orders count and fulfillment rate.
     * Total registered buyers.
     * Top-selling refill depots (Top Seller).
     * Highest order volume locations/customers.
   - GIS Hotspot Management: Add, edit, and verify drought crisis zones (`titik_prioritas`) and water sources (`sumber_air`).
   - Seller Verification: Review seller legal documents and lab test certificates before granting the "Verified Clean Water" badge.
   - Payment Verification: Review uploaded transfer slips and approve/reject orders.

### 4. APPLICATION MENUS & NAVIGATION ARCHITECTURE
Structure the web layout with intuitive navigation:
- Public: Landing page explaining Bangka's water crisis solution, Interactive Map of crisis zones & certified depots, Service Catalog, Seller Registration Portal, Login/Register.
- Buyer Navigation: Home / Browse Depots, My Orders, Subscriptions, Profile & Saved Delivery Addresses.
- Seller Navigation: Merchant Overview, Incoming Orders, Product Pricing, Lab Test & Certification, Revenue Reports.
- Admin Navigation: Executive Dashboard, Geospatial Map Editor, Merchant Approvals, Transaction Audit, User Management.

### 5. DELIVERABLES REQUIRED
1. Complete Express.js server setup with clean folder structure (`/controllers`, `/routes`, `/middlewares`, `/config/db.js`, `/public/uploads`).
2. Database connection configuration with error handling and environment variables (`.env.example`).
3. SQL migration/patch queries that seamlessly merge with `air_pasti.sql`.
4. Well-commented route handlers and middlewares for auth, role authorization, and file upload (Multer with mime-type checking).
5. Frontend templates with Tailwind CSS classes providing a responsive, sleek, lightweight mobile interface.
```

