# Brilliant design

This folder is a [Brilliant](https://brilliant.design) project. To edit it, open the folder in the
Brilliant app. Each `.bl` file is one canvas. Edit the canvases in the app, not as text, because the
app overwrites the files.

## Fonts

Before you open the project, install the font files in `design/fonts/` on your Mac. If you don't,
Brilliant downloads Figtree and Bricolage Grotesque from Google Fonts itself and draws all text at
the regular weight.

## Structure

- `Styles/default.ds`: the theme. It holds the design tokens for the light and dark modes.
- `Components/`: the master components. Each canvas matches a folder in `src/client`:
  - `icons` holds the icons in `src/client/components/icons.tsx`.
  - `components`, `editor` and `week` hold the components in the folders of the same name.
    `components` also holds `BackLink` from `src/client/back.tsx`. The exception is
    `UntestedRibbon`, whose master is drawn inside `RecipeCard` in `pages.bl`.
  - `pages` holds the components that a page file in `src/client/pages` defines for itself.
  - `Primitives` holds the buttons, chips and other parts that have no React component. The app
    repeats their Tailwind classes instead.
- `Screens/`: one canvas per page component in `src/client/pages`. Each screen is a master
  component. Its dark version and its other states are instances of it, so they stay in sync with
  the light version. A page with a phone layout has a second master, 390 wide, named
  `<Page> · phone`.
- `Assets/photos/`: sample recipe photos, generated with an image model for the design.
- `Explorations/`: design explorations, such as the alternatives for the untested mark. They are
  not kept in sync with the code and aren't a source for it.

## Sample photos

The photos in `Assets/photos/` are generated with an image model. Generate new ones in one of the
three styles below, and vary the styles so that a screen shows a mix of all three. Each style is a
prompt suffix that follows a short description of the dish.

- **Golden:** "Professional food photography for a cookbook, warm golden late-afternoon sunlight
  streaming from the side, bright and inviting, rich warm colors, soft long shadows, light oak
  table, linen napkin, shallow depth of field, appetizing, no text, no people."
- **Airy:** "Bright airy professional food photography, high-key, warm white balance, soft diffused
  light from a large window, clean light background, vibrant natural colors, crisp detail, magazine
  editorial style, no text, no people."
- **Rustic:** "Appetizing editorial food photograph, warm cozy kitchen light, glowing highlights,
  saturated warm tones, rustic wooden table with a few of the dish's own fresh ingredients around
  it, three-quarter angle, shallow depth of field, no text, no people."

Generate the photos at 1024 × 768. Then save them as 800 × 600 JPEG files at quality 82, which keeps
each file under 100 KB. Name the file after the dish and the style, such as
`lohikeitto-golden.jpg`. To replace a photo, save it under a new name. Brilliant caches images by
path, so a new file under an old name keeps showing the old image.

Leave some recipes without a photo, so the screens also show the placeholder.

## Keeping the design and the code in sync

The design follows the code by name:

- The token `color.X` is the CSS variable `--color-X` in `src/client/styles.css`, with the same light
  and dark values. The token `space.N` is the Tailwind spacing step `N`, so `space.2-5` is `p-2.5`.
- A master component has the same name as its React component. Its variant axes match the props or
  the states that change how it looks, such as `RecipePhoto` with `kind` photo, illustration, or
  placeholder.
- The sample texts are the Finnish texts in `src/client/locales/fi.ts`.

When you change a color, a component, or a page in the code, change the design to match, and the
other way round.
