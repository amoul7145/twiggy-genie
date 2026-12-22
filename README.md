# Twiggy Genie

## Setup
1. `npm install`
2. Create a Neon database and run `db/schema.sql` in its SQL editor.
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL`.
4. `npm run dev`

## Get a test token
    curl -X POST http://localhost:3000/api/eval/token \
      -H "content-type: application/json" \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'

## Status
- [x] Users, tokens, eval token endpoint
- [ ] Dataset, commerce API, MCP server, Genie, evals

## AI usage log
- 22 Dec: Claude suggested the design ideas and wrote the initial setup code.
