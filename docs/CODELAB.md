# Diagnose a first-read race in a QNX 8.0 startup script

Allow 10 minutes. Use a current browser with the downloaded BootScope source. Node.js 18+ lets you repeat the exercise in a terminal. The host exercise models QNX behavior. The [target exercise](TARGET.md) uses a licensed QNX 8.0 environment.

## 1. Predict the warm start

Open `index.html` and select **Warm start**. In **Source & contract**, find the ampersand after `bs-vehiclebus 850`. A background launch lets the boot script advance. The independent cabin initializer occupies 300 ms. The warm contract places device readiness 120 ms after launch. Predict when the reader runs, then look at its row under **Execution trace**.

Expected observation: the first read occurs at 300 ms, 180 ms after path publication. The elapsed value begins at the first script command.

## 2. Reproduce the cold failure

Select **Cold start** without changing the buildfile. Read the finding and click **L10**. The source selection identifies the first consumer. Trace the two events back to the contract. The reader arrives at 300 ms and the path appears at 850 ms, leaving a 550 ms gap.

## 3. Test a narrow repair

Return to **Workbench** and choose **Preview verified wait**. Inspect the source above the reader. The generated instruction is `waitfor /dev/bs-vehiclebus 0.6`. The initial check occurs at 300 ms, with further checks at 400, 500, 600, 700, 800 and 900 ms in this model. At 900 ms the path is present. Returning to the warm case should still show 300 ms elapsed. A fixed sleep of 600 ms would also delay the warm path.

## 4. Break the assumption

With the repair preview active, select **Bus offline**. Inspect both the timeout and the first-use error. The timeout bounds how long startup waits. Recovery after permanent device loss requires an application decision such as a degraded operating mode.

Return to **Cold start**. In the source editor, change the wait to `0.4`, run the analysis and find the new first-read time. Expected answer: 700 ms, still 150 ms before readiness. Set the wait back to `0.6`, lower the contract's `budgetMs` to 899 and run again. The reader succeeds and the boot budget fails.

## 5. Reproduce on the command line

```sh
node cli.cjs examples/vehicle.build examples/vehicle.json --scenario "Cold start" --write-fix candidate.build
node cli.cjs candidate.build examples/vehicle.json --scenario "Cold start"
node cli.cjs candidate.build examples/vehicle.json --scenario "Bus offline" --json
```

The first invocation writes a new source file and returns 1 for the failing original input. The second returns 0. The third returns 1 and includes both diagnostic codes. In the browser, **Export report** saves the exact source, contract, selected condition and event trace together.

## 6. Try a different buildfile

Open the [QNX minimal configuration](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.building/topic/config/minimal_configuration.html). Copy its x86_64 example code block into a local file named `minimal.build`. From the project root run:

```sh
node scripts/check-reference.cjs minimal.build
```

Expected command order is `display_msg`, `devc-ser8250`, `reopen`, `sh`. The reference check assigns the serial path an illustrative 120 ms delay. It expects a 200 ms replay, with the serial driver and shell in the background. Replacing the fixed delays with measurements from your target is the next step for a hardware-specific budget.
