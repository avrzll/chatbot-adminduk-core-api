function readOptionValue(argv, index, optionName, allowDashPrefix = false) {
  const val = argv[index + 1];
  if (val === undefined || val === "" || (!allowDashPrefix && val.startsWith("-"))) {
    console.error(`Error: Opsi ${optionName} membutuhkan nilai (contoh: --help untuk panduan).`);
    process.exit(1);
  }
  return val;
}

function parseCliArgs(argv) {
  const result = {
    port: null,
    username: null,
    password: null,
    name: null,
    noServer: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }

    if (arg === "--no-server") {
      result.noServer = true;
      continue;
    }

    if (arg === "--port" || arg === "-p") {
      result.port = readOptionValue(argv, i, arg);
      i++;
      continue;
    }

    if (arg.startsWith("--port=") || arg.startsWith("-p=")) {
      const val = arg.split("=").slice(1).join("=");
      if (!val) {
        console.error("Error: Nilai port tidak boleh kosong (contoh: --port=8080).");
        process.exit(1);
      }
      result.port = val;
      continue;
    }

    if (arg === "--username" || arg === "-u") {
      result.username = readOptionValue(argv, i, arg);
      i++;
      continue;
    }

    if (arg.startsWith("--username=") || arg.startsWith("-u=")) {
      const val = arg.split("=").slice(1).join("=");
      if (!val) {
        console.error("Error: Nilai username tidak boleh kosong (contoh: --username=admin).");
        process.exit(1);
      }
      result.username = val;
      continue;
    }

    if (arg === "--password" || arg === "--pw") {
      result.password = readOptionValue(argv, i, arg, true);
      i++;
      continue;
    }

    if (arg.startsWith("--password=") || arg.startsWith("--pw=")) {
      const val = arg.split("=").slice(1).join("=");
      if (!val) {
        console.error("Error: Nilai password tidak boleh kosong (contoh: --pw=rahasia123).");
        process.exit(1);
      }
      result.password = val;
      continue;
    }

    if (arg === "--name" || arg === "-n") {
      result.name = readOptionValue(argv, i, arg);
      i++;
      continue;
    }

    if (arg.startsWith("--name=") || arg.startsWith("-n=")) {
      const val = arg.split("=").slice(1).join("=");
      if (!val) {
        console.error("Error: Nilai nama admin tidak boleh kosong (contoh: --name=\"Admin Utama\").");
        process.exit(1);
      }
      result.name = val;
      continue;
    }

    if (!arg.startsWith("-") && result.port === null) {
      result.port = arg;
      continue;
    }

    if (arg.startsWith("-")) {
      console.error(`Error: Opsi tidak dikenal "${arg}". Jalankan "node index.js --help" untuk melihat panduan.`);
      process.exit(1);
    }
  }

  return result;
}

function parseValidPort(rawValue, sourceLabel) {
  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    console.error(`Error: Port dari ${sourceLabel} tidak valid ("${rawValue}"). Gunakan angka bulat 1-65535.`);
    process.exit(1);
  }

  const portNum = Number(trimmed);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    console.error(`Error: Port dari ${sourceLabel} di luar jangkauan ("${rawValue}"). Gunakan angka 1-65535.`);
    process.exit(1);
  }

  return portNum;
}

const cliArgs = parseCliArgs(process.argv.slice(2));

if (cliArgs.help) {
  console.log(`
Adminduk Core API (SICAKEP) - Panduan Menjalankan Server

Penggunaan:
  node index.js [opsi] [port]
  npm start -- [opsi]
  npm run dev -- [opsi]

Opsi Port:
  -p, --port <angka>       Menentukan port server (menggantikan PORT di .env, default: 9642)

Opsi Akun Admin:
  -u, --username <teks>    Username admin yang dibuat/diubah (default jika kosong: admin)
  --pw, --password <teks>  Buat akun baru jika belum ada, atau ganti password jika sudah ada
  -n, --name <teks>        Nama tampilan admin (opsional, contoh: "Admin Utama")
  --no-server              Hanya buat/ubah akun admin lalu keluar tanpa menyalakan server

Lainnya:
  -h, --help               Menampilkan panduan penggunaan ini

Contoh:
  node index.js --port 8080
  node index.js --pw rahasia123
  node index.js --username admin --pw rahasia123
  node index.js -u petugas1 --pw rahasia123 --name "Petugas Dukcapil" --no-server
  npm start -- --port 8080 --pw rahasia123
`);
  process.exit(0);
}

if ((cliArgs.username !== null || cliArgs.name !== null) && cliArgs.password === null) {
  console.error(
    "Error: Untuk membuat akun atau mengganti password, sertakan --password <teks> (atau --pw <teks>)."
  );
  process.exit(1);
}

if (cliArgs.noServer && cliArgs.password === null) {
  console.error(
    "Error: Opsi --no-server hanya digunakan bersama --password / --pw untuk membuat atau mengubah akun."
  );
  process.exit(1);
}

const validatedCliPort = cliArgs.port !== null ? parseValidPort(cliArgs.port, "argumen CLI") : null;

const { config } = await import("./src/config/index.js");

const envPort =
  config.server.port !== undefined && String(config.server.port).trim() !== ""
    ? config.server.port
    : null;

const PORT =
  validatedCliPort ??
  (envPort !== null ? parseValidPort(envPort, "PORT di .env") : 9642);

config.server.port = PORT;

const { logger } = await import("./src/utils/index.js");

if (cliArgs.password !== null) {
  try {
    const { upsertAdminAccount } = await import("./src/services/auth.service.js");
    const result = await upsertAdminAccount({
      username: cliArgs.username || "admin",
      password: cliArgs.password,
      adminName: cliArgs.name,
    });

    if (result.action === "created") {
      logger.info(`Akun admin baru "${result.username}" (${result.adminName}) berhasil dibuat`);
    } else {
      logger.info(`Password akun admin "${result.username}" berhasil diperbarui`);
    }

    if (cliArgs.noServer) {
      process.exit(0);
    }
  } catch (err) {
    logger.error(`Gagal memproses akun admin: ${err.message}`);
    process.exit(1);
  }
}

const { default: app } = await import("./src/app.js");

app.listen(PORT, () => {
  logger.info(`Server running at: http://localhost:${PORT}`);
  if (validatedCliPort !== null) {
    logger.info(`Port diubah melalui argumen CLI menjadi ${PORT}`);
  }
});
