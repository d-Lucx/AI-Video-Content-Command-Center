import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface ChannelPayload {
  id: string;
  name: string;
  niche: string;
  platforms: string[];
  visualStylePreset: string;
  recurringHost: string;
  storytellingFormula: string;
  useSearchGrounding: boolean;
}

interface GeneratePackageBody {
  channel?: ChannelPayload;
  customTopic?: string;
}

const packageResponseSchema = {
  type: Type.OBJECT,
  properties: {
    topic: {
      type: Type.STRING,
      description: 'The final selected episode topic title (concise, high-retention).',
    },
    notebookQueries: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 5 exact search queries or article angles to feed into NotebookLM.',
    },
    producerNotes: {
      type: Type.STRING,
      description: 'Custom Producer Notes formatted for a punchy ~60s vertical Short Video Overview following the channel storytelling formula with timestamps.',
    },
    flowClip1: {
      type: Type.OBJECT,
      properties: {
        sceneTitle: { type: Type.STRING },
        modelTag: { type: Type.STRING },
        durationLabel: { type: Type.STRING },
        prompt: { type: Type.STRING },
      },
      required: ['sceneTitle', 'modelTag', 'durationLabel', 'prompt'],
    },
    flowClip2: {
      type: Type.OBJECT,
      properties: {
        sceneTitle: { type: Type.STRING },
        modelTag: { type: Type.STRING },
        durationLabel: { type: Type.STRING },
        prompt: { type: Type.STRING },
      },
      required: ['sceneTitle', 'modelTag', 'durationLabel', 'prompt'],
    },
    flowClip3: {
      type: Type.OBJECT,
      properties: {
        sceneTitle: { type: Type.STRING },
        modelTag: { type: Type.STRING },
        durationLabel: { type: Type.STRING },
        prompt: { type: Type.STRING },
      },
      required: ['sceneTitle', 'modelTag', 'durationLabel', 'prompt'],
    },
    uploadTitle: {
      type: Type.STRING,
      description: 'High-CTR vertical video title under 95 characters.',
    },
    uploadCaption: {
      type: Type.STRING,
      description: 'SEO-optimized short-form caption for YouTube Shorts, TikTok, and Instagram Reels.',
    },
    hashtags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '6 to 10 relevant hashtags including the # prefix.',
    },
    aiDisclosureReminder: {
      type: Type.STRING,
      description: 'Short reminder covering YouTube Altered/Synthetic toggle, TikTok AI-generated label, and Instagram Made with AI disclosure.',
    },
  },
  required: [
    'topic',
    'notebookQueries',
    'producerNotes',
    'flowClip1',
    'flowClip2',
    'flowClip3',
    'uploadTitle',
    'uploadCaption',
    'hashtags',
    'aiDisclosureReminder',
  ],
};

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model response was not valid JSON.');
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/generate-package', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as GeneratePackageBody;
    const channel = body?.channel;
    if (!channel || typeof channel !== 'object') {
      res.status(400).json({ error: 'Channel configuration is required.' });
      return;
    }

    const channelName = sanitizeString(channel.name, 120);
    const niche = sanitizeString(channel.niche, 120);
    const visualStylePreset = sanitizeString(channel.visualStylePreset, 1500);
    const recurringHost = sanitizeString(channel.recurringHost, 1500);
    const storytellingFormula = sanitizeString(channel.storytellingFormula, 1000);
    const customTopic = sanitizeString(body.customTopic, 250);
    const useSearchGrounding = Boolean(channel.useSearchGrounding);
    const platforms = Array.isArray(channel.platforms)
      ? channel.platforms.slice(0, 6).map((p) => sanitizeString(p, 40)).filter(Boolean)
      : ['YouTube Shorts', 'TikTok', 'Instagram Reels'];

    if (!channelName || !niche || !visualStylePreset || !recurringHost || !storytellingFormula) {
      res.status(400).json({ error: 'Incomplete channel configuration provided.' });
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const topicInstruction = customTopic
      ? `Use this exact user-requested topic: "${customTopic}".`
      : useSearchGrounding
      ? `Use Google Search to find a REAL, verified, breaking technology or AI breakthrough from recent news around ${todayStr} that has massive short-form retention potential. Do NOT invent fake breakthroughs or outdated 2023 stories.`
      : `Auto-select a gripping, high-retention topic tailored specifically to the "${niche}" niche that fits a 60-second vertical story.`;

    const prompt = `You are the executive producer for a vertical short-form video channel.
Today's date: ${todayStr}
Channel Name: ${channelName}
Niche: ${niche}
Target Platforms: ${platforms.join(', ')}
Visual Style Preset: ${visualStylePreset}
Recurring Host / Mascot: ${recurringHost}
Storytelling Formula: ${storytellingFormula}

TOPIC INSTRUCTION:
${topicInstruction}

Generate a complete 3-step production package tailored to the Google AI Plus workflow (Gemini Notebook / NotebookLM + Google Flow):

1. notebookQueries: Provide 4 exact, high-signal search queries or article angles the creator can paste directly into NotebookLM Discover/Sources to ground the episode in verified facts.
2. producerNotes: Write structured Producer Notes formatted specifically to paste into NotebookLM Video Overview "Customize" instructions for a punchy ~60-second 9:16 vertical Short. Follow the exact Storytelling Formula pacing with clear timecodes (e.g. [0:00-0:03], [0:03-0:45], [0:45-0:60]), conversational hook, spoken cadence notes, and zero fluff.
3. flowClip1, flowClip2, flowClip3: Create 3 ready-to-paste 9:16 vertical video generation prompts for Google Flow:
   - flowClip1: Cold-open visual hook (modelTag: "Veo 3.1 Lite", durationLabel: "6s · 9:16") — MUST weave in the Recurring Host description + Visual Style Preset + episode hook action.
   - flowClip2: Core visual B-roll / explanation cutaway (modelTag: "Omni Flash 1.2", durationLabel: "6s · 9:16") — blends the Visual Style Preset with concrete episode imagery and camera motion.
   - flowClip3: Climax / payoff shot (modelTag: "Veo 3.1 Lite", durationLabel: "6s · 9:16") — blends the Recurring Host or dramatic visual metaphor + Visual Style Preset for the final twist/question.
4. uploadTitle: High-CTR vertical video title under 95 chars.
5. uploadCaption: Punchy SEO caption with a question CTA for comments.
6. hashtags: 7 targeted hashtags starting with #.
7. aiDisclosureReminder: Concise checklist reminding the creator to toggle the synthetic/AI-altered media disclosure on YouTube Shorts, TikTok, and Instagram Reels.`;

    const systemInstruction =
      'Return valid JSON matching the requested schema. Every prompt must explicitly specify 9:16 vertical framing and blend the provided visual style and host details seamlessly.';

    let response;
    if (useSearchGrounding) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            tools: [{ googleSearch: {} }],
            responseMimeType: 'application/json',
            responseSchema: packageResponseSchema,
          },
        });
      } catch {
        // Fallback without responseSchema if Search Grounding + structured schema rejects on upstream model variant
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `${prompt}\n\nRespond ONLY with a single raw JSON object containing keys: topic, notebookQueries (string[]), producerNotes (string), flowClip1 ({sceneTitle, modelTag, durationLabel, prompt}), flowClip2 ({sceneTitle, modelTag, durationLabel, prompt}), flowClip3 ({sceneTitle, modelTag, durationLabel, prompt}), uploadTitle (string), uploadCaption (string), hashtags (string[]), aiDisclosureReminder (string).`,
          config: {
            systemInstruction,
            tools: [{ googleSearch: {} }],
          },
        });
      }
    } else {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: packageResponseSchema,
        },
      });
    }

    const text = response.text;
    if (!text) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const parsed = extractJsonObject(text);

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources: string[] = [];
    const seenUrls = new Set<string>();
    for (const chunk of chunks) {
      const web = chunk?.web;
      if (web?.uri && isValidHttpUrl(web.uri) && !seenUrls.has(web.uri)) {
        seenUrls.add(web.uri);
        const title = sanitizeString(web.title || 'Verified Source', 120);
        groundingSources.push(`${title} | ${web.uri}`.slice(0, 580));
        if (groundingSources.length >= 8) break;
      }
    }

    const normalizeClip = (rawClip: unknown, defaultTitle: string, defaultModel: string) => {
      const c = (rawClip && typeof rawClip === 'object' ? rawClip : {}) as Record<string, unknown>;
      return {
        sceneTitle: sanitizeString(c.sceneTitle, 140) || defaultTitle,
        modelTag: sanitizeString(c.modelTag, 75) || defaultModel,
        durationLabel: sanitizeString(c.durationLabel, 35) || '6s · 9:16',
        prompt: sanitizeString(c.prompt, 2900) || `${visualStylePreset} ${recurringHost}`,
      };
    };

    const normalizeHashtags = (raw: unknown): string[] => {
      if (!Array.isArray(raw)) return ['#Shorts', '#AIVideo'];
      return raw
        .map((h) => sanitizeString(h, 55))
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
        .slice(0, 12);
    };

    const normalizeQueries = (raw: unknown): string[] => {
      if (!Array.isArray(raw)) return [customTopic || `${niche} overview`];
      const cleaned = raw.map((q) => sanitizeString(q, 280)).filter(Boolean).slice(0, 6);
      return cleaned.length > 0 ? cleaned : [customTopic || `${niche} overview`];
    };

    const payload = {
      topic: sanitizeString(parsed.topic, 280) || customTopic || `${niche} Spotlight`,
      notebookQueries: normalizeQueries(parsed.notebookQueries),
      producerNotes: sanitizeString(parsed.producerNotes, 5800) || 'Create a punchy 60s vertical overview.',
      flowClip1: normalizeClip(parsed.flowClip1, 'Cold-Open Hook', 'Veo 3.1 Lite'),
      flowClip2: normalizeClip(parsed.flowClip2, 'Core Mechanism B-Roll', 'Omni Flash 1.2'),
      flowClip3: normalizeClip(parsed.flowClip3, 'Climax & Payoff Shot', 'Veo 3.1 Lite'),
      uploadTitle: sanitizeString(parsed.uploadTitle, 190) || 'Untitled Vertical Short',
      uploadCaption: sanitizeString(parsed.uploadCaption, 2400) || 'Watch till the end and share your thoughts.',
      hashtags: normalizeHashtags(parsed.hashtags),
      aiDisclosureReminder:
        sanitizeString(parsed.aiDisclosureReminder, 580) ||
        'Enable YouTube "Altered or synthetic content", TikTok "AI-generated", and Instagram "Made with AI" before publishing.',
      groundingSources,
    };

    res.json(payload);
  } catch (err) {
    console.error('Error generating video package:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate video package.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
