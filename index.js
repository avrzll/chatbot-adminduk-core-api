function parseCliArgs(argv) {
  const result = {
    port: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }

    if (arg === "--port" || arg === "-p") {
      const val = argv[i + 1];
      if (!val || val.startsWith("-")) {
        console.error(`Error: Opsi ${arg} membutuhkan nilai angka port (contoh: ${arg} 8080).`);
        process.exit(1);
      }
      result.port = val;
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

Opsi:
  -p, --port <angka>   Menentukan port server (menggantikan nilai PORT di .env, default: 9642)
  -h, --help           Menampilkan panduan penggunaan ini

Contoh:
  node index.js --port 8080
  node index.js -p 8080
  node index.js --port=8080
  node index.js 8080
  npm start -- --port 8080
`);
  process.exit(0);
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

const [{ default: app }, { logger }] = await Promise.all([
  import("./src/app.js"),
  import("./src/utils/index.js"),
]);

app.listen(PORT, () => {
  logger.info(`Server running at: http://localhost:${PORT}`);
  if (validatedCliPort !== null) {
    logger.info(`Port diubah melalui argumen CLI menjadi ${PORT}`);
  }
});
