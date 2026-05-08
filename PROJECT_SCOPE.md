
### Project inspiration

This project is inspired by a simple idea: sports data can be fun, expressive, and creative. Most fantasy and analytics products are built around traditional formats, and many feel repetitive or overly technical. I want to explore a different experience, especially for fans of women’s sports.

My concept is to treat game data not only as stats, but as a creative medium. Instead of only showing tables and rankings, this app turns user picks and real game data into watercolor-style social art.

At its core, this project asks: what if women’s sports fandom had fantasy experiences that felt more personal, visual, and culture-driven?

---

## Project objective

Build a one-page web application that demonstrates:

- Live sports API integration
- Interactive winner picks for the next six games on one ink-wash canvas
- Visual storytelling through a generated share poster (with an alternate watercolor-card path in code)

The goal is not to recreate a full fantasy platform, but to show a meaningful prototype of a new direction: data-driven fandom that feels artistic and social.

---

## Core concept

The app combines two ideas:

1. Prediction interaction — pick winners for upcoming games  
2. Creative output — generate shareable art using real sports data  

This creates a bridge between analytics and identity: users are not just submitting picks; they are creating a visual expression of their sports perspective.

---

## Scope

- One-page experience  
- Pull upcoming WNBA games from the ESPN API  
- Limit interaction to the next six games on the slate (single ink-wash canvas)  
- One winner pick per game (visitor: left half of band; home: right half)  
- Recent finals from the scoreboard can deepen the watercolor renderer; the ink poster uses only the current slate and picks today  
- Primary share output is the ink-wash poster (share.js); art.js still has seeded watercolor blobs plus PNG download and Web Share helpers  
- Download or share the generated image  
- Save picks locally with browser localStorage  

---

## Why this matters

Women’s sports fans often engage deeply with story, style, player identity, and community. This project explores an alternative to standard fantasy UX by making data interaction feel more creative, more emotional, and more socially expressive.

It is a technical prototype, but it is also a design statement: sports data products can be useful and beautiful at the same time.

---

## Technical plan

### Stack

- HTML, CSS, and vanilla JavaScript as ES modules  
- ESPN public scoreboard API, with curated WNBA palettes and a static fallback schedule  
- Canvas 2D: generative ink-wash picker and share poster; optional watercolor-style card renderer  
- localStorage for persisting picks tied to the loaded slate’s game IDs  


---

## Data flow

1. Fetch schedule from ESPN (api.js), or fall back to the static slate when needed.  
2. Normalize to NormalizedGame rows and select the next six games (espn.js selectNextGames).  
3. User taps each band on the ink canvas (away left, home right); picks persist in localStorage.  
4. Optionally, recent finals can feed renderWatercolorArt for denser washes.  
5. Seal / generate renders the share poster into the preview canvas.  
6. User downloads a PNG or uses native sharing when the browser supports it.  

---

## Success criteria

The project succeeds if:

- It runs locally (serve over HTTP so fetch behaves reliably).  
- It uses live ESPN data when available.  
- Users can complete all six picks on the ink canvas.  
- The share image matches the on-page ink wash.  
- Export produces a downloadable social PNG (and sharable via Web Share where possible).  

