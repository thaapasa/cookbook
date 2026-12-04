-- Marks a recipe that nobody has made yet. The recipe list and the recipe page
-- show the mark to logged-in users only.
ALTER TABLE recipes ADD COLUMN untested boolean NOT NULL DEFAULT false;
