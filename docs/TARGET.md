# Build and run the optional native fixture

**Host product**: BootScope runs offline in a browser or with Node.js 18+. **Native target**: QNX OS 8.0, x86_64, with QEMU as the reference target. The native fixture is synthetic and requires no CAN hardware. Its three binaries are a delayed QNX resource manager, a timed foreground task and a one-shot telemetry reader. Every observed result on a target is distinct from the host model.

## Build with the vendor SDK

Install and activate QNX SDP 8.0 for your development host using [QNX Everywhere](https://qnx.software/en/developers/get-started/qnx-everywhere). Include the x86_64 toolchain, startup components, image utilities and x86_64 target libraries. In Windows Command Prompt, run the environment script from the actual installation path. For example:

```bat
call C:\qnx800\qnxsdp-env.bat
where qcc
where mkifs
where dumpifs
```

On Linux, source the corresponding `qnxsdp-env.sh`. In the same shell change to the repository root and run:

```sh
node scripts/build-qnx.cjs
```

The script invokes `qcc -Vgcc_ntox86_64` for each C source, `mkifs -v` for each buildfile and `dumpifs` for each resulting image. The `stage` directory contains the three x86_64 ELF executables, two IFS files, and vendor build and inventory logs. Inspect both inventories for the three `bs-` executables and a startup script. QNX-licensed image contents stay in the local SDK environment.

## Observe the first read in a QNX 8 guest

1. Boot a development QNX 8.0 x86_64 target or the QNX quick-start target image. The vendor's QEMU guide describes obtaining the QSTI, unpacking it and running `mkqnximage --run` from the image's runtime directory. Use its serial console or `mkqnximage --getip` to identify the guest. [QNX QEMU guide](https://www.qnx.com/developers/docs/qnxeverywhere/com.qnx.doc.target_images/topic/qsti_qemu/getting_started.html)
2. Copy `stage/bs-vehiclebus`, `stage/bs-cabin-prep`, `stage/bs-frame-reader`, and `qnx/run-target.sh` into one writable directory in the guest using the target connection configured for that image. Use a development account authorized to register the fixture path under `/dev`. Confirm `waitfor` is available. Shell script files must have LF line endings.
3. From that directory run:

```sh
chmod +x bs-vehiclebus bs-cabin-prep bs-frame-reader
sh run-target.sh warm original
sh run-target.sh cold original
sh run-target.sh cold repaired
sh run-target.sh offline repaired
```

The expected warm and repaired cold cases print a synthetic frame. The original cold case and the offline case should print an unavailable first read. The runner exits 3 if the open fails with ENOENT and 1 for other read/open failures. Inspect the actual output, as host load and guest scheduling can change the result. Each invocation owns and cleans up only its own mock resource manager.

This rehearsal starts processes inside an already running guest and uses the standalone `waitfor` utility. The IFS examples use the process manager's internal `waitfor` in their startup script. Control of full-machine boot and serial configuration depends on the chosen BSP. Using the probes on the QSTI lets the reader see diagnostics directly in a guest terminal.

## Record target evidence

Retain the SDK version, `qcc -V` variant listing, `dumpifs` text, guest `uname -a`, and the console output of each invocation. First-read success is a separate observation from exact milliseconds. Calibration of production timing requires measured traces and workload-specific budgets.
