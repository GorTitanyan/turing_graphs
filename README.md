# Turing Graphs

A web app for building Turing machines as graphs and running them step by step in the browser.

Live site: https://turing-graphs.vercel.app

You need a free account to use the live site.

![Graph editor](public/editor.png)

*The editor: build a machine from states and transitions.*

![Simulator](public/simulator.png)

*The simulator: run the machine on a tape, step by step.*

## Features

- Sign up and log in with email and password or with Google.
- Build a machine visually: add states, drag them around, and connect them with transitions.
- Edit the tape alphabet and import one of your other graphs into the current one.
- Run the simulator and save test inputs with each graph.
- Set each graph to private, friends only, or public, and browse shared graphs in the gallery.
- Rate and comment on graphs made by other people.
- Generate a machine from a text description with Gemini (only for the `friend` and `admin` roles).
- Manage user roles and look at users' graphs in the admin panel (only for admins).

## How the simulator works

1. You enter numbers for X, Y and Z. Y and Z are optional.
2. Each number N is written on the tape as N + 1 ones, separated by `*`. For example, 2 and 3 become `111*1111`. `Λ` is the blank symbol.
3. The machine starts in state `q0`, or in the first state if there is no `q0`. The head starts on the first `1`.
4. On each step it looks for a transition from the current state that matches the symbol under the head. It writes the new symbol, moves left (`L`), right (`R`) or stays (`S`), and goes to the target state.
5. The tape grows when the head moves past either end.
6. The machine halts when no transition matches. After about 10,000 steps it stops and reports an infinite loop.

You can play the run automatically, pause it, go one step at a time, or jump to the end.

## Tech

- Next.js 16 (App Router), React 19, TypeScript
- MUI (Material UI)
- React Flow (`@xyflow/react`) for the graph editor
- Firebase Authentication and Cloud Firestore
- Google Gemini API

## Run it locally

You need Node.js 20.9 or newer.

1. Install the packages:

   ```bash
   npm install
   ```

2. Create `.env.local` with your Gemini key. Only AI generation needs it.

   ```bash
   GEMINI_API_KEY=your_key_here
   ```

3. Start the app and open http://localhost:3000:

   ```bash
   npm run dev
   ```

The Firebase settings are in `firebaseConfigs.ts`, so a local copy uses the same Firebase project as the live site. The database access rules are in `firestore.rules`.
