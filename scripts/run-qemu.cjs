"use strict";
// Boot an isolated QNX guest in QEMU from one of the real startup scripts.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");

const scenarios = { warm: "120", cold: "850", offline: null };
const [condition, sequence] = process.argv.slice(2);
if (!Object.hasOwn(scenarios, condition) || !["original", "repaired"].includes(sequence)) {
  throw new Error("Usage: node scripts/run-qemu.cjs warm|cold|offline original|repaired");
}
const root = path.resolve(__dirname, "..");
process.chdir(root);
if (!fs.existsSync("stage/bs-frame-reader")) throw Error("Run node scripts/build-qnx.cjs first.");
const executable = process.env.QEMU_SYSTEM_X86_64 || "qemu-system-x86_64";
const firmware = process.env.QEMU_FIRMWARE_DIR;
if (!firmware) throw Error("Set QEMU_FIRMWARE_DIR to the directory containing the edk2 .fd files.");
const share = path.resolve(firmware);
console.log(execFileSync(executable, ["--version"], {encoding:"utf8"}).split("\n")[0].trim());
const dir = fs.mkdtempSync(`stage/${condition}-${sequence}-`).replaceAll("\\", "/");

const sdk = (command, args) => execFileSync(command, args, { stdio: "inherit" });
sdk("qcc", ["-Vgcc_ntox86_64", "-Wall", "-Wextra", "qnx/guest-info.c", "-o", dir + "/bs-guest-info"]);
const source = sequence === "original" ? "vehicle" : "vehicle-repaired";
const script = fs.readFileSync(`examples/${source}.build`, "utf8")
  .replace("[virtual=x86_64,bios]", "[virtual=x86_64,uefi]")
  .replace("    display_msg Starting", [
    "    devc-ser8250 -e -b115200 3f8,4 &",
    "    reopen /dev/ser1 5",
    "    bs-guest-info",
    `    display_msg Condition=${condition} sequence=${sequence}`,
    "    display_msg Starting"
  ].join("\n"))
  .replace("    bs-vehiclebus 850 &", scenarios[condition] === null ? "" : `    bs-vehiclebus ${scenarios[condition]} &`);
fs.writeFileSync(dir + "/guest.build", script + `\ndevc-ser8250\nlibsecpol.so.1\nbs-guest-info=${dir}/bs-guest-info\n`);
sdk("mkifs", [dir + "/guest.build", dir + "/BOOTX64.EFI"]);
fs.writeFileSync(dir + "/fat.build", `[num_sectors=65536]\nEFI/BOOT/BOOTX64.EFI=${dir}/BOOTX64.EFI\n`);
sdk("mkfatfsimg", [dir + "/fat.build", dir + "/esp.img"]);

// A single EFI System Partition, LBA aligned at 1 MiB, on a fresh virtual disk.
const esp = fs.readFileSync(dir + "/esp.img");
const firstLba = 2048;
const sectors = esp.length / 512;
const header = Buffer.alloc(firstLba * 512);
header[446 + 4] = 0xef;
header.writeUInt32LE(firstLba, 446 + 8);
header.writeUInt32LE(sectors, 446 + 12);
header.writeUInt16LE(0xaa55, 510);
fs.writeFileSync(dir + "/disk.raw", header);
fs.appendFileSync(dir + "/disk.raw", esp);
const args = [
  "-machine", "q35,accel=tcg", "-cpu", "max", "-smp", "2", "-m", "512",
  "-display", "none", "-nic", "none", "-monitor", "none", "-no-reboot", "-L", share,
  "-drive", `if=pflash,format=raw,readonly=on,file=${path.join(share,"edk2-x86_64-code.fd").replaceAll(",",",,")}`,
  "-drive", `if=pflash,format=raw,snapshot=on,file=${path.join(share,"edk2-i386-vars.fd").replaceAll(",",",,")}`,
  "-drive", "if=ide,format=raw,snapshot=on,file=disk.raw", "-serial", "file:serial.log"
];
const logPath = path.join(dir,"serial.log");
fs.writeFileSync(logPath,"");
console.log("Serial capture: " + logPath);
const guest = spawn(executable, args, {cwd:dir, windowsHide:true, stdio:["ignore","ignore","inherit"]});
const deadline = Date.now() + 90000;
const finishMarker = "Telemetry startup script finished";
const timer = setInterval(() => {
  if (fs.readFileSync(logPath,"utf8").includes(finishMarker) || Date.now() >= deadline) guest.kill();
}, 400);
const interrupt = () => guest.kill();
process.once("SIGINT", interrupt);
guest.on("error", error => { console.error(error.message); process.exitCode = 1; });
guest.on("close", () => {
  clearInterval(timer);
  process.removeListener("SIGINT", interrupt);
  const raw = fs.readFileSync(logPath,"utf8");
  const first = raw.indexOf("BootScope guest:");
  if (first < 0 || !raw.includes(finishMarker)) {
    console.error("Incomplete guest boot. Inspect " + logPath);
    process.exitCode = 1;
    return;
  }
  const output = raw.slice(first).replaceAll("\r","").trimEnd() + "\n";
  fs.writeFileSync(path.join(dir,"application.log"),output);
  process.stdout.write(output);
  const shouldSucceed = condition === "warm" || (condition === "cold" && sequence === "repaired");
  const expected = shouldSucceed ? "FIRST_READ available: source=fixture speed_kph=0 sequence=1" :
    "FIRST_READ unavailable: No such file or directory";
  if (!output.startsWith("BootScope guest: QNX 8.") || !output.split("\n").includes(expected)) {
    console.error("Unexpected guest identity or first-read result.");
    process.exitCode = 1;
  }
});
