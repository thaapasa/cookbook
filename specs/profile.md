# Profile

A page where a logged-in user edits their own name and manages their credentials: the password, the
MCP token, and the integration token.

Users are still added directly to the database. The profile page only changes the user who is logged
in.

## Access

- [x] Only logged-in users can open the profile page.
- [x] The user menu in the header has a link to the profile page.

## Name

- [x] User can change their display name. The name can't be empty.
- [x] The page shows when the account was created.

## Password

- [x] The page shows when the password was last reset.
- [x] User can reset their password. The server generates a random password of 20 letters and
      digits, with a hyphen between each group of 5, and saves it. The page then shows it once, with
      a button that copies it. The user can't choose the password.
- [x] Resetting the password ends the user's other sessions. The current session stays.

## Tokens

- [x] Each user has a personal MCP token and a personal integration token. The integration token is
      for the [integration API](integration-api.md).
- [x] Each kind of token starts with a short prefix that shows the kind.
- [x] For each token, the page shows whether the user has one, when it was generated and its last 4
      characters.
- [x] User can generate each token. The server generates the token and saves it, which replaces the
      old one. The page then shows it once, with a button that copies it.

## Copying

- [x] User can copy a new password or token any number of times. The copy button briefly shows that
      the copy succeeded and then returns to its original state.

## Confirmation

- [x] User must enter their current password to reset the password or to generate a token.
