import { beforeEach, describe, expect, it } from 'vitest';

import { RecipeInput, recipePageSize } from '../../shared/recipe.ts';
import { sql } from '../db.ts';
import { addRecipe, createUser, resetDatabase } from '../test/db.ts';
import {
  addNote,
  type Author,
  deleteNote,
  deleteRecipe,
  getIngredients,
  getRecipe,
  getSharedRecipe,
  getShareToken,
  listIngredientNames,
  listRecipes,
  listTags,
  setPhotoIllustration,
  setPhotoPath,
  shareRecipe,
  unshareRecipe,
  updateNote,
  updateRecipe,
} from './repository.ts';

const missingId = '00000000-0000-7000-8000-000000000000';

let author: Author;

beforeEach(async () => {
  await resetDatabase();
  author = { userId: await createUser('cook'), source: 'app' };
});

async function revisions(recipeId: string) {
  return sql<{ source: string; note: string | null; snapshot: { title: string } }[]>`
    SELECT source, note, snapshot FROM revisions WHERE recipe_id = ${recipeId} ORDER BY id
  `;
}

describe('createRecipe and getRecipe', () => {
  it('stores the full content of a recipe', async () => {
    const id = await addRecipe(author, {
      title: 'Mustikkapiirakka',
      description: 'Kesän paras piirakka.',
      servings: '1 pelti',
      activeMinutes: 30,
      totalMinutes: 75,
      source: 'https://example.com/piirakka',
      tags: ['leivonnainen', 'jälkiruoka'],
      ingredientGroups: [
        {
          name: 'Pohja',
          ingredients: [
            { amount: '200 g', name: 'voi', note: 'huoneenlämpöinen' },
            { amount: '2 dl', name: 'sokeri' },
          ],
        },
        { name: 'Täyte', ingredients: [{ amount: '500 g', name: 'mustikka' }] },
      ],
      stepGroups: [{ name: null, steps: ['Sekoita pohja.', 'Lisää täyte.', 'Paista.'] }],
    });

    expect(await getRecipe(id)).toEqual({
      id,
      title: 'Mustikkapiirakka',
      description: 'Kesän paras piirakka.',
      servings: '1 pelti',
      activeMinutes: 30,
      totalMinutes: 75,
      source: 'https://example.com/piirakka',
      photo: null,
      tags: ['jälkiruoka', 'leivonnainen'],
      ingredientGroups: [
        {
          name: 'Pohja',
          ingredients: [
            { amount: '200 g', name: 'voi', note: 'huoneenlämpöinen' },
            { amount: '2 dl', name: 'sokeri', note: null },
          ],
        },
        {
          name: 'Täyte',
          ingredients: [{ amount: '500 g', name: 'mustikka', note: null }],
        },
      ],
      stepGroups: [{ name: null, steps: ['Sekoita pohja.', 'Lisää täyte.', 'Paista.'] }],
      notes: [],
      version: 1,
      untested: false,
    });
  });

  it('stores a recipe with only a title', async () => {
    const id = await addRecipe(author, { title: 'Vesi' });
    expect(await getRecipe(id)).toMatchObject({
      title: 'Vesi',
      description: null,
      tags: [],
      ingredientGroups: [],
      stepGroups: [],
    });
  });

  it('stores a tag once even when it repeats', async () => {
    const id = await addRecipe(author, { title: 'Pulla', tags: ['leivonnainen', 'leivonnainen'] });
    expect((await getRecipe(id))?.tags).toEqual(['leivonnainen']);
  });

  it('adds the first revision', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    expect(await revisions(id)).toMatchObject([
      { source: 'app', note: null, snapshot: { title: 'Pulla' } },
    ]);
  });

  it('returns null for a missing recipe', async () => {
    expect(await getRecipe(missingId)).toBeNull();
  });
});

