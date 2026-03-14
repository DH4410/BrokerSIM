# GameSIMULATOR

Hybrid broker roleplay prototype (browser):

- 2D deal desk for sourcing expensive items and quoting customers.
- 3D warehouse handling for pickup and dispatch before final delivery.

## Current Vertical Slice

1. Start each day with one customer request and several supplier offers.
2. Compare listings with landed cost (item + inbound shipping + risk context).
3. Buy one listing and negotiate via inbox counter-offers.
4. Enter warehouse mode and physically process package movement.
5. Select outbound shipping, dispatch, and receive day-end outcome.
6. Handle roleplay outcomes: delays, disputes, supplier trust changes, office upgrades.

The result updates:

- Cash
- Reputation
- Customer satisfaction
- Deal history
- Supplier trust ratings
- Daily event impact (risk and demand)

## Controls (Warehouse)

- Move: `W`, `A`, `S`, `D` (or arrow keys)
- Interact: `E`
- Backup controls: click/touch on-screen `Up/Left/Down/Right` and `Interact (E)` buttons

## Run

```bash
npm install
npm run dev
```

Then open the local Vite URL shown in terminal (usually `http://localhost:5173`).

## Next Build Targets

- Add inbox-style negotiation dialog and counter-offers.
- Add inventory persistence and save/load.
- Add deeper random events (customs delay, damage disputes, supplier reputation).
- Prepare architecture for optional future multiplayer.
