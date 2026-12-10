# Ahmed Khamis · portfolio

My portfolio is a space station parked 420 km above Egypt. Each module is a project you can try in 3D; the solar arrays hold my skills, the comms dish is the contact point and the cupola looks down to Hamburg. A plain text version of everything sits below the 3D view.

## Run it on your computer

The page loads its project files with `fetch`, so it needs a small web server (opening `index.html` directly shows the built-in copy of the projects instead).

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Add or change a project

Every project is one Markdown file in `projects/`, listed in `projects/index.json`:

```
---
title: TwinFloor
status: Hackathon prototype
color: #ffb36b
short: Robot warehouse
module: test-floor
port: truss
skills: Python, FastAPI, WebSockets
crew: Tom Stephan (simulator, scenarios, scoring)
link: Code on GitHub | https://github.com/ahmedk282005/twinfloor
---

One sentence that says what it is.

- A point about it.
- Another point.
```

- Change the text in the file and the page shows it after the next deploy.
- A new project: add its file to `projects/` and its name to `projects/index.json`. It appears in the text version and at the free port straight away. Its own 3D module needs code in `app.js`.

## Credits

- Earth: NASA Blue Marble, Black Marble and Blue Marble clouds (public domain).
- Egypt and its neighbours: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium (CC BY 4.0).
- Stars: HYG Database v4.1 by David Nash (CC BY-SA 4.0).
- three.js r128 (MIT, `vendor/three-LICENSE.txt`); Inter and IBM Plex Mono fonts (SIL Open Font License, `fonts/`).
- TwinFloor was built with Tom Stephan.