describe('updateRecipe', () => {
  it('replaces the content and adds a revision', async () => {
    const id = await addRecipe(author, {
      title: 'Pulla',
      tags: ['leivonnainen'],
      ingredientGroups: [{ name: null, ingredients: [{ name: 'vehnäjauho' }] }],
      stepGroups: [{ name: null, steps: ['Leivo.'] }],
    });

    const updated = await updateRecipe(
      id,
      RecipeInput.parse({
        title: 'Korvapuusti',
        tags: ['pulla'],
        ingredientGroups: [{ name: null, ingredients: [{ name: 'kaneli' }] }],
      }),
      { userId: author.userId, source: 'mcp' },
      'Kanelia lisää',
    );

    expect(updated).toBe(2);
    expect(await getRecipe(id)).toMatchObject({
      title: 'Korvapuusti',
      tags: ['pulla'],
      ingredientGroups: [{ name: null, ingredients: [{ name: 'kaneli' }] }],
      stepGroups: [],
    });
    expect(await revisions(id)).toMatchObject([
      { source: 'app', note: null, snapshot: { title: 'Pulla' } },
      { source: 'mcp', note: 'Kanelia lisää', snapshot: { title: 'Korvapuusti' } },
    ]);
  });

  it('sets and clears the untested mark, and keeps it when the input leaves it out', async () => {
    const id = await addRecipe(author, { title: 'Pulla', untested: true });
    expect(await getRecipe(id)).toMatchObject({ untested: true });
    expect((await listRecipes({ tags: [] })).recipes).toMatchObject([{ untested: true }]);

    await updateRecipe(id, RecipeInput.parse({ title: 'Korvapuusti' }), author);
    expect(await getRecipe(id)).toMatchObject({ title: 'Korvapuusti', untested: true });

    await updateRecipe(id, RecipeInput.parse({ title: 'Korvapuusti', untested: false }), author);
    expect(await getRecipe(id)).toMatchObject({ untested: false });

    // Each revision stores the mark that the recipe had after the save.
    const snapshots = await sql<{ snapshot: { untested: boolean } }[]>`
      SELECT snapshot FROM revisions WHERE recipe_id = ${id} ORDER BY id
    `;
    expect(snapshots.map((r) => r.snapshot.untested)).toEqual([true, true, false]);
  });

  it('returns not-found for a missing recipe', async () => {
    expect(await updateRecipe(missingId, RecipeInput.parse({ title: 'X' }), author)).toBe(
      'not-found',
    );
  });

  it('accepts the current version', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    const { version } = (await getRecipe(id))!;

    const updated = await updateRecipe(
      id,
      RecipeInput.parse({ title: 'B' }),
      author,
      null,
      version,
    );

    expect(updated).toBe(version + 1);
    expect(await getRecipe(id)).toMatchObject({ title: 'B', version: version + 1 });
  });

  it('refuses an old version and changes nothing', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    const { version } = (await getRecipe(id))!;
    await addNote(id, author.userId, 'Hyvää');

    const updated = await updateRecipe(
      id,
      RecipeInput.parse({ title: 'B' }),
      author,
      null,
      version,
    );

    expect(updated).toBe('conflict');
    expect(await getRecipe(id)).toMatchObject({ title: 'Pulla', version: version + 1 });
    expect(await revisions(id)).toHaveLength(1);
  });
});

describe('recipe version', () => {
  it('goes up on every change to the recipe, its photo and its notes', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    const added = (await addNote(id, author.userId, 'Hyvää'))!;
    const versions = [
      added.version,
      await updateNote(id, added.note.id, 'Tosi hyvää'),
      await deleteNote(id, added.note.id),
      (await setPhotoPath(id, 'a.webp'))?.version,
      await setPhotoIllustration(id, true),
      await updateRecipe(id, RecipeInput.parse({ title: 'B' }), author),
    ];

    expect(versions).toEqual([2, 3, 4, 5, 6, 7]);
    expect((await getRecipe(id))?.version).toBe(7);
  });
});

describe('deleteRecipe', () => {
  it('deletes the recipe with its content, notes and revisions', async () => {
    const id = await addRecipe(author, {
      title: 'Pulla',
      tags: ['leivonnainen'],
      ingredientGroups: [{ ingredients: [{ name: 'maito' }] }],
      stepGroups: [{ steps: ['Leivo.'] }],
    });
    await addNote(id, author.userId, 'Hyvää');
    await setPhotoPath(id, 'a.webp');

    expect(await deleteRecipe(id)).toBe('a.webp');
    expect(await getRecipe(id)).toBeNull();
    const [counts] = await sql<Record<string, string>[]>`
      SELECT
        (SELECT count(*) FROM ingredients) AS ingredients,
        (SELECT count(*) FROM steps) AS steps,
        (SELECT count(*) FROM notes) AS notes,
        (SELECT count(*) FROM revisions) AS revisions
    `;
    expect(counts).toEqual({ ingredients: '0', steps: '0', notes: '0', revisions: '0' });
    expect(await listTags()).toEqual([]);
  });

  it('returns null for a recipe without a photo', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    expect(await deleteRecipe(id)).toBeNull();
  });

  it('returns undefined for a missing recipe', async () => {
    expect(await deleteRecipe(missingId)).toBeUndefined();
  });
});

