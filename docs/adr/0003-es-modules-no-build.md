# Ship native ES modules with no build step

The game is plain HTML, CSS and vanilla JS using `<script type="module">`, with no bundler, dependencies or assets. It needs a static server (`python3 -m http.server`) and will not work from `file://`. Pure logic is tested with Node's built-in `node --test`.

Classic scripts would allow double-click opening but lose module boundaries, which matter for isolating language packs.
