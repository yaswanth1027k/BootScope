# BootScope

A startup dependency workbench for QNX SDP 8.0. BootScope reads the inline startup script in an `mkifs` buildfile and asks whether each consumer reaches its first device access after its provider publishes the pathname. A vehicle telemetry gateway is the worked example.

[Watch the narrated 59-second demo](https://www.youtube.com/watch?v=6w79r0hfzP8) · [Try the codelab](docs/CODELAB.md)

**Verified on QNX OS 8.0.0 in QEMU.** In a cold boot the native reader failed to open `/dev/bs-vehiclebus`. In a second boot with the one-line wait it read synthetic frame 1. QNX SDP 8.0 compiled the three x86_64 probes and built both image files. [Guest serial output](evidence/qnx-guest.txt) · [Build manifest](evidence/native-build.json) · [Reproduce both boots](docs/TARGET.md)

## Run it in one minute

Extract the repository and open **index.html** in a current desktop browser. Everything runs locally. Select **Cold start**, open the finding at **L10**, return to **Workbench**, and choose **Preview verified wait**. Switch to **Bus offline** with the same change active. The example retains the missing-device failure for inspection.

For the command line, install Node.js 18 or newer. Run from the repository root. The host tool uses the Node standard library and vanilla JavaScript. It needs no package installation, backend, cloud account or target board.

```sh
node --test
node cli.cjs examples/vehicle.build examples/vehicle.json --scenario "Cold start"
node cli.cjs examples/vehicle-repaired.build examples/vehicle.json --scenario "Cold start"
node cli.cjs examples/vehicle-repaired.build examples/vehicle.json --json
```

The second command intentionally exits 1. The third exits 0. The fourth runs every scenario and exits 1 because the offline case fails. Exit 2 means invalid input or incomplete modeling coverage. To save a repair to a new path, append `--write-fix candidate.build` to the original single-scenario command. The CLI returns the verdict for its input file and refuses to overwrite an existing candidate.

## What the example shows

The bus provider runs in the background. The independent cabin-preparation task occupies 300 ms of foreground time. The reader then attempts one device open. The cold scenario contracts the bus pathname to appear 850 ms after launch. The modeled startup budget is 1,000 ms.

| Boot condition | Original first read | With bounded wait | Finding |
| --- | --- | --- | --- |
| Warm, bus ready at 120 ms | Available at 300 ms | Available at 300 ms | Wait costs zero modeled time |
| Cold, bus ready at 850 ms | Missing at 300 ms | Available at 900 ms | A 600 ms maximum wait resolves the modeled race |
| Offline | Missing at 300 ms | Missing at 900 ms | Wait expires and first read still fails |

The 900 ms result follows the model's polling grid. It measures elapsed script time from entry to its last reachable modeled command. Vendor scheduling, polling jitter, resource-manager initialization and kernel startup can change observed target timing.

## Where QNX enters the project

| File | What to verify |
| --- | --- |
| `examples/vehicle.build` and `examples/vehicle-repaired.build` | x86_64 image buildfiles with bootstrap, inline startup script, executable entries and QNX loader. The repaired file inserts a single internal wait. |
| `src/engine.js` | Parses inline `[+script]` sections and QNX launch modifiers. Models `waitfor`, `reopen`, foreground work, asynchronous providers and first-use failures. |
| `qnx/vehiclebus.c` | Registers the synthetic device via `resmgr_attach()`, reads through the QNX I/O function table and serves requests in a dispatch loop. |
| `qnx/frame-reader.c` | Opens the registered pathname once, reads a synthetic telemetry record, and reports the observed outcome. |
| `scripts/build-qnx.cjs` | Invokes SDP tools `qcc`, `mkifs`, and `dumpifs`. Builds the probes and creates before/after image listings. |
| `qnx/run-target.sh` | Rehearses the startup sequence with the same binaries on a development QNX guest and reports actual first-read output. |
| `scripts/check-reference.cjs` | Exercises the parser with QNX's independently published x86_64 minimal configuration. |

## Design and model scope

The parser extracts executable startup commands and their original line numbers. A service contract declares required paths, first publication delays and foreground lifetimes. Optional argument lists detect a change in the launch command that would invalidate its contract. Per-condition values override a path's delay. A null override means the device stays absent. Numbers in the example are engineering assumptions supplied for repeatable fault injection.

The replay keeps a clock for the sequential startup script and a readiness time per path. A modeled wait polls immediately, then every 100 ms, up to its timeout. A service with an unavailable dependency fails at entry. A persistent foreground service blocks the remaining script. A repair candidate is exposed only when inserting one bounded wait produces a full pass for the selected condition. Select each other condition to check it independently.

The workbench supports literal, inline scripts, environment assignments, `+session`, `+external`, and the internal commands used by the fixtures. Unknown external commands need a service contract. Included buildfiles, unresolved aliases, external scripts, unsupported modifiers and shell expansion require expansion or manual review. The tool marks those situations **Incomplete** when detected. The host model omits scheduler load, startup overhead, shell semantics, multiple provider instances, device disappearance and data validity after a successful open. A full BSP build still uses the vendor toolchain.

## Reproduce or extend

- Follow the [codelab](docs/CODELAB.md) to reproduce the bug, inspect the patch and challenge its boundary.
- Follow [QNX target build and run](docs/TARGET.md) to compile the native probes and gather first-read evidence.
- Review the [verification record](docs/VERIFICATION.md) for the tests and input provenance.
- The [Devpost description](docs/DEVPOST.md) includes the category, project pitch and evidence paths.

## References and license

The project sources are released under the [MIT license](LICENSE). QNX SDK binaries, system images and vendor example source are obtained separately from QNX.

- [QNX 8.0 startup script reference](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.building/topic/buildfiles/nto_script.html)
- [Placement and polling behavior of waitfor](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.fastboot/topic/fb_consider_waitfor_placement.html)
- [Official minimal x86_64 configuration](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.building/topic/config/minimal_configuration.html)
- [QNX resource manager documentation](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/r/resmgr_attach.html)