describe('sharing', () => {
  it('shares a recipe and finds it by the token', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    expect(await getShareToken(id)).toBeNull();

    expect(await shareRecipe(id, 'token-a')).toBe('token-a');
    expect(await getShareToken(id)).toBe('token-a');
    expect(await getSharedRecipe('token-a')).toMatchObject({ id, title: 'Pulla' });
  });

  it('keeps the token when the recipe is shared again', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    await shareRecipe(id, 'token-a');
    expect(await shareRecipe(id, 'token-b')).toBe('token-a');
    expect(await getSharedRecipe('token-b')).toBeNull();
  });

  it('ends the share, and a new share gets a new token', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    await shareRecipe(id, 'token-a');
    expect(await unshareRecipe(id)).toBe(true);
    expect(await getShareToken(id)).toBeNull();
    expect(await getSharedRecipe('token-a')).toBeNull();

    expect(await shareRecipe(id, 'token-b')).toBe('token-b');
  });

  it('does not change the version of the recipe', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    await shareRecipe(id, 'token-a');
    await unshareRecipe(id);
    expect(await getRecipe(id)).toMatchObject({ version: 1 });
  });

  it('ends the link when the recipe is deleted', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });
    await shareRecipe(id, 'token-a');
    await deleteRecipe(id);
    expect(await getSharedRecipe('token-a')).toBeNull();
  });

  it('reports a missing recipe', async () => {
    expect(await getShareToken(missingId)).toBeUndefined();
    expect(await shareRecipe(missingId, 'token-a')).toBeNull();
    expect(await unshareRecipe(missingId)).toBe(false);
  });
});

