import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();

const VALID_MODES = new Set([
  'standard',
  'simpler',
  'detailed',
  'regenerate_meme',
]);

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_gemini_api_key_here',
  'your_api_key_here',
  'YOUR_API_KEY',
  'REPLACE_ME',
]);

function getApiKey() {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function isApiConfigured() {
  const key = getApiKey();
  return key.length > 10 && !PLACEHOLDER_KEYS.has(key);
}

let aiClient = null;
let aiClientKey = '';

function getAiClient() {
  const key = getApiKey();
  if (!aiClient || aiClientKey !== key) {
    aiClient = new GoogleGenAI({ apiKey: key });
    aiClientKey = key;
  }
  return aiClient;
}

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    needsClarification: {
      type: 'boolean',
      description:
        'True ONLY if the prompt is too vague, fragmented, or ambiguous to explain accurately without guessing.',
    },
    clarifyingQuestion: {
      type: 'string',
      description:
        'A short clarifying question when needsClarification is true; otherwise empty string.',
    },
    suggestedInterpretations: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Up to 3 possible specific topics the user might mean when needsClarification is true; empty array otherwise.',
    },
    understoodTopic: {
      type: 'string',
      description:
        'The clear, properly spelled topic title BrainyBot understood.',
    },
    correctedFrom: {
      type: 'string',
      description:
        'Exact misspelled word or phrase from the user prompt if a spelling fix was applied; empty string if none.',
    },
    correctionNote: {
      type: 'string',
      description:
        'Short explanation of the spelling correction confirming intended meaning was preserved; empty string if none.',
    },
    simpleDefinition: {
      type: 'string',
      description:
        'A clear, beginner-friendly 1-3 sentence definition that explains any technical words.',
    },
    whyItMatters: {
      type: 'string',
      description:
        'Why this topic matters in practical, real-world, or educational terms.',
    },
    stepByStep: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['title', 'detail'],
      },
      description: '3 to 6 ordered, easy-to-follow steps.',
    },
    clearExample: {
      type: 'object',
      properties: {
        scenario: { type: 'string' },
        walkthrough: { type: 'string' },
      },
      required: ['scenario', 'walkthrough'],
      description: 'A concrete, easy-to-understand example.',
    },
    memeAnalogy: {
      type: 'object',
      properties: {
        formatTitle: {
          type: 'string',
          description: 'Original meme concept title, e.g. "Distracted Brain" or "Two Buttons Energy".',
        },
        topText: { type: 'string' },
        bottomText: { type: 'string' },
        whyItFits: {
          type: 'string',
          description: '1-2 sentences connecting the joke directly back to the real concept.',
        },
      },
      required: ['formatTitle', 'topText', 'bottomText', 'whyItFits'],
    },
    seriousRecap: {
      type: 'string',
      description: 'A short serious recap and key takeaway without jokes.',
    },
    rememberItLikeThis: {
      type: 'string',
      description:
        'A single punchy Meme-to-Memory Loop line linking the meme analogy to the core takeaway.',
    },
    uncertaintyNote: {
      type: 'string',
      description:
        'Honest note if part of the answer is uncertain, context-dependent, or debated; empty string otherwise.',
    },
    quiz: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          hint: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['question', 'hint', 'answer'],
      },
      description: 'Exactly 2 quick recall quiz questions with answers.',
    },
  },
  required: [
    'needsClarification',
    'clarifyingQuestion',
    'suggestedInterpretations',
    'understoodTopic',
    'correctedFrom',
    'correctionNote',
    'simpleDefinition',
    'whyItMatters',
    'stepByStep',
    'clearExample',
    'memeAnalogy',
    'seriousRecap',
    'rememberItLikeThis',
    'uncertaintyNote',
    'quiz',
  ],
};

const SYSTEM_INSTRUCTION = `You are BrainyBot, an accurate, witty, school-appropriate AI educational tutor.
Your job is to explain ANY topic, word, or question clearly and accurately, using an original, funny meme-style analogy as a teaching aid—never as a replacement for a solid explanation.

Strict rules:
1. Accuracy first: Never invent facts, statistics, definitions, or citations. If something is uncertain, contested, or depends on context, state that honestly in "uncertaintyNote".
2. Clarify when unclear: If the user's input is genuinely too vague, ambiguous, or unreadable to determine the topic (e.g. a single ambiguous acronym without context or gibberish), set "needsClarification" to true, ask a brief helpful "clarifyingQuestion", and give up to 3 "suggestedInterpretations". Do NOT guess blindly. Still populate required string/array fields cleanly (empty strings/arrays) when needsClarification is true.
3. Spelling correction without changing meaning: If the user made a spelling mistake (e.g. "normlization" -> "normalization", "recursin" -> "recursion"), fix it in "understoodTopic", put the original misspelled word/phrase in "correctedFrom", and briefly explain in "correctionNote". Never silently alter the user's intended topic into a different subject. If there is no typo, set "correctedFrom" and "correctionNote" to "".
4. Explain technical words in plain language so beginners can follow along.
5. Meme analogy rules: Keep it school-appropriate, clever, original, and directly tied to how the concept actually works ("whyItFits" must bridge the humor back to the mechanism).
6. Quiz rules: Provide exactly 2 quick recall questions in "quiz" that test real understanding of the explanation you just gave.`;

