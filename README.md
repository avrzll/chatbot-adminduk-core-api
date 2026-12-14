# SICAKEP — Adminduk Core API

Backend REST API dan **Dashboard Admin Web** untuk layanan chatbot kependudukan (**SICAKEP**).  
Aplikasi ini bertugas menjawab pertanyaan masyarakat secara otomatis menggunakan AI (berdasarkan daftar layanan kependudukan di database), mencatat riwayat percakapan WhatsApp, dan menyediakan panel admin untuk mengelola layanan serta membalas pesan yang belum terjawab oleh bot.

---

## Gambaran Cara Kerja Sistem

```text
Masyarakat (WhatsApp)
        │
        ▼
  WA API Gateway  ──►  Adminduk Core API (Project ini)
                            ├──► Database MySQL (simpan layanan, admin, riwayat chat)
                            ├──► 9router AI (memahami pertanyaan & merangkai jawaban)
                            └──► Dashboard Admin Web (pantau chat & kelola layanan)
```

---

## Fitur Utama

1. **Chatbot AI Layanan Kependudukan (`POST /chatbot/messages`)**
   - Mengenali topik pertanyaan warga (misalnya KTP, Kartu Keluarga, Akta Kelahiran, Pindah Domisili, jam operasional, dll.).
   - Menjawab pertanyaan secara otomatis berdasarkan data persyaratan dan prosedur yang tersimpan di database.
2. **Dashboard Analitik Admin (`/dashboard`)**
   - Menampilkan ringkasan jumlah layanan, total pengguna WhatsApp, grafik tren chat 7 hari terakhir, dan topik yang paling sering ditanyakan.
3. **Kelola Layanan / Knowledge Base (`/dashboard/layanan`)**
   - Admin dapat menambah, mengubah, mengaktifkan/menonaktifkan, dan menghapus layanan kependudukan (persyaratan & prosedur) melalui tampilan web.
4. **Riwayat Chat & Penanganan Pesan Belum Dibalas (`/dashboard/chat`)**
   - Melihat seluruh percakapan warga (nomor WhatsApp disamarkan demi privasi).
   - Filter **Belum Dibalas** dilengkapi **indikator jumlah kontak & titik merah berkedip** pada menu sidebar dan tab filter.
   - Admin dapat membalas warga secara langsung di WhatsApp, lalu mencatat isi balasannya pada tombol **Tandai Telah Dibalas** agar tersimpan di database (otomatis dibedakan antara **Balasan Chatbot** dan **Balasan Manual**).
   - Ekspor data riwayat chat dan layanan ke file **CSV**.

---

## Persiapan Awal (Prasyarat)

Sebelum menjalankan aplikasi (baik di laptop/PC maupun di VPS), pastikan software berikut sudah terpasang:

| Software | Kegunaan | Catatan |
| :--- | :--- | :--- |
| **Node.js** | Menjalankan aplikasi backend | Disarankan **v18**, **v20 LTS**, atau **v22 LTS** |
| **npm** | Menginstall paket/library Node.js | Otomatis terpasang bersama Node.js |
| **MySQL / MariaDB** | Menyimpan data admin, layanan, & chat | Di Windows lokal bisa pakai **Laragon** atau **XAMPP** |
| **Git** | Mengunduh & update kode dari GitHub | — |
| **9router** | Layanan gateway AI (OpenAI-compatible) | Dibutuhkan agar chatbot bisa membalas otomatis |
| **WA API Gateway** | Menghubungkan chatbot ke WhatsApp | Opsional jika hanya ingin mencoba dashboard/API |

---

## Opsi Argumen CLI Saat Start (Port, Buat Akun, & Ganti Password)

Anda bisa mengatur **port server**, **membuat akun admin baru**, maupun **mengganti password admin** langsung melalui argumen saat menjalankan aplikasi — tanpa perlu mengedit `.env` atau menyentuh database secara manual.

### 1. Opsi Mengubah Port
| Opsi / Argumen | Keterangan | Contoh |
| :--- | :--- | :--- |
| `-p <angka>` | Mengatur port server | `node index.js -p 8080` |
| `--port <angka>` | Mengatur port server | `node index.js --port 8080` |
| `--port=<angka>` / `-p=<angka>` | Format dengan tanda `=` | `node index.js --port=8080` |
| `<angka>` (argumen langsung) | Menulis angka port langsung | `node index.js 8080` |