describe('listRecipes', () => {
  beforeEach(async () => {
    await addRecipe(author, {
      title: 'Mustikkapiirakka',
      tags: ['jälkiruoka', 'leivonnainen'],
      ingredientGroups: [{ name: null, ingredients: [{ name: 'mustikka' }, { name: 'voi' }] }],
    });
    await addRecipe(author, {
      title: 'Lohikeitto',
      tags: ['keitto'],
      ingredientGroups: [
        { name: null, ingredients: [{ name: 'lohi' }, { name: 'peruna' }, { name: 'kalaliemi' }] },
      ],
    });
    await addRecipe(author, {
      title: 'Kaneliässät',
      tags: ['leivonnainen'],
      description: 'Rapeita pikkuleipiä voista.',
      stepGroups: [
        { name: null, steps: ['Paista uunissa leivinpaperilla.', 'Tarjoa mustikkakeiton kanssa.'] },
      ],
    });
  });

  async function titles(opts: { q?: string; tags?: string[] }) {
    const list = await listRecipes({ q: opts.q, tags: opts.tags ?? [], page: 1 });
    return list.recipes.map((r) => r.title);
  }

  it('lists all recipes by title', async () => {
    expect(await titles({})).toEqual(['Kaneliässät', 'Lohikeitto', 'Mustikkapiirakka']);
  });

  it('finds recipes by a word prefix in the title', async () => {
    expect(await titles({ q: 'lohi' })).toEqual(['Lohikeitto']);
  });

  it('finds recipes by ingredient', async () => {
    expect(await titles({ q: 'peruna' })).toEqual(['Lohikeitto']);
  });

  it('finds recipes by tag name', async () => {
    expect(await titles({ q: 'keitto' })).toEqual(['Lohikeitto']);
  });

  it('finds recipes by a word in the steps', async () => {
    expect(await titles({ q: 'uunissa' })).toEqual(['Kaneliässät']);
  });

  it('finds recipes by a word in the description', async () => {
    expect(await titles({ q: 'pikkuleipä' })).toEqual(['Kaneliässät']);
  });

  it('finds recipes by a part of a compound word', async () => {
    expect(await titles({ q: 'liemi' })).toEqual(['Lohikeitto']);
    expect(await titles({ q: 'paperi' })).toEqual(['Kaneliässät']);
  });

  it('requires every word to match, in any field', async () => {
    expect(await titles({ q: 'lohi peruna' })).toEqual(['Lohikeitto']);
    expect(await titles({ q: 'lohi mustikka' })).toEqual([]);
  });

  it('ranks title matches above matches in the steps', async () => {
    expect(await titles({ q: 'mustikka' })).toEqual(['Mustikkapiirakka', 'Kaneliässät']);
  });

  it('finds recipes by a part of the title', async () => {
    expect(await titles({ q: 'piirak' })).toEqual(['Mustikkapiirakka']);
  });

  it('finds recipes with a typo in the title', async () => {
    expect(await titles({ q: 'lohikeito' })).toEqual(['Lohikeitto']);
  });

  it('returns nothing when no recipe matches', async () => {
    expect(await titles({ q: 'pizza' })).toEqual([]);
  });

  it('filters by tags, requiring all of them', async () => {
    expect(await titles({ tags: ['leivonnainen'] })).toEqual(['Kaneliässät', 'Mustikkapiirakka']);
    expect(await titles({ tags: ['leivonnainen', 'jälkiruoka'] })).toEqual(['Mustikkapiirakka']);
  });

  it('filters by a tag that repeats', async () => {
    expect(await titles({ tags: ['jälkiruoka', 'jälkiruoka'] })).toEqual(['Mustikkapiirakka']);
  });

  it('returns the tags of each recipe', async () => {
    const list = await listRecipes({ q: 'mustikka', tags: [], page: 1 });
    expect(list.recipes[0].tags).toEqual(['jälkiruoka', 'leivonnainen']);
  });

  it('paginates the results', async () => {
    for (let i = 0; i < recipePageSize; i++) {
      await addRecipe(author, { title: `Testi ${String(i).padStart(2, '0')}` });
    }
    const first = await listRecipes({ tags: [], page: 1 });
    const second = await listRecipes({ tags: [], page: 2 });

    expect(first.total).toBe(recipePageSize + 3);
    expect(first.recipes).toHaveLength(recipePageSize);
    expect(second.recipes.map((r) => r.title)).toEqual(['Testi 09', 'Testi 10', 'Testi 11']);
  });

  it('lists all results without a page', async () => {
    for (let i = 0; i < recipePageSize; i++) {
      await addRecipe(author, { title: `Testi ${String(i).padStart(2, '0')}` });
    }
    const list = await listRecipes({ tags: [] });

    expect(list.total).toBe(recipePageSize + 3);
    expect(list.recipes).toHaveLength(recipePageSize + 3);
    expect(list.page).toBeUndefined();
  });
});

describe('listTags', () => {
  it('counts the recipes for each tag, most used first', async () => {
    await addRecipe(author, { title: 'A', tags: ['keitto', 'arki'] });
    await addRecipe(author, { title: 'B', tags: ['arki'] });
    expect(await listTags()).toEqual([
      { name: 'arki', count: 2 },
      { name: 'keitto', count: 1 },
    ]);
  });

  it('leaves out tags that are no longer used', async () => {
    const id = await addRecipe(author, { title: 'A', tags: ['keitto'] });
    await updateRecipe(id, RecipeInput.parse({ title: 'A', tags: [] }), author);
    expect(await listTags()).toEqual([]);
  });
});

describe('listIngredientNames', () => {
  beforeEach(async () => {
    await addRecipe(author, {
      title: 'Pulla',
      ingredientGroups: [
        { name: 'Taikina', ingredients: [{ name: 'maito' }, { name: 'vehnäjauho' }] },
        { name: 'Pinnalle', ingredients: [{ name: 'maito' }] },
      ],
    });
    await addRecipe(author, {
      title: 'Lettu',
      ingredientGroups: [{ ingredients: [{ name: 'maito' }, { name: 'kananmuna' }] }],
    });
  });

  it('counts the recipes for each name', async () => {
    expect(await listIngredientNames()).toEqual([
      { name: 'kananmuna', count: 1 },
      { name: 'maito', count: 2 },
      { name: 'vehnäjauho', count: 1 },
    ]);
  });

  it('filters by a part of the name', async () => {
    expect(await listIngredientNames('JAUHO')).toEqual([{ name: 'vehnäjauho', count: 1 }]);
  });
});

