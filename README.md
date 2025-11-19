## Mock Solana DEX Order Execution Engine

TypeScript/Fastify backend that simulates a Solana DEX execution environment. It accepts market orders, enqueues them via BullMQ, streams lifecycle updates over the same HTTP connection (upgraded to WebSocket), and records results in PostgreSQL.

### Why MARKET orders?
- MARKET execution best reflects a time-sensitive swapper UX.
- Simplifies quote selection logic while still exercising routing and failure-handling paths.

### Architecture
```
┌────────┐      ┌──────────────┐      ┌────────────┐      ┌───────────────┐
│ Client │ POST │ Fastify HTTP │─────▶│ BullMQ Job │─────▶│ Order Worker  │
│  + WS  │ ───► │  Upgrade     │ WS   │   Queue    │      │ (quotes+swap) │
└────────┘      └──────────────┘      └────────────┘      └──────┬────────┘
        ▲                          ▲                      status │
        │                          │                      stream │
        │        Redis (WS map + queue backend)                 ▼
        │                          │                     ┌────────────┐
        └──────────────────────────┴─────────────────────▶│ WebSocket │
                                                         └────────────┘
                                     PostgreSQL (orders table + audit)
```

### Stack
- Fastify + native WebSocket upgrade
- BullMQ + Redis for queueing
- PostgreSQL via `pg`
- Vitest for unit tests

### Local setup
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start infrastructure (Postgres + Redis)**
   ```bash
   docker-compose up -d
   ```
   The compose file automatically runs `src/db/schema.sql`.
3. **Environment variables (optional)**
   | Variable | Default |
   | --- | --- |
   | `PORT` | `3000` |
   | `DATABASE_URL` | `postgres://postgres:postgres@127.0.0.1:5432/mockedex` |
   | `REDIS_HOST` / `REDIS_PORT` | `127.0.0.1` / `6379` |
4. **Run the server**
   ```bash
   npm run dev
   ```
5. **Run tests**
   ```bash
   npm test
   ```

### Using the API
Send a POST request with `Connection: Upgrade` and `Upgrade: websocket` headers. `curl` example:
```bash
curl -i -N \
  -H "Content-Type: application/json" \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  -d '{ "tokenIn":"SOL","tokenOut":"USDC","amount":10,"orderType":"MARKET" }' \
  http://localhost:3000/api/orders/execute
```
When the handshake succeeds you will remain on the same socket and begin receiving JSON lifecycle updates.

### Sample WebSocket stream
```
{"orderId":"7c3f...","status":"pending","details":{"tokenIn":"SOL","tokenOut":"USDC","amount":10}}
{"orderId":"7c3f...","status":"routing","details":{"message":"Selecting best route."}}
{"orderId":"7c3f...","status":"building","details":{"dex":"Raydium","price":10.2345}}
{"orderId":"7c3f...","status":"submitted","details":{"dex":"Raydium"}}
{"orderId":"7c3f...","status":"confirmed","details":{"dex":"Raydium","executedPrice":10.29,"txHash":"MOCK_A1B2..."}}
```

### Project structure
```
src/
  server.ts                 # Fastify bootstrap + dependency wiring
  routes/order.route.ts     # POST /api/orders/execute with upgrade logic
  websocket/order.ws.ts     # WebSocket manager + Redis-backed client registry
  queue/bullmq.config.ts    # Queue + QueueEvents configuration
  queue/order.processor.ts  # BullMQ worker (pending→confirmed lifecycle)
  services/dexRouter.ts     # Mock router + quote selection
  services/order.service.ts # PostgreSQL persistence + swap simulation
  utils/sleep.ts            # Latency helper
  db/schema.sql             # Orders table migration
tests/                      # Vitest stubs (router, queue, websocket)
```

### Notes
- All queue failures update both PostgreSQL and WebSocket clients with `failed` status.
- Redis stores the mapping `ws:<orderId> -> connectionId` for observability and future horizontal scaling.
- Detailed console logging traces routing, progress, and retry attempts (via BullMQ events).


"# mock-solana-dex-engine" 
