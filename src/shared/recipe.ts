import { z } from 'zod';

/** Free text where an empty value is stored as `null`. */
export const OptionalText = z
  .string()
  .trim()
  .nullish()
  .transform((s) => s || null);

const Minutes = z
  .int()
  .min(0)
  .nullish()
  .transform((m) => m ?? null);

// Descriptions that both the input and the output schemas use.
const groupNameInfo =
  'A heading such as "Kastike" when the recipe has several parts. Null when there is only one group.';
const activeMinutesInfo = 'Hands-on time in minutes.';
const totalMinutesInfo = 'Time from start to finish in minutes, including waiting and baking.';

export const IngredientInput = z.object({
  amount: OptionalText.describe(
    'Quantity and unit as text, such as "2 dl" or "1–2". Null when there is no amount, as with "suolaa".',
  ),
  name: z
    .string()
    .trim()
    .min(1)
    .describe(
      'The ingredient alone, such as "sipuli". Reuse a name from list_ingredient_names when one fits, so that shopping lists combine the same ingredient.',
    ),
  note: OptionalText.describe('Preparation or other detail, such as "hienonnettuna".'),
});
export type IngredientInput = z.infer<typeof IngredientInput>;

export const IngredientGroupInput = z.object({
  name: OptionalText.describe(groupNameInfo),
  ingredients: z.array(IngredientInput),
});

export const StepGroupInput = z.object({
  name: OptionalText.describe(groupNameInfo),
  steps: z
    .array(z.string().trim().min(1))
    .describe(
      'One step per item, as plain text. The recipe page numbers the steps across all groups, so leave the numbers out.',
    ),
});

/** The content of a recipe. Revisions store their snapshots in this format. */
export const RecipeInput = z.object({
  title: z.string().trim().min(1),
  description: OptionalText.describe(
    'A short introduction to the dish, shown under the title. Plain text.',
  ),
  servings: OptionalText.describe('Free text, such as "4 annosta" or "1 pelti (24 palaa)".'),
  activeMinutes: Minutes.describe(activeMinutesInfo),
  totalMinutes: Minutes.describe(totalMinutesInfo),
  source: OptionalText.describe(
    'Where the recipe comes from: the page URL for a recipe from the web, which the recipe page shows as a link, or free text such as "Mummon vihko".',
  ),
  tags: z
    .array(z.string().trim().min(1))
    .default([])
    .describe(
      'Such as "kasvis" or "leivonta". Reuse names from list_tags when they fit. New tags are created as needed.',
    ),
  ingredientGroups: z.array(IngredientGroupInput).default([]),
  stepGroups: z.array(StepGroupInput).default([]),
  untested: z
    .boolean()
    .nullish()
    .describe(
      'True if nobody has made the recipe yet. The app marks such a recipe with a ribbon. A new recipe defaults to false. When editing, leave it out or send null to keep the current value.',
    ),
});
export type RecipeInput = z.input<typeof RecipeInput>;
export type RecipeContent = z.output<typeof RecipeInput>;

/** The body of a request that creates or updates a recipe. */
export const SaveRecipeRequest = z.object({
  recipe: RecipeInput,
  revisionNote: OptionalText.describe(
    'Shown in the revision history. For a change, what changed, such as "Lisätty tilliä". For a new recipe, where it came from, such as "Tuotu sivulta k-ruoka.fi".',
  ),
});
export type SaveRecipeRequest = z.input<typeof SaveRecipeRequest>;

export const RecipeVersion = z
  .int()
  .describe('Goes up on every change to the recipe, its photo or its notes.');

/** The body of a request that updates a recipe in the app. */
export const UpdateRecipeRequest = SaveRecipeRequest.extend({
  version: RecipeVersion.describe('The version that the editor loaded.'),
});
export type UpdateRecipeRequest = z.input<typeof UpdateRecipeRequest>;

export const Note = z.object({
  id: z.uuid(),
  authorName: z.string().describe('Display name of the user who wrote the note.'),
  text: z.string(),
  createdAt: z.iso.datetime(),
});
export type Note = z.infer<typeof Note>;

export const NoteInput = z.object({ text: z.string().trim().min(1) });
export type NoteInput = z.infer<typeof NoteInput>;

const Ingredient = z.object({
  amount: z.string().nullable(),
  name: z.string(),
  note: z.string().nullable(),
});

const IngredientGroup = z.object({
  name: z.string().nullable(),
  ingredients: z.array(Ingredient),
});

const StepGroup = z.object({
  name: z.string().nullable(),
  steps: z.array(z.string()),
});

export const Photo = z.object({
  url: z.string().describe('Path of the full photo on the cookbook site.'),
  sizes: z
    .array(
      z.object({
        size: z.int().describe('Length of the short side in pixels.'),
        url: z.string(),
      }),
    )
    .describe('Smaller sizes of the photo, smallest first.'),
  illustration: z
    .boolean()
    .describe('True if the photo shows a similar dish, not this recipe as made.'),
});
export type Photo = z.infer<typeof Photo>;

/** The flags of a saved photo that can change without a new upload. */
export const PhotoFlags = Photo.pick({ illustration: true });
export type PhotoFlags = z.infer<typeof PhotoFlags>;

export const Recipe = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  servings: z.string().nullable(),
  activeMinutes: z.int().nullable().describe(activeMinutesInfo),
  totalMinutes: z.int().nullable().describe(totalMinutesInfo),
  source: z.string().nullable(),
  tags: z.array(z.string()),
  ingredientGroups: z.array(IngredientGroup),
  stepGroups: z.array(StepGroup),
  photo: Photo.nullable().describe('Null if there is no photo.'),
  notes: z.array(Note).describe('Newest first.'),
  version: RecipeVersion,
  untested: z.boolean().describe('True if nobody has made the recipe yet.'),
});
export type Recipe = z.infer<typeof Recipe>;

export const RecipeSummary = Recipe.pick({
  id: true,
  title: true,
  activeMinutes: true,
  totalMinutes: true,
  photo: true,
  tags: true,
  untested: true,
});
export type RecipeSummary = z.infer<typeof RecipeSummary>;

export const recipePageSize = 12;

/** Query parameters of the recipe list. `tag` repeats once per tag. Without `page`, lists all matching recipes. */
export const RecipeListQuery = z.object({
  q: z.string().trim().optional(),
  tag: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((t) => (t === undefined ? [] : [t].flat())),
  page: z.coerce.number().int().min(1).optional(),
});
export type RecipeListQuery = z.input<typeof RecipeListQuery>;

export const RecipeList = z.object({
  recipes: z.array(RecipeSummary),
  total: z.int().describe('Number of matching recipes on all pages.'),
  page: z.int().optional().describe('Missing when the list has all matching recipes.'),
  pageSize: z.int().optional(),
});
export type RecipeList = z.infer<typeof RecipeList>;

export const TagCount = z.object({
  name: z.string(),
  count: z.int().describe('Number of recipes with the tag.'),
});
export type TagCount = z.infer<typeof TagCount>;

export const IngredientNameCount = z.object({
  name: z.string(),
  count: z.int().describe('Number of recipes that use the ingredient.'),
});
export type IngredientNameCount = z.infer<typeof IngredientNameCount>;

/** The ingredients of a recipe, for building a shopping list. */
export const RecipeIngredients = Recipe.pick({
  id: true,
  title: true,
  servings: true,
  ingredientGroups: true,
});
export type RecipeIngredients = z.infer<typeof RecipeIngredients>;
