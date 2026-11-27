# BrainyBot 🧠⚡

BrainyBot is an interactive AI-powered educational web app that lets you enter **any topic, word, or question** (for example, `"DBA: What is normalization?"`) and generates a clear, accurate, beginner-friendly explanation paired with a funny, school-appropriate meme analogy and a **Meme-to-Memory Loop** quiz.

## Features

- **Any Topic, Word, or Question:** No pre-written topic limits—powered live by the Google Gemini API (`@google/genai`).
- **Smart Spelling Check:** Detects and fixes typos while showing what was corrected so you can confirm or edit the topic without silently changing your meaning.
- **8-Part Structured Breakdown:**
  1. Understood topic (with spelling confirmation/edit controls)
  2. Simple definition
  3. Why the topic matters
  4. Step-by-step explanation
  5. Clear real-world example
  6. Original, school-appropriate meme analogy
  7. Serious recap & key takeaway
  8. Two quick quiz questions with click-to-reveal answers
- **Meme-to-Memory Loop:** Combines a punchy *"Remember it like this"* hook with hidden-answer recall questions and controls to **Make Simpler**, **Make More Detailed**, or **Regenerate Meme Analogy**.
- **Honest AI Status & Clarifications:** Asks a short clarifying question if your prompt is unclear, notes uncertainty when appropriate, and displays a clear setup banner if the server API key is missing.

## Prerequisites

- [Node.js](https://nodejs.org/) **v18 or newer** (includes `npm`).

## Setup & Run Instructions

1. **Open a terminal in the project folder:**
   ```bash
   cd BRAINYBOT
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Get a Gemini API key:**
   - Sign in to [Google AI Studio](https://aistudio.google.com/apikey) and create an API key.

4. **Create your `.env` file:**
   - Copy `.env.example` to a new file named `.env`:
     - **Windows (PowerShell):**
       ```powershell
       Copy-Item .env.example .env
       ```
     - **macOS / Linux:**
       ```bash
       cp .env.example .env
       ```
   - Open `.env` in a text editor and replace `your_gemini_api_key_here` with your real API key:
     ```env
     GEMINI_API_KEY=your_actual_key_here
     ```
   - Never share your `.env` file or commit it to Git.

5. **Start the server:**
   ```bash
   npm start
   ```

6. **Open BrainyBot in your browser:**
   - Visit [http://localhost:3000](http://localhost:3000).

## Project Structure

```text
BRAINYBOT/
├── public/
│   ├── index.html      # Main web interface & SVG illustrations
│   ├── style.css       # Dark cyber theme, animations, responsive layout
│   └── script.js       # Frontend state, safe DOM rendering, quiz & memory loop
├── server.js           # Express server + @google/genai API integration
├── package.json        # Project metadata & dependencies
├── .env.example        # Template for environment variables
├── .gitignore          # Keeps node_modules and .env out of version control
└── README.md           # Setup and usage guide
```

## Troubleshooting

- **"AI connection not configured" banner in the app:** Make sure `.env` exists in the project root (next to `server.js`), contains `GEMINI_API_KEY=...` with a real key (not the placeholder), and restart `npm start`.
- **Port 3000 already in use:** Change `PORT=3000` in `.env` to another port such as `PORT=3001` and restart the server.
