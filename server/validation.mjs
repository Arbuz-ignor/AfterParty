import { z } from "zod"
export const id = z.number().int().positive().max(2147483647)
const name = z.string().trim().min(1).max(100)
export const reference = z.strictObject({
  name,
  description: z.string().trim().max(1000).default(""),
})
const fields = z.strictObject({
  name,
  original: z.string().trim().max(100).default(""),
  summary: z.string().trim().max(600).optional(),
  history: z.string().trim().max(3000).optional(),
  instructions: z.string().trim().min(1).max(3000),
  photo: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(1500)]).default(""),
  country: z.string().trim().max(100).default(""),
  year: z.number().int().min(1).max(new Date().getFullYear()).nullable().default(null),
  alcoholic: z.boolean(),
  glassId: id,
  items: z
    .array(z.strictObject({ ingredientId: id, measure: z.string().trim().min(1).max(80) }))
    .min(1)
    .max(40),
})
export const imported = fields
  .omit({ glassId: true, items: true })
  .extend({
    glass: name,
    items: z
      .array(z.object({ name, measure: z.string().trim().min(1).max(80) }))
      .min(1)
      .max(40),
  })
  .strip()
export const cocktail = fields.refine(
  (value) => new Set(value.items.map((row) => row.ingredientId)).size === value.items.length,
  { message: "Ингредиенты повторяются", path: ["items"] },
)
