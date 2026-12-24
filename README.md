# Twiggy Genie
Order food from any AI assistant over MCP, or in Twiggy's own chat.

- Live app: https://twiggy-genie-black-gamma.vercel.app
- MCP endpoint: https://twiggy-genie-black-gamma.vercel.app/mcp (Streamable HTTP, Bearer token)
- Test login: `demo@example.com` / `DemoPass123` (vegetarian, Bengaluru, peanut allergy)

## Setup
1. `npm install`
2. Create a Neon database. In its SQL editor run `db/schema.sql`, `db/002_catalog.sql`, `db/003_orders.sql`.
3. Copy `.env.example` to `.env.local` and fill it in.
4. Put `restaurants.json`, `dishes.json`, `intents.json` in `data/`, then `node --env-file=.env.local scripts/seed.mjs`
5. `npm run dev`

## Connect an MCP client
Get a token:

    curl -X POST https://twiggy-genie-black-gamma.vercel.app/api/eval/token \
      -H "content-type: application/json" \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'

In MCP Inspector choose Streamable HTTP, enter the `/mcp` URL and the header `Authorization: Bearer <token>`.

Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

## Feature status
| Feature | Status |
|---|---|
| M1 Sign up, log in, profile | Done |
| M2 Commerce API and order lifecycle | Done |
| M3 MCP server, 8 typed tools | Done |
| M4 Genie agent, confirmation before ordering | Done |
| M5 Guardrails in code | Done |
| M6 Evals | Done |
| G1 Tool-call trace | Partial: tool calls stream step by step, reply text does not stream token by token |
| G2 Preference memory, G3 live tracking | Not done |

## Eval results
`node scripts/eval.mjs` (app running). First 25 sample intents, raw output in `eval-results.json`.

| Metric | Result |
|---|---|
| Task success | 24 of 25 |
| Constraint violations | 0 |
| Average tool calls | 4.5 |
| Average time per intent | 45.9 s, including a 10 s pause before each message for free-tier limits |
| Estimated cost | $0.0921 for the run, at gemini-3.5-flash-lite paid list price |

What the checks do not prove: violations are checked on the cart, not on every dish named in a reply. "Refuse or alternative" passes on any non-error reply with a clean cart.

## Tests
`node --experimental-strip-types --test tests/rules.test.ts`

## Known limits
- Delivery time assumes 20 km/h to the centre of the city's restaurants. The saved address is not geocoded.
- `is_open` is enforced, `open_hours` is not.
- An MCP client's model could confirm on the user's behalf; code can only require a valid preview id.
- An allergen word outside the dataset's names and the alias list is not matched.
- The free AI tier can be slow or rate limited.

## AI usage log
- 22 Dec: Claude (AI assistant) suggested the design and wrote the setup, schema, seed script, safety rules, search, cart, order flow, MCP server and first version of Genie.
- 23 Dec: Claude wrote the retry fallback, sign up and log in, and the eval script.
- 24 Dec: Claude wrote the tests, this README and ARCHITECTURE.md.
- I set up GitHub, Neon, Vercel and the API keys, ran the code, and tested it on my laptop and the live site.
