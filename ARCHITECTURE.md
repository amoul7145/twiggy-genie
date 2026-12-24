# Architecture

```mermaid
flowchart LR
  W[Genie web app] --> G[Agent /api/chat]
  G <--> L[Gemini]
  G -- MCP in memory --> M[MCP tools]
  C[Claude, Cursor, Inspector] -- /mcp + Bearer --> M
  M --> D[Commerce logic in lib/]
  R[REST /api] --> D
  D --> P[(Neon Postgres)]
```

## Data model
`users` 1-n `api_tokens`, `cart_items`, `previews`, `orders`. `restaurants` 1-n `dishes`. `cart_items` points to `dishes`.

## Decisions and trade-offs
- **One set of rules.** REST, MCP and Genie all call `lib/`, so guardrails cannot differ between them.
- **Confirmation id in code.** `preview_order` stores a hash of cart, prices and profile. `place_order` uses the id once, within 5 minutes, only if the hash still matches.
- **Genie cannot place orders through the model.** `place_order` is hidden from it. The server calls it only when the user replies "yes" to a preview, twice above ₹2,000.
- **Injected text.** Restaurant descriptions are never selected, so they never reach a model.
- **Diet and allergens** are checked on search, menu, add to cart, preview and order.
- **Stateless MCP.** A new server per request suits serverless hosting.
- **Status from timestamps.** No background timer is needed; the trade-off is a fixed, simulated timeline.
- **Passwords** are hashed with scrypt; only hashes of tokens are stored.

## Next
Geocode addresses, live tracking, preference memory, rate limits on public endpoints.
