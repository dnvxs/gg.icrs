# ICARUS CLO. — V5

This is a static, eight-piece collection and campaign site. It runs with plain HTML, CSS and JavaScript. Fonts, images, and the film are bundled locally. No install, build command, API key or external host is needed.

## Preview

Extract the ZIP and open `index.html`. To test shared links over HTTP, serve this directory with `python -m http.server 8000` and open http://localhost:8000/. Product links are available on a web server. Saved pieces and the unlocked blossom color stay in the current browser when storage is available.

## GitHub Pages

1. Keep a copy of your current version or use a new branch for V5.
2. Upload the extracted contents to the existing Pages publishing folder. Put `index.html` directly in that folder and preserve the subfolders inside `assets/`. Replace the previous index, scripts and stylesheet. Keep any custom domain or site verification files already there.
3. For a fresh Pages setup, choose **Settings → Pages → Deploy from a branch**, select the branch that contains these files and the appropriate publishing folder, then save.
4. Once online, open a piece, use the chain button and try the copied link in a new tab.

## Features

- On Ascent, hover over the back for a pink spotlight. Click or tap it for the full Blossom reveal. Use Flip for the front view. The name opens the product.
- Switch featured pieces with arrows or horizontal swipes. Use a heart to save a piece. The top heart opens the saved list.
- Filter the collection, resize the grid, and use the curved arrow or a swipe to change the view. Open a piece to zoom and pan across the artwork. Escape closes the viewer.
- The lookbook shows four AI-generated styling concepts. Models, drape, and fine print are illustrative. Use the front and back mockups for design review.
- The Axis slider compares black and white. Switch between Classic and Script lettering.
- The campaign clip loops on mute when visible. Full film opens video controls with sound. Autoplay and ambient animation are disabled for reduced-motion visitors.

## Files

- `collection.js` holds the product names, imagery, group and drop assignments. Keep IDs stable for saved pieces and shared URLs.
- `script.js` manages interaction, product links, local storage, comparison and playback.
- `atmosphere.js` controls the animated background, navigation, grain mask and scroll effects.
- `styles.css` contains the responsive layouts. The two font licenses are in `assets/fonts/`.

This is a product showcase. No checkout, stock management or payment service is connected.
