# BootScope

**Category** — Developer Tooling & Host Tools

**Tagline** — Catch the first telemetry read that a QNX vehicle gateway loses during a cold boot.

## Problem

A vehicle telemetry gateway can start all its processes and still lose its first frame. If the bus resource manager has started but its device path has yet to appear, a reader can arrive too early. A warm boot hides the race. This example uses a synthetic bus and draws no conclusions about production vehicle timing.

## What it does

BootScope reads a QNX 8.0 mkifs buildfile alongside a service timing contract. The offline workbench displays the script timeline, the moment each device path becomes ready and the precise line that attempted the first read. A developer can edit the source, preview a bounded wait, switch boot conditions and export the evidence. The same engine runs in a command-line regression check.

The original cold-start scenario reads at 300 ms against modeled readiness at 850 ms. A single wait placed after the independent cabin work moves first access to 900 ms, within the example's 1,000 ms startup budget. A warm start still finishes at 300 ms. A disconnected bus produces both a timeout and a missing-device diagnostic.

## How to verify the QNX connection

Open the buildfiles in `examples/` and inspect `parse`, `analyze` and `suggest` in `src/engine.js`. They interpret the inline boot script, background service launches, internal pathname waits and source line numbers. The documented reference exercise processes QNX's published x86_64 minimal buildfile. The target companion implements `/dev/bs-vehiclebus` with `resmgr_attach()` in `qnx/vehiclebus.c`. The build script targets SDP 8.0 with qcc, mkifs and dumpifs. Instructions and the current verification scope are in `docs/TARGET.md` and `docs/VERIFICATION.md`.

## Demonstration and testing

Open `index.html` and select **Cold start → Preview verified wait → Bus offline**. Use the source-line links to inspect the boot script. Run `node --test` to check the parser, replay logic, repair behavior and CLI. The demonstration video shows the tool functioning on its intended Windows host.

[Watch the 59-second demonstration](https://www.youtube.com/watch?v=EEnR-O-9l-g)

## Codelab

The tutorial includes an independent QNX example and a deliberate permanent-failure exercise. [Diagnose a first-read race in a QNX 8.0 startup script](https://github.com/yaswanth1027k/BootScope/blob/main/docs/CODELAB.md)

## Development process

The vehicle telemetry application was selected by the entrant. Codex assisted with implementation, verification, documentation and demo production. The timing values are explicitly supplied scenario inputs.