**Urutan prioritas port yang dipakai:**
1. **Argumen CLI** saat start *(prioritas paling tinggi)*
2. **`PORT` di file `.env`**
3. **Default `9642`**

### 2. Opsi Buat Akun & Ganti Password Admin
| Opsi | Keterangan | Contoh |
| :--- | :--- | :--- |
| `-u`, `--username <teks>` | Username admin yang ingin dibuat atau diubah *(default: `admin`)* | `--username admin` |
| `--pw`, `--password <teks>` | Password baru. Jika username belum ada, **otomatis buat akun baru**; jika sudah ada, **otomatis ganti password** | `--pw rahasia123` |
| `-n`, `--name <teks>` | Nama lengkap/tampilan admin *(opsional)* | `--name "Admin Utama"` |
| `--no-server` | Hanya membuat/mengubah akun admin di database lalu keluar tanpa menyalakan server | `--no-server` |
| `-h`, `--help` | Menampilkan panduan seluruh opsi CLI | `node index.js --help` |

**Contoh penggunaan:**
```bash
# Jalankan di port 8080 sekaligus buat akun "admin" (atau ganti passwordnya)
node index.js --port 8080 --username admin --pw rahasia123

# Ganti password akun "admin" saja lalu keluar (tanpa menyalakan server)
node index.js --pw passwordBaru123 --no-server

# Buat akun petugas baru dengan nama tampilan khusus
node index.js -u petugas1 --pw rahasia456 -n "Petugas Dukcapil" --no-server

# Jika menjalankan lewat npm, tambahkan "--" sebelum opsi CLI
npm start -- --port 8080
npm run dev -- --port 8080 --pw rahasia123
```

---

## Cara Menjalankan di Lokal (Komputer / Laptop)

Ikuti langkah-langkah berikut secara berurutan:

### 1. Unduh Proyek & Install Library

Buka terminal / Command Prompt / PowerShell, lalu jalankan:

```bash
git clone https://github.com/avrzll/chatbot-adminduk-core-api.git
cd chatbot-adminduk-core-api
npm install
```

### 2. Siapkan Database MySQL

1. Pastikan layanan **MySQL** sudah menyala (jika memakai XAMPP/Laragon, klik **Start** pada MySQL).
2. Buka **phpMyAdmin**, **HeidiSQL**, atau terminal MySQL, lalu buat database dan tabel dengan perintah SQL berikut:

```sql
CREATE DATABASE IF NOT EXISTS db_chatbot_adminduk;
USE db_chatbot_adminduk;

CREATE TABLE IF NOT EXISTS admin (
  admin_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS service (
  service_id INT AUTO_INCREMENT PRIMARY KEY,
  service_code VARCHAR(50) NOT NULL,
  service_name VARCHAR(100) NOT NULL,
  requirements TEXT NOT NULL,
  procedures TEXT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  admin_id INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS chat_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  whatsapp_id VARCHAR(30) NOT NULL,
  user_msg TEXT NOT NULL,
  system_msg TEXT NULL,
  timestamp DATETIME NOT NULL,
  service_id INT NULL,
  status ENUM('pending', 'replied', 'failed') DEFAULT 'pending',
  reply_type ENUM('bot', 'manual') NOT NULL DEFAULT 'bot',
  error_msg TEXT NULL
);
```

*(Akun admin untuk login akan dibuat dengan sangat mudah lewat argumen perintah di langkah ke-4 nanti — tidak perlu mengisi tabel `admin` secara manual.)*

### 3. Buat File `.env`

Di folder utama proyek (`chatbot-adminduk-core-api/`), buat file baru bernama **`.env`** dan isi sesuai pengaturan komputer Anda:

```env
# Pengaturan Database MySQL
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_PORT=3306
DB_NAME=db_chatbot_adminduk

# Pengaturan Layanan AI (9router)
NINEROUTER_URL=http://localhost:20128/v1/chat/completions
NINEROUTER_API_KEY=isi_api_key_9router_anda
NINEROUTER_MODEL=gemini-combo

# Keamanan Login Dashboard (ganti dengan teks acak yang panjang dan rahasia)
JWT_SECRET=ganti_dengan_kode_rahasia_yang_panjang_dan_unik

# Port Server (opsional, default 9642; bisa ditimpa lewat argumen --port)
PORT=8000

# Level Log (opsional: info | debug | warn | error)
LOG_LEVEL=info
```

