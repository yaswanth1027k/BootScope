# Verification record

Run on December 2, 2026 (India). Host: Windows, Node.js v24.14.0, local Chrome. The browser demonstration, the CLI tests and the source example can all run offline after extraction.

| Check | Observed result | Reproduction or evidence |
| --- | --- | --- |
| Automated parser, replay and CLI cases | 22 passed, 0 failed | `node --test` and `evidence/host-tests.tap` |
| Vehicle fixtures | Original warm passes; original cold and offline fail. Repaired warm and cold pass; offline fails. | `evidence/vehicle-original.json`, `evidence/vehicle-repaired.json` |
| Independent QNX input | Extracted four startup actions from the vendor's serial-console example in their published order and preserved both background launches. | `evidence/vendor-example.json`, `scripts/check-reference.cjs`, codelab step 6 |
| Windows browser | Exercised cold repair, offline timeout, source-line navigation, invalid contract feedback, local file imports, export and a 390 px viewport. The exported repaired report records 900 ms. | `index.html` with `examples/` |
| Demo footage | Captioned capture of the host application, 1440 × 960, 59.43 seconds. Playback and seeking were checked in Chrome. | SHA-256 of BootScope-Demo-Narrated.mp4: `a642ce8d49f234e12f55c0758b47713917cd629d6024c9b18b2ddc7d2c8178a6` |
| QNX SDP 8.0 x86_64 build | QNX qcc with GCC 12.2.0 compiled three programs. Each ELF uses the QNX dynamic loader. mkifs built both images. dumpifs confirmed the programs, kernel, loader and required runtime libraries. | [Build manifest](../evidence/native-build.json), [original inventory](../evidence/vehicle-dumpifs.txt), [repaired inventory](../evidence/vehicle-repaired-dumpifs.txt) |
| QNX guest execution | QEMU 11.1.0 booted QNX OS 8.0.0. In the original cold boot the first open returned ENOENT. With the bounded wait the same reader received synthetic frame 1. | [Guest serial transcripts](../evidence/qnx-guest.txt), [reproduction steps](TARGET.md) |

Each of the six runs started a fresh QNX guest. The table summarizes lines written by the native reader on the serial port. [Serial transcripts](../evidence/qnx-guest.txt)

| Condition | Original first read | Repaired first read |
| --- | --- | --- |
| Warm bus | Received frame 1 | Received frame 1 |
| Cold bus | Path missing | Received frame 1 |
| Bus offline | Path missing | Wait expired, path missing |

The independent reference input was the x86_64 buildfile code block in [QNX SDP 8.0 Minimal configuration](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.building/topic/config/minimal_configuration.html). Its source remains at QNX. Only the analysis result and an independently written 120 ms serial-path contract are included. The 200 ms result in this check follows that contract.

The browser timeline and example JSON files describe deterministic modeled behavior. The guest's serial console records the outcome of the actual device open and read. The guest test does not measure the elapsed milliseconds shown by the model.
