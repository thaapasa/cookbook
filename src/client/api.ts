import { type QueryClient, queryOptions } from '@tanstack/react-query';

import type { LoginRequest, User } from '../shared/auth.ts';
import type { Profile, TokenKind, UpdateProfileRequest } from '../shared/profile.ts';
import type {
  Note,
  NoteInput,
  PhotoFlags,
  Recipe,
  RecipeList,
  SaveRecipeRequest,
  TagCount,
  UpdateRecipeRequest,
} from '../shared/recipe.ts';
import {
  addDays,
  type AddEntryInput,
  type UpdateEntryInput,
  type WeekPlanBounds,
  type WeekPlanChange,
  type WeekPlanEntry,
} from '../shared/week-plan.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers:
      init?.body instanceof FormData
        ? init.headers
        : { 'content-type': 'application/json', ...init?.headers },
  });
  if (!res.ok) throw new ApiError(res.status);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Without `page`, the list has all matching recipes. */
export type RecipeListParams = { q?: string; tags?: string[]; page?: number };

export const recipeListQuery = ({ q, tags = [], page }: RecipeListParams) =>
  queryOptions({
    queryKey: ['recipes', { q, tags, page }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      for (const tag of tags) params.append('tag', tag);
      if (page) params.set('page', String(page));
      return request<RecipeList>(`/api/app/recipes?${params}`);
    },
  });

export const tagsQuery = queryOptions({
  queryKey: ['tags'],
  queryFn: () => request<TagCount[]>('/api/app/tags'),
});

export const recipeQuery = (id: string) =>
  queryOptions({
    queryKey: ['recipe', id],
    queryFn: () => request<Recipe>(`/api/app/recipes/${id}`),
  });

/** A recipe that someone shared, for anyone with the link. */
export const sharedRecipeQuery = (token: string) =>
  queryOptions({
    queryKey: ['shared', token],
    queryFn: () => request<Recipe>(`/api/app/shared/${token}`),
  });

/** The token of the shared link of a recipe, or null when the recipe isn't shared. */
export const shareTokenQuery = (recipeId: string) =>
  queryOptions({
    queryKey: ['recipe', recipeId, 'share'],
    queryFn: () => request<{ token: string | null }>(`/api/app/recipes/${recipeId}/share`),
  });

/** Shares a recipe, or returns the token of its existing link. */
export function shareRecipe(recipeId: string): Promise<{ token: string }> {
  return request(`/api/app/recipes/${recipeId}/share`, { method: 'POST' });
}

/** Ends the sharing of a recipe. Its link stops working. */
export function unshareRecipe(recipeId: string): Promise<void> {
  return request(`/api/app/recipes/${recipeId}/share`, { method: 'DELETE' });
}

/** The address of the shared link with the token. */
export function sharedRecipeUrl(token: string): string {
  return `${window.location.origin}/shared/${token}`;
}

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: () => request<{ user: User | null }>('/api/app/auth/me'),
});

/**
 * Updates the cache after a login or a logout. Every login and logout must go through it.
 * A logout removes all other cached data, so that no recipes stay in memory without a login.
 */
export function onLoginChange(queryClient: QueryClient, user: User | null): void {
  queryClient.setQueryData(meQuery.queryKey, { user });
  if (!user) queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== meQuery.queryKey[0] });
}

/** The response of a change to a recipe: the new version of the recipe. */
type Versioned = { version: number };

