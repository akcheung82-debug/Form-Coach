# Form Coach

A phone-camera form checker. It tracks 33 body points, measures each user's limb and torso proportions, then scores every rep out of 100 and gives coaching fixes.

- `index.html`: the app (camera, pose tracking, rep counting, scoring screens)
- `anatomy.js`: draws each lift's card picture (anatomy figure, muscles worked in red, equipment, tracking points). Each lift's pose lives in its `anatomy` block in `exercises.js`.
- `exercises.js`: **every lift lives here.** To add one, copy the hip-thrust block at the bottom, rename it and change the numbers. The comment at the top of the file explains every field and measurement.

The camera only works when the page is served over https (GitHub Pages, Netlify and similar).
