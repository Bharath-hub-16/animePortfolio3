# B Bharath — portfolio

A single-page portfolio made with Vite, HTML, CSS, JavaScript, GSAP, ScrollTrigger and Lenis. It follows the [Multi Agent Portfolio guide](https://striped-carriage-b4a.notion.site/Multi-Agent-Portfolio-43ca8b9a2ac6806f8e9fcb7c8954ce63?pvs=143). The animation uses 101 page elements and up to 22 local, simulated cursors. It needs no remote AI service, API keys or backend.

## Run locally

Use Node.js 22.12 or newer. Open a terminal in this folder.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Assets are self-hosted. Use an HTTP server because the project uses ES modules.

## Watch the build

- Scroll through each section or press **F** to toggle automatic scrolling. Opening the site with `?film` starts this mode from the top.
- Press **Escape** or scroll manually to leave film mode. The Building or Live button also toggles it.
- Use **1×** to cycle through 1.5×, 2×, 0.5× and 1×. Either replay button restarts the build.
- Drag the comparison handle, tap the screen or use the arrow, Home and End keys while the slider is focused.
- Open project cards to see implementation details. The memory game and rule-based chat are local browser previews created for this site. They do not connect to a server.
- With reduced motion enabled, content appears immediately. Auto-scroll, animated cursors and replay are disabled.

## Verify and deploy

```sh
npm run build
npm test
npm run preview
```

The Playwright suite uses installed Google Chrome. It starts a preview on 127.0.0.1 port 4173 if one is not running. Build before testing. The suite checks the animation, navigation, replay, motion preferences, project previews, touch controls, contact destinations and downloaded PDF bytes. It does not send messages, call phone numbers or authenticate to external services.

Publish the **contents of dist** together on a static web host. The Vite configuration uses relative asset paths for subdirectory deployments. The output includes the résumé and contact details. Review them before public deployment.

## Editing

- `index.html` holds the résumé text, anchors, app mockups and project templates. If you add or remove `data-build` elements, the progress total changes automatically. The tests assert the template's original 101 layers.
- `src/style.css` contains the font definitions, colour palette, layouts and breakpoints.
- `src/build.js` schedules the agents, their selection boxes and text, count and image reveals. `src/main.js` coordinates animation time, navigation and smooth scrolling.
- `src/portrait.js` creates the pencil pass and paints the illustration on canvas. The portrait is a transparent WebP generated from the supplied photo. See [portrait notes](PORTRAIT.md).
- `src/projects.js` contains filters, project dialogs, the comparison, chat rules and memory preview.
- Replace `public/my_resume.pdf` with an updated résumé and edit the surrounding copy separately. `public/THIRD-PARTY.txt` includes the font and Lenis notices.

## Source boundaries

The personal details, dates, credentials, metrics and URLs come from the supplied résumé. The Journey section shows training and education. The three project screens are HTML illustrations of the described functionality. The technical steps in About describe the workflow represented by the projects.

The original Airbnb deployment returned HTTP 503 during verification. The original Simon Says URL redirected to Vercel sign-in. Both URLs remain in the respective project dialogs and can be updated there if permanent public URLs become available. The LinkedIn profile URL comes directly from the document. LinkedIn declined automated access to it.