export function addNote(recipeId: string, input: NoteInput): Promise<{ note: Note } & Versioned> {
  return request(`/api/app/recipes/${recipeId}/notes`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateNote(recipeId: string, noteId: string, input: NoteInput): Promise<Versioned> {
  return request(`/api/app/recipes/${recipeId}/notes/${noteId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function deleteNote(recipeId: string, noteId: string): Promise<Versioned> {
  return request(`/api/app/recipes/${recipeId}/notes/${noteId}`, { method: 'DELETE' });
}

export function login(input: LoginRequest): Promise<User> {
  return request<User>('/api/app/auth/login', { method: 'POST', body: JSON.stringify(input) });
}

export function logout(): Promise<void> {
  return request('/api/app/auth/logout', { method: 'POST' });
}

export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: () => request<Profile>('/api/app/profile'),
});

export function updateProfile(input: UpdateProfileRequest): Promise<User> {
  return request<User>('/api/app/profile', { method: 'PATCH', body: JSON.stringify(input) });
}

/** Gives the user a new password and returns it. */
export async function resetPassword(currentPassword: string): Promise<string> {
  const { password } = await request<{ password: string }>('/api/app/profile/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
  return password;
}

/** Gives the user a new token of the kind and returns it. */
export async function generateToken(kind: TokenKind, currentPassword: string): Promise<string> {
  const { token } = await request<{ token: string }>(`/api/app/profile/tokens/${kind}`, {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
  return token;
}

export function createRecipe(input: SaveRecipeRequest): Promise<{ id: string } & Versioned> {
  return request('/api/app/recipes', { method: 'POST', body: JSON.stringify(input) });
}

/** Fails with status 409 if the recipe no longer has the version in `input`. */
export function updateRecipe(recipeId: string, input: UpdateRecipeRequest): Promise<Versioned> {
  return request(`/api/app/recipes/${recipeId}`, { method: 'PUT', body: JSON.stringify(input) });
}

export function deleteRecipe(recipeId: string): Promise<void> {
  return request(`/api/app/recipes/${recipeId}`, { method: 'DELETE' });
}

export function uploadPhoto(
  recipeId: string,
  photo: File,
  illustration: boolean,
): Promise<Versioned> {
  const body = new FormData();
  body.set('photo', photo);
  body.set('illustration', String(illustration));
  return request(`/api/app/recipes/${recipeId}/photo`, { method: 'PUT', body });
}

export function setPhotoFlags(recipeId: string, flags: PhotoFlags): Promise<Versioned> {
  return request(`/api/app/recipes/${recipeId}/photo`, {
    method: 'PATCH',
    body: JSON.stringify(flags),
  });
}

export function deletePhoto(recipeId: string): Promise<Versioned> {
  return request(`/api/app/recipes/${recipeId}/photo`, { method: 'DELETE' });
}

/** Polls the week plan, so that changes by other users show without a reload. */
export const weekPlanPollMs = 20_000;

export const weekPlanQuery = (start: string) =>
  queryOptions({
    queryKey: ['week-plan', start],
    queryFn: () => fetchWeekPlan(start, addDays(start, 6)),
    refetchInterval: weekPlanPollMs,
  });

/** Reads the entries from `from` to `to`, both included. */
export function fetchWeekPlan(from: string, to: string): Promise<WeekPlanEntry[]> {
  return request<WeekPlanEntry[]>(`/api/app/week-plan?from=${from}&to=${to}`);
}

/** The dates of the oldest and the newest entry. A change to any week can move them. */
export const weekPlanBoundsQuery = queryOptions({
  queryKey: ['week-plan', 'bounds'],
  queryFn: () => request<WeekPlanBounds>('/api/app/week-plan/bounds'),
  refetchInterval: weekPlanPollMs,
});

/** The change history of a week. Its key is under the week's, so refreshing the week refreshes it too. */
export const weekPlanChangesQuery = (start: string) =>
  queryOptions({
    queryKey: ['week-plan', start, 'changes'],
    queryFn: () =>
      request<WeekPlanChange[]>(`/api/app/week-plan/changes?from=${start}&to=${addDays(start, 6)}`),
    refetchInterval: weekPlanPollMs,
  });

export function addWeekPlanEntry(input: AddEntryInput): Promise<WeekPlanEntry> {
  return request<WeekPlanEntry>('/api/app/week-plan/entries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateWeekPlanEntry(id: string, input: UpdateEntryInput): Promise<WeekPlanEntry> {
  return request<WeekPlanEntry>(`/api/app/week-plan/entries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function removeWeekPlanEntry(id: string): Promise<void> {
  return request(`/api/app/week-plan/entries/${id}`, { method: 'DELETE' });
}