describe('getIngredients', () => {
  it('returns the ingredients of the recipes in the given order', async () => {
    const pulla = await addRecipe(author, {
      title: 'Pulla',
      servings: '30 kpl',
      ingredientGroups: [
        { name: 'Taikina', ingredients: [{ amount: '5 dl', name: 'maito' }] },
        { name: 'Pinnalle', ingredients: [{ name: 'raesokeri', note: 'karkea' }] },
      ],
    });
    const lettu = await addRecipe(author, { title: 'Lettu' });

    expect(await getIngredients([lettu, missingId, pulla, lettu])).toEqual([
      { id: lettu, title: 'Lettu', servings: null, ingredientGroups: [] },
      {
        id: pulla,
        title: 'Pulla',
        servings: '30 kpl',
        ingredientGroups: [
          { name: 'Taikina', ingredients: [{ amount: '5 dl', name: 'maito', note: null }] },
          {
            name: 'Pinnalle',
            ingredients: [{ amount: null, name: 'raesokeri', note: 'karkea' }],
          },
        ],
      },
    ]);
  });
});

describe('notes', () => {
  let recipeId: string;

  beforeEach(async () => {
    recipeId = await addRecipe(author, { title: 'Pulla' });
  });

  it('adds notes with the author name, newest first', async () => {
    const first = await addNote(recipeId, author.userId, 'Liian makeaa.');
    const second = await addNote(recipeId, author.userId, 'Parempi vähemmällä sokerilla.');

    expect(first?.note).toMatchObject({ authorName: 'cook display', text: 'Liian makeaa.' });
    expect((await getRecipe(recipeId))?.notes.map((n) => n.id)).toEqual([
      second?.note.id,
      first?.note.id,
    ]);
  });

  it('does not add a note to a missing recipe', async () => {
    expect(await addNote(missingId, author.userId, 'Hmm')).toBeNull();
  });

  it('updates and deletes a note', async () => {
    const { note } = (await addNote(recipeId, author.userId, 'Vanha'))!;

    expect(await updateNote(recipeId, note.id, 'Uusi')).toEqual(expect.any(Number));
    expect((await getRecipe(recipeId))?.notes).toMatchObject([{ text: 'Uusi' }]);

    expect(await deleteNote(recipeId, note.id)).toEqual(expect.any(Number));
    expect((await getRecipe(recipeId))?.notes).toEqual([]);
  });

  it('does not change a note through another recipe', async () => {
    const { note } = (await addNote(recipeId, author.userId, 'Vanha'))!;
    const otherId = await addRecipe(author, { title: 'Toinen' });

    expect(await updateNote(otherId, note.id, 'Uusi')).toBeNull();
    expect(await deleteNote(otherId, note.id)).toBeNull();
    expect((await getRecipe(recipeId))?.notes).toMatchObject([{ text: 'Vanha' }]);
  });

  it('does not add revisions', async () => {
    const before = await revisions(recipeId);
    const { note } = (await addNote(recipeId, author.userId, 'Vanha'))!;
    await updateNote(recipeId, note.id, 'Uusi');
    await deleteNote(recipeId, note.id);

    expect(await revisions(recipeId)).toEqual(before);
  });
});

describe('setPhotoPath', () => {
  it('returns the previous path and sets the photo URL', async () => {
    const id = await addRecipe(author, { title: 'Pulla' });

    expect(await setPhotoPath(id, 'a.webp')).toMatchObject({ previous: null });
    expect(await setPhotoPath(id, 'b.webp')).toMatchObject({ previous: 'a.webp' });
    expect((await getRecipe(id))?.photo).toEqual({
      url: '/images/b.webp',
      sizes: [
        { size: 256, url: '/images/b.s256.webp' },
        { size: 768, url: '/images/b.s768.webp' },
      ],
      illustration: false,
    });
  });

  it('returns undefined for a missing recipe', async () => {
    expect(await setPhotoPath(missingId, 'a.webp')).toBeUndefined();
  });
});
