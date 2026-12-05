# Assets

Source files for media that the app ships in a processed form, and images for presenting the project
elsewhere. The browser never loads these files directly.

## App icon

`icon/` has the source SVGs of the app icon: one for light mode and one for dark mode. The favicons
in `src/client/public/` come from these SVGs.

To update the favicons, edit the SVGs and generate the favicon files from them again. Replace the
files in `src/client/public/` with the new ones.

## Social preview images

`social/` has the images that represent the project when someone shares a link to it:

- `keittokirja-github.jpg` is the social preview of the GitHub repository, at 1280 × 640. Upload it
  under the repository's **Settings > Social preview**.
- `keittokirja-linkedin.jpg` is the image of the LinkedIn project, at 1200 × 627.

The source is the "LinkedIn B" frame in the Brilliant canvas `Explorations/LinkedInImage` in
`design/Cookbook/`. To update the images, export that frame as PNG at 2× scale. Then resize it to
each size and save it as JPEG at quality 88. The GitHub version crops the top and the bottom to get
the 2:1 ratio.
