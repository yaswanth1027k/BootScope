const Demo = { source:"[virtual=x86_64,bios] .bootstrap = {\n    startup-x86 -D8250..115200\n    PATH=/proc/boot LD_LIBRARY_PATH=/proc/boot procnto-smp-instr\n}\n\n[+script] telemetry-startup = {\n    display_msg Starting the vehicle telemetry gateway\n    bs-vehiclebus 850 &\n    bs-cabin-prep 300\n    bs-frame-reader\n    display_msg Telemetry startup script finished\n}\n\n# Executables are produced by scripts/build-qnx.cjs.\nlibc.so\nlibgcc_s.so.1\n/usr/lib/ldqnx-64.so.2=ldqnx-64.so.2\nbs-vehiclebus=stage/bs-vehiclebus\nbs-cabin-prep=stage/bs-cabin-prep\nbs-frame-reader=stage/bs-frame-reader\n", contract:{
  "version": 1,
  "budgetMs": 1000,
  "services": {
    "bs-vehiclebus": {
      "foregroundMs": "persistent",
      "provides": {
        "/dev/bs-vehiclebus": 850
      },
      "needs": [],
      "args": [
        "850"
      ]
    },
    "bs-cabin-prep": {
      "foregroundMs": 300,
      "provides": {},
      "needs": [],
      "args": [
        "300"
      ]
    },
    "bs-frame-reader": {
      "foregroundMs": 0,
      "provides": {},
      "needs": [
        "/dev/bs-vehiclebus"
      ],
      "args": []
    }
  },
  "scenarios": {
    "Warm start": {
      "/dev/bs-vehiclebus": 120
    },
    "Cold start": {},
    "Bus offline": {
      "/dev/bs-vehiclebus": null
    }
  }
} };