> **Penting:** Jangan pernah mengunggah/commit file `.env` ke GitHub. File ini sudah otomatis diabaikan oleh `.gitignore`.

### 4. Buat Akun Admin & Jalankan Aplikasi

- **Saat menjalankan pertama kali (sekalian membuat akun admin pertama):**
  ```bash
  node index.js --username admin --pw admin123
  # atau lewat npm:
  npm start -- --username admin --pw admin123
  ```
  *(Perintah di atas otomatis membuat akun `admin` dengan password `admin123` di database lalu langsung menyalakan server. Jika username `admin` sudah ada, password-nya akan diperbarui.)*

- **Untuk development sehari-hari** (server otomatis restart jika Anda mengedit kode):
  ```bash
  npm run dev
  ```
- **Untuk menjalankan biasa** (jika akun sudah dibuat):
  ```bash
  npm start
  ```
- **Jika ingin memakai port berbeda tanpa mengubah `.env`:**
  ```bash
  node index.js --port 9000
  # atau
  npm start -- --port 9000
  ```
- **Jika ingin membuat akun baru atau mengganti password saat server lain sudah berjalan:**
  ```bash
  node index.js --username admin --pw passwordBaru123 --no-server
  ```

Jika berhasil, di terminal akan muncul pesan:
```text
INFO: Database connected successfully
INFO: Server running at: http://localhost:8000
```

### 5. Buka di Browser

- **Login Dashboard Admin**: buka `http://localhost:8000/login` *(sesuaikan angka port dengan yang berjalan)*
- **Cek Status API**: buka `http://localhost:8000`

> **Catatan:** Jika Anda memakai keseluruhan ekosistem secara bersamaan di Windows lokal (Adminduk Core API + WA API Gateway + 9router), pastikan layanan `9router` dan `wa-api-gateway` juga ikut dijalankan.

---

## Cara Deploy di VPS (Ubuntu / Debian)

Panduan ini memakai **Node.js 20 LTS**, **MySQL/MariaDB**, **PM2** (agar aplikasi tetap jalan 24 jam di background), dan **Nginx** (opsional, untuk memakai domain & HTTPS).

### 1. Login ke VPS & Update Sistem

Masuk ke VPS melalui SSH:
```bash
ssh root@IP_VPS_ANDA
```

Update daftar paket server dan install `git` serta `curl`:
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
```

### 2. Install Node.js 20 LTS & PM2

```bash
# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Cek apakah sudah terpasang
node -v
npm -v

# Install PM2 secara global
sudo npm install -g pm2
```

### 3. Install & Siapkan Database MySQL di VPS

Install MariaDB / MySQL Server:
```bash
sudo apt install -y mariadb-server
sudo systemctl enable --now mariadb
```

Masuk ke console MySQL:
```bash
sudo mysql
```

Buat database dan user MySQL khusus untuk aplikasi *(ganti `password_db_kuat` dengan password Anda sendiri)*:
```sql
CREATE DATABASE IF NOT EXISTS db_chatbot_adminduk;
CREATE USER IF NOT EXISTS 'adminduk_user'@'localhost' IDENTIFIED BY 'password_db_kuat';
GRANT ALL PRIVILEGES ON db_chatbot_adminduk.* TO 'adminduk_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Setelah itu, buat tabel-tabelnya (`admin`, `service`, `chat_history`) menggunakan perintah SQL yang sama seperti pada langkah **Siapkan Database MySQL** di bagian lokal di atas. *(Tabel `admin` bisa dibiarkan kosong dulu karena kita akan mengisi akunnya lewat argumen CLI pada langkah 5.)*

### 4. Unduh Proyek & Konfigurasi `.env` di VPS

```bash
git clone https://github.com/avrzll/chatbot-adminduk-core-api.git
cd chatbot-adminduk-core-api
npm install --omit=dev
```
*(Jika repository GitHub Anda bersifat **private**, pastikan SSH key VPS sudah ditambahkan ke akun GitHub atau gunakan Personal Access Token saat melakukan `git clone`.)*

Buat file `.env` di VPS:
```bash
nano .env
```

Isi dengan konfigurasi VPS Anda (sesuaikan user/password DB, URL 9router, dan `JWT_SECRET`):
```env
DB_HOST=localhost
DB_USER=adminduk_user
DB_PASSWORD=password_db_kuat
DB_PORT=3306
DB_NAME=db_chatbot_adminduk

NINEROUTER_URL=http://localhost:20128/v1/chat/completions
NINEROUTER_API_KEY=isi_api_key_9router_anda
NINEROUTER_MODEL=gemini-combo

JWT_SECRET=ganti_dengan_kode_rahasia_yang_sangat_kuat
PORT=8000
LOG_LEVEL=info
```
Simpan file di editor `nano` dengan menekan **`Ctrl + O`**, lalu **`Enter`**, dan keluar dengan **`Ctrl + X`**.

