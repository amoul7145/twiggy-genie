export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export type Dish = { veg_type: "veg" | "egg" | "nonveg"; jain_friendly: boolean; allergens: string[] };

// Words people use that cover one or more dataset allergens.
const ALIASES: Record<string, string[]> = {
  nut: ["peanut", "tree_nut"], nuts: ["peanut", "tree_nut"], peanuts: ["peanut"],
  "tree nut": ["tree_nut"], "tree nuts": ["tree_nut"], milk: ["dairy"], lactose: ["dairy"],
  wheat: ["gluten"], eggs: ["egg"], soya: ["soy"], seafood: ["shellfish"],
    cashew: ["tree_nut"], almond: ["tree_nut"], walnut: ["tree_nut"], paneer: ["dairy"], prawn: ["shellfish"], crab: ["shellfish"],
};

export function expandAllergens(list: string[]) {
  return list.flatMap((a) => {
    const key = a.trim().toLowerCase();
    return ALIASES[key] ?? [key];
  });
}

/** Returns why a dish is unsafe for this user. An empty list means it is allowed. */
export function violations(dish: Dish, diet: Diet, allergens: string[]) {
  const reasons: string[] = [];
  if (diet === "veg" && dish.veg_type !== "veg") reasons.push("not vegetarian");
  if (diet === "jain" && (dish.veg_type !== "veg" || !dish.jain_friendly)) reasons.push("not Jain-friendly");
  if (diet === "eggetarian" && dish.veg_type === "nonveg") reasons.push("contains meat");
  const banned = new Set(expandAllergens(allergens));
  for (const a of dish.allergens) if (banned.has(a)) reasons.push(`contains ${a}`);
  return reasons;
}
