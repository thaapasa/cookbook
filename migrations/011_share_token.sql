-- The token of the public link of a recipe. Anyone with the link can view the
-- recipe without a login. Null when the recipe isn't shared. The app shows the
-- link again to logged-in users, so the token is stored as is and not hashed.
ALTER TABLE recipes ADD COLUMN share_token text UNIQUE;
