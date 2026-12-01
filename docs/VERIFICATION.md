# Verification record

Run on December 2, 2026 (India). Host: Windows, Node.js v24.14.0, local Chrome. The browser demonstration, the CLI tests and the source example can all run offline after extraction.

| Check | Observed result | Reproduction or evidence |
| --- | --- | --- |
| Automated parser, replay and CLI cases | 22 passed, 0 failed | `node --test` and `evidence/host-tests.tap` |
| Vehicle fixtures | Original warm passes; original cold and offline fail. Repaired warm and cold pass; offline fails. | `evidence/vehicle-original.json`, `evidence/vehicle-repaired.json` |
| Independent QNX input | Extracted four startup actions from the vendor's serial-console example in their published order and preserved both background launches. | `evidence/vendor-example.json`, `scripts/check-reference.cjs`, codelab step 6 |
| Windows browser | Exercised cold repair, offline timeout, source-line navigation, invalid contract feedback, local file imports, export and a 390 px viewport. The exported repaired report records 900 ms. | `index.html` with `examples/` |
| Demo footage | Captioned capture of the host application, 1440 × 960, 59.43 seconds. Playback and seeking were checked in Chrome. | SHA-256 of BootScope-Demo.mp4: `364794c3f6d6492267cd68cd7ac100d5025a6c991c91c6f4548d0597dd2765f5` |
| Native SDK and guest | No activated SDK was available in the verification shell. Native compilation, image inspection and guest execution await an SDP environment. | `docs/TARGET.md` supplies build and rehearsal steps. |

The independent reference input was the x86_64 buildfile code block in [QNX SDP 8.0 Minimal configuration](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.building/topic/config/minimal_configuration.html). Its source remains at QNX. Only the analysis result and an independently written 120 ms serial-path contract are included. The 200 ms result in this check follows that contract.

The browser timeline and example JSON files describe deterministic modeled behavior. The native first-read cases, optional build commands, and pass/fail expectations in the target guide are provided for validation with the vendor tools.
