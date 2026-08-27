# aniket khatua — portfolio

A single-page portfolio built around one idea: the same person writes the code
and works the stage. The palette starts emerald and developer-dark, then warms
to brass partway down as the stage lights come up, and every section after that
inherits the change.

Live: _add the deployed URL here_

## What's in it

- **ASCII hero** — a video of me plays behind the type; while the cursor is
  moving, a live ASCII rendering of the same frames blends over it and a trail
  of work images spawns along the path, each tagged with its spawn coordinates.
- **Experience** — a cinematic "window on the work" with a picker; each
  accomplishment swaps the ambient clip behind the frame.
- **Projects drum** — a vertical-axis cylinder of curved project panels
  (`CylinderGeometry` segments with remapped UVs so the full cover reads
  head-on). Clicking un-curves the active panel by growing its radius toward
  infinity, spreads a deterministic Voronoi crack pattern across it, then
  shatters it into extruded shards. Manas Swasthya opens a demo reel; Native
  Voice AI opens its research paper as a page-flipping book.
- **Skills orrery** — six category planets with their skills in orbit; click
  through to a carousel of the logos.
- **Stage gallery** — awards laid out on the z-axis, flown through by scroll,
  with the background tinted by whichever photo is at the lens.
- **Phoenix** — a GLTF model idling on its own skeletal clip. Drag to turn it;
  click and it flies up the page along a Catmull-Rom arc while the smooth-scroll
  runs to the top on the same easing function, so the climb and the page motion
  stay locked together.

## Stack

React 18 · Three.js · GSAP + ScrollTrigger · Lenis · Vite

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # -> dist/
npm run preview  # serve the production build
```

## Structure

| Path | What lives there |
|---|---|
| `src/data/content.js` | All copy, links, project data, skills, gallery captions |
| `src/components/` | One file per section |
| `src/components/drum/` | The projects drum, demo gallery and paper flipbook |
| `src/styles/global.css` | Design tokens and shared styles |
| `public/` | Images, demo videos, paper pages, audio, the GLB model |

Most edits are content, and content lives in one file. Sections that own unusual
styling inject their own CSS rather than adding to `global.css`.

## Notes

- Each 3D section only renders while it is on screen and the tab is focused;
  WebGL contexts are released on unmount.
- Heavy sections are code-split and prefetched once the preloader finishes.
- Reduced-motion is respected throughout, with a static fallback for every
  animated scene.