### 5. Buat Akun Admin & Jalankan Aplikasi dengan PM2

Buat akun admin pertama melalui argumen CLI (gunakan `--no-server` agar langsung tersimpan ke database lalu keluar):
```bash
node index.js --username admin --pw passwordAdminKuat --no-server
```

Kemudian jalankan server menggunakan PM2:
```bash
pm2 start index.js --name adminduk-core-api
```

Atau jika ingin menentukan/mengubah port lewat argumen CLI saat menjalankan PM2:
```bash
pm2 start index.js --name adminduk-core-api -- --port 8000
```

> **Tips:** Jika suatu saat ingin **mengganti password** atau **menambah akun admin baru** di VPS tanpa mengganggu proses PM2 yang sedang aktif, cukup jalankan:
> ```bash
> node index.js --username admin --pw passwordBaru --no-server
> ```

Simpan konfigurasi PM2 dan aktifkan agar otomatis menyala kembali jika VPS di-reboot:
```bash
pm2 save
pm2 startup
```
*(Jika `pm2 startup` menampilkan satu baris perintah `sudo env PATH=...`, salin dan jalankan perintah tersebut.)*

Perintah PM2 yang berguna sehari-hari:
- Cek status aplikasi: `pm2 status`
- Lihat log real-time: `pm2 logs adminduk-core-api`
- Restart aplikasi: `pm2 restart adminduk-core-api`
- Stop aplikasi: `pm2 stop adminduk-core-api`

### 6. Atur Firewall (UFW)

- **Jika akses langsung melalui `http://IP_VPS:8000`** (tanpa Nginx):
  ```bash
  sudo ufw allow 8000/tcp
  ```
- **Jika menggunakan Nginx dengan domain** *(disarankan)*:
  ```bash
  sudo ufw allow 'Nginx Full'
  ```

### 7. Pasang Domain & HTTPS dengan Nginx + Certbot *(Opsional, Disarankan)*

Install Nginx:
```bash
sudo apt install -y nginx
```

Buat file konfigurasi Nginx `/etc/nginx/sites-available/adminduk-core-api`:
```bash
sudo nano /etc/nginx/sites-available/adminduk-core-api
```

Tempel konfigurasi berikut (ganti `api.domain-anda.com` dan port `8000` jika berbeda):
```nginx
server {
    listen 80;
    server_name api.domain-anda.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Aktifkan konfigurasi dan reload Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/adminduk-core-api /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Pasang sertifikat SSL/HTTPS gratis dengan Certbot:
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.domain-anda.com
```

> **Penting Soal `NODE_ENV=production`:**  
> Jika Anda menyalakan `NODE_ENV=production`, cookie login dashboard akan menyetel mode `secure: true` (hanya berjalan di **HTTPS**).  
> - Jika sudah memakai domain + **HTTPS** (via Nginx + Certbot), Anda aman menjalankan dengan `NODE_ENV=production`.  
> - Jika masih mengakses lewat `http://IP_VPS:8000` (tanpa HTTPS), **jangan** set `NODE_ENV=production` agar tetap bisa login ke dashboard admin.

### 8. Cara Update Aplikasi di VPS

Setiap kali ada pembaruan kode baru di GitHub:
```bash
cd chatbot-adminduk-core-api
git pull origin main
npm install --omit=dev
pm2 restart adminduk-core-api
```

---

## Daftar Halaman & Endpoint API

### Halaman Web Dashboard
| URL | Fungsi |
| :--- | :--- |
| `/login` | Halaman login admin |
| `/dashboard` | Ringkasan statistik & grafik percakapan |
| `/dashboard/layanan` | Kelola data layanan kependudukan |
| `/dashboard/chat` | Riwayat chat, filter tanggal/layanan/belum dibalas, & input balasan manual |

