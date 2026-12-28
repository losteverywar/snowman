# Snowman Studio

A personal Windows workspace that brings local AI, documents, images and 3D together in one app. Each program is installed separately, and the studio finds it, starts it and stops it.

| Section | Program | Stage |
| --- | --- | --- |
| Foundation: programs, memory, projects, settings | – | 1, built |
| Chat | [Jan](https://github.com/janhq/jan) | 2 |
| Knowledge | [AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) | 3 |
| Image Studio | [InvokeAI](https://github.com/invoke-ai/InvokeAI) | 4 |
| 3D Studio | [Blender](https://github.com/blender/blender) | 5 |
| Workflows between sections | – | 6 |

## Run it

Needs [Node.js](https://nodejs.org/) 22.12 or newer.

```
npm install
npm run dev
```

`npm run package:win` makes a Windows installer in `release/` (run it on Windows). `npm test` runs the tests.

## How it works

- `src/main`: finds, starts and stops programs, reads memory and graphics details, talks to GitHub, saves settings
- `src/renderer`: the interface
- `src/preload`: the only bridge between the two
- `src/shared`: program list, license notes and rules used by both

## Safety rules

- Only the four listed programs can be started, and only while they are approved in Settings.
- GitHub links are read for information. Their code is never downloaded or run.
- API keys are encrypted by the operating system and are never sent back to the interface.
- Stopping a program asks it to close first, so unsaved work is not lost.
