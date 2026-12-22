// Run: node --env-file=.env.local scripts/seed.mjs
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const load = async (file) => JSON.parse(await readFile(`data/${file}`, "utf8"));

const restaurants = await load("restaurants.json");
const dishes = await load("dishes.json");

await sql`insert into restaurants
  select * from jsonb_populate_recordset(null::restaurants, ${JSON.stringify(restaurants)}::jsonb)
  on conflict (id) do nothing`;

for (let i = 0; i < dishes.length; i += 500) {
  await sql`insert into dishes
    select * from jsonb_populate_recordset(null::dishes, ${JSON.stringify(dishes.slice(i, i + 500))}::jsonb)
    on conflict (id) do nothing`;
}

const [count] = await sql`select
  (select count(*) from restaurants) as restaurants,
  (select count(*) from dishes) as dishes`;
console.log(count);
