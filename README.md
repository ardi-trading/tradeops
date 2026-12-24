# TradeOps Resilience Lab

Order lifecycle & recovery. Trace a paper order through venue outages, duplicate fills and restart recovery.

[Open in browser](https://ardi-trading.github.io/tradeops/) · [Portfolio](https://ardi-trading.github.io/quant-portfolio/)

![Desktop demonstration](preview.png)

## Desk case study

Trace a paper order through venue outages, duplicate fills and restart recovery. A desk can use the following exercise to challenge assumptions before committing capital.

Inject a disconnect, retry, fill partially and reconcile after restart. Repeat a venue event to check idempotence.

A single order uses cumulative venue quantities with event IDs and a monotonic high-water mark. Faults suspend routing until recovery. Local storage models durable checkpoints in one tab. Reconciliation assumes an authoritative venue snapshot. No distributed guarantees.

## Extended experiment

Three independently checkpointed ticket slots share a 150-unit outstanding limit. The desk conservatively counts unreported fills as still outstanding. Reconciliation can release capacity. This is a single-tab demonstration. The new checkpoint format uses separate storage from the older one-order demo.

## What to look for

The local and venue counters can diverge during a disconnect or feed delay. Try Venue only while halted. Retry reconnects without resubmitting. A venue failure takes two attempts. Downtime requires manual restoration. Reconcile after restoring. The browser uses a new checkpoint namespace for these fault fields. Earlier demonstration sessions remain separate.

## Architecture and verification

Run from the repository root with Python 3.11 or newer. No installation beyond Python is needed.

```sh
python engine.py
python -m unittest -v
```

The reference engine uses the standard library. The browser implements an independent single-order model with persistent checkpoints.
The browser controller in docs/app.js handles the experiment and docs/ui.js supplies the controls. Open docs/index.html or serve docs with python -m http.server 8000 -d docs.

5 Python tests passed locally. The regression checks cover checkpoint recovery, duplicate reports, terminal states and size bounds. These checks cover defined scenarios only.


## Provenance

AI-assisted development. All simulations are hypothetical and use original synthetic fixtures. No investment advice. No external libraries, fonts, analytics or bundled third-party assets. Python is a separate runtime under the PSF License. No license is granted for original code.
