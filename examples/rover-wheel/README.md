# Rover Wheel Lab

An isolated, interactive OMNI assembly prototype. It is not hooked into
Visual Bay, mission generation, hardware, or a physics engine. It uses the
same Three.js distribution as the existing frontend, with no new dependency
or CDN. All dimensions are illustrative, not a validated design.

From the repository root:

```sh
npm --prefix frontend ci
python examples/rover-wheel/serve.py
```

Open http://127.0.0.1:8096/examples/rover-wheel/ in a WebGL 2 browser.
Drag to orbit; use the slider to separate the wheel; select a bolt in the
canvas or the parts list. The parts list also works with the keyboard or
without WebGL. Returning the slider to 0 restores the installed positions.
Each of the five bolts has an instance ID; they share one parts-list row.

Run the CPU-only data/slider tests with:

```sh
node --test examples/rover-wheel/assembly.test.mjs
```

The next integration step is to drive the fixture from OMNI's assembly
output after human frontend review. Render performance on the RX 6800M
and any vehicle simulation are outside this prototype.
