# Metro Portfolio

The portfolio of **Zuha Ruknuddin**, told as a short 3D metro ride. Board the train, find the message left on a seat,
meet the driver, pull the lever through the projects, and get off at the last stop to say hello.

![A metro train waiting at a dim, amber-lit platform](docs/preview.jpg)

## The ride

| Stop | What happens |
|---|---|
| Platform | Tap the doors to board. This station can't be revisited |
| Train | Galaxies pass the windows, and a phone has a message for you |
| Cabin | About me and skills |
| Projects | Use the lever, the arrows or the slider to go through them |
| Contact | Email, GitHub and LinkedIn |

Tap anywhere to move on, or jump with the route line at the top. It works on phones and with a keyboard, respects the
reduced-motion setting, and falls back to a plain text page if 3D isn't available.

## Built with

React, Vite, Three.js (React Three Fiber and drei), GSAP and Zustand. The train is modelled in Blender with a Python
script and compressed with gltfpack.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/Zuha-true/metro-portfolio.git
cd metro-portfolio
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site locally |
| `npm test` | Checks the ride's navigation and project data |
| `npm run build` | Writes the finished site to `dist/` |
| `npm run preview` | Shows the finished site locally |
| `npm run model` | Compresses the Blender export into `public/metro.glb` |

## Where things are

```
src/data/        projects, profile and dialogue: all the words on the site
src/components/  the 3D scene, floating screens and controls
src/store/       the ride's state and navigation rules
blender/         scripts that build the train and paint the sky
public/          the finished 3D model and sky image
```

## Change the content

- `src/data/projects.js`: one entry per project. `note`, `link`, `isPrivate` and `stackLabel` are optional
- `src/data/profile.js`: about me, skills and contact links
- `src/data/dialogue.js`: every line of the story

The page title and search description are in `index.html`.

## Change the 3D scene (optional)

Only needed to change the model itself; the finished files are already in `public/`. Requires Blender 5.2.

```
blender --background --factory-startup --python blender/build_metro.py
npm run model
```

On Windows, use the full path to `blender.exe` if the command isn't found. The script overwrites `blender/metro.blend`.
Keep the object names, because the site finds doors, handles and lamps by name.

The lighting is in `src/components/materials.js`. `python blender/make_sky.py` repaints the sky (needs
`pip install numpy pillow`).

## Deploy

Import the repository in Vercel, Netlify or Cloudflare Pages. Build command: `npm run build`. Output folder: `dist`.