function buildUserPrompt({ prompt, mode, previousTopic, previousMeme }) {
  const baseTopic = previousTopic ? `${previousTopic} (original prompt: ${prompt})` : prompt;

  if (mode === 'simpler') {
    return `Explain the following topic in an EVEN SIMPLER, beginner-friendly way (everyday language, shorter sentences, crystal-clear analogy, zero unnecessary jargon): "${baseTopic}".`;
  }

  if (mode === 'detailed') {
    return `Explain the following topic in MORE DEPTH and technical detail (while still defining every technical term clearly, adding deeper nuance in stepByStep and clearExample): "${baseTopic}".`;
  }

  if (mode === 'regenerate_meme') {
    return `Explain the following topic again with accurate educational sections, and create a BRAND NEW, completely different funny school-appropriate meme analogy (do NOT reuse this previous meme: "${previousMeme || 'none'}"): "${baseTopic}".`;
  }

  return `Explain this user prompt thoroughly and accurately: "${prompt}".`;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: isApiConfigured(),
    model: MODEL_NAME,
  });
});

app.post('/api/explain', async (req, res) => {
  if (!isApiConfigured()) {
    return res.status(503).json({
      code: 'AI_NOT_CONFIGURED',
      error:
        'AI connection is not configured yet. Add a valid GEMINI_API_KEY in your .env file on the server and restart BrainyBot.',
    });
  }

  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'standard';
  const previousTopic =
    typeof req.body?.previousTopic === 'string' ? req.body.previousTopic.trim().slice(0, 200) : '';
  const previousMeme =
    typeof req.body?.previousMeme === 'string' ? req.body.previousMeme.trim().slice(0, 300) : '';

  if (rawPrompt.length < 2 || rawPrompt.length > 500) {
    return res.status(400).json({
      code: 'INVALID_INPUT',
      error: 'Please enter a topic, word, or question between 2 and 500 characters.',
    });
  }

  if (!VALID_MODES.has(mode)) {
    return res.status(400).json({
      code: 'INVALID_MODE',
      error: 'Invalid explanation mode requested.',
    });
  }

  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: buildUserPrompt({
        prompt: rawPrompt,
        mode,
        previousTopic,
        previousMeme,
      }),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: EXPLANATION_SCHEMA,
        temperature: mode === 'regenerate_meme' ? 0.9 : 0.65,
      },
    });

    const rawText = response?.text;
    if (!rawText) {
      return res.status(502).json({
        code: 'EMPTY_AI_RESPONSE',
        error: 'BrainyBot received an empty response from the AI service. Please try again.',
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        code: 'MALFORMED_AI_RESPONSE',
        error: 'BrainyBot received an unexpected response format. Please try again.',
      });
    }

    return res.json({
      ok: true,
      mode,
      originalPrompt: rawPrompt,
      data: parsed,
    });
  } catch (err) {
    const status = Number(err?.status) || Number(err?.statusCode) || 500;
    const msg = String(err?.message || '');

    console.error('[BrainyBot API Error]', status, msg);

    if (status === 401 || status === 403 || /api key/i.test(msg)) {
      return res.status(502).json({
        code: 'AI_AUTH_ERROR',
        error:
          'The server could not authenticate with the Gemini API. Verify GEMINI_API_KEY in .env and restart the server.',
      });
    }

    if (status === 429) {
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'The AI service is temporarily busy (rate limit reached). Wait a few seconds and retry.',
      });
    }

    return res.status(502).json({
      code: 'AI_REQUEST_FAILED',
      error: 'Could not reach the AI service right now. Check your connection and try again.',
    });
  }
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      code: 'INVALID_JSON',
      error: 'Invalid JSON request body.',
    });
  }
  console.error('[BrainyBot Server Error]', err);
  return res.status(500).json({
    code: 'SERVER_ERROR',
    error: 'Unexpected server error.',
  });
});

app.listen(PORT, () => {
  const statusLabel = isApiConfigured() ? 'READY' : 'SETUP REQUIRED (missing GEMINI_API_KEY)';
  console.log(`BrainyBot listening at http://localhost:${PORT} | Model: ${MODEL_NAME} | AI: ${statusLabel}`);
});