### Endpoint API
| Kategori | Method | Endpoint | Keterangan |
| :--- | :--- | :--- | :--- |
| **Publik** | `GET` | `/` | Redirect ke `/dashboard` (atau `/login` bila belum login) |
| **Publik** | `GET` | `/health` | Cek kesehatan web & koneksi database (`200` / `503`) |
| **Publik** | `POST` | `/chatbot/messages` | Terima pesan masuk & kirim balasan AI |
| **Auth** | `POST` | `/api/auth/login` | Login admin (set cookie JWT) |
| **Auth** | `POST` | `/api/auth/logout` | Logout admin |
| **Auth** | `GET` | `/api/auth/me` | Profil admin yang sedang login *(butuh login)* |
| **Layanan** | `GET` | `/api/services` | Daftar layanan (paginasi & pencarian) *(butuh login)* |
| **Layanan** | `GET` | `/api/services/:id` | Detail satu layanan *(butuh login)* |
| **Layanan** | `POST` | `/api/services` | Tambah layanan baru *(butuh login)* |
| **Layanan** | `PUT` | `/api/services/:id` | Ubah data layanan *(butuh login)* |
| **Layanan** | `DELETE` | `/api/services/:id` | Hapus layanan *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/stats` | Angka statistik dashboard & kontak belum dibalas *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/charts` | Data grafik 7 hari & intent terpopuler *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/services` | Daftar seluruh layanan untuk dropdown filter chat *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/chats` | Daftar sesi chat (mendukung filter `status`, `startDate`, `endDate`, `serviceId`) *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/chats/:id` | Detail pesan per nomor WhatsApp (mendukung filter tanggal & layanan) *(butuh login)* |
| **Dashboard** | `POST` | `/api/dashboard/chats/:id/reply` | Simpan balasan manual & tandai sudah dibalas *(butuh login)* |
| **Dashboard** | `GET` | `/api/dashboard/reports` | Ringkasan data laporan *(butuh login)* |
| **Export** | `GET` | `/api/dashboard/export/chats` | Unduh riwayat chat dalam format CSV (mendukung filter aktif) *(butuh login)* |
| **Export** | `GET` | `/api/dashboard/export/services` | Unduh daftar layanan dalam format CSV *(butuh login)* |

---

## Struktur Folder Singkat

```text
adminduk-core-api/
├── index.js                 # File utama untuk menyalakan server & baca argumen CLI
├── package.json             # Daftar library & script npm (start, dev)
├── .env                     # Pengaturan rahasia lokal (tidak ikut di-commit)
├── public/                  # Tampilan web frontend (Login & Dashboard Admin)
└── src/
    ├── app.js               # Pengaturan Express, middleware, dan rute utama
    ├── config/              # Sentralisasi, validasi & default konfigurasi .env (env.js)
    ├── database/            # Koneksi MySQL & daftar intent chatbot (intents.json)
    ├── middleware/          # Pengecekan login JWT (auth.middleware.js)
    ├── prompts/             # Kumpulan system prompt & template respons AI/LLM
    ├── repositories/        # Layer query database (admin, service, chat_history)
    ├── routes/              # Definisi alamat URL API
    ├── controllers/         # Validasi request & pengiriman response HTTP
    ├── services/            # Aturan & logika bisnis (AI, chatbot, layanan, dashboard)
    └── utils/               # Pure utilities (logger, pagination, CSV, masking nomor WA)
```

---

## Solusi Masalah Umum (Troubleshooting)

1. **Error `ECONNREFUSED 127.0.0.1:3306` saat start**
   - Artinya database MySQL belum menyala atau `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` di `.env` salah. Pastikan layanan MySQL aktif terlebih dahulu.
2. **Error `EADDRINUSE` (Port sudah dipakai)**
   - Port yang dipilih sedang digunakan aplikasi lain. Jalankan dengan port lain lewat argumen, misalnya: `node index.js --port 8081`.
3. **Login dashboard berhasil tapi kembali lagi ke halaman `/login` di VPS**
   - Biasanya terjadi karena `NODE_ENV=production` aktif tetapi akses masih memakai `http://IP_VPS:PORT` (belum HTTPS). Pasang HTTPS dengan Nginx + Certbot, atau hapus `NODE_ENV=production` jika masih memakai HTTP.
4. **Pesan masuk tercatat "Gagal Dibalas Bot / Menunggu Balasan"**
   - Pastikan layanan AI **9router** sudah berjalan di URL yang tertulis pada `NINEROUTER_URL` dan `NINEROUTER_API_KEY` valid. Pesan yang gagal dibalas AI tetap bisa ditangani melalui tab **Belum Dibalas** di menu **Riwayat Chat**.
