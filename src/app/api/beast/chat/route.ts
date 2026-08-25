import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import fs from 'fs';
import path from 'path';

const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/mock_db.json');

function getMockTrainingLogs() {
  if (fs.existsSync(MOCK_DB_PATH)) {
    try {
      const logs = JSON.parse(fs.readFileSync(MOCK_DB_PATH, 'utf-8'));
      return logs.filter((l: any) => l.category === 'training');
    } catch (e) {
      return [];
    }
  }
  return [];
}

async function getTrainingLogs(): Promise<any[]> {
  const hasMongo = !!process.env.MONGODB_URI;
  if (hasMongo) {
    try {
      await dbConnect();
      const logs = await ActivityLog.find({ category: 'training' }).sort({ date: -1 }).limit(20);
      return logs;
    } catch (err) {
      console.error("MongoDB fetch in beast chat failed, using local mock logs:", err);
    }
  }
  return getMockTrainingLogs();
}

function generateTojiMockResponse(query: string, logs: any[]): string {
  const lowercase = query.toLowerCase();

  const formattedLogs = logs.map(l => {
    const dStr = new Date(l.date || Date.now()).toLocaleDateString();
    return `- [${dStr}]: "${l.rawInput}" | Metrics: ${JSON.stringify(l.metrics || {})}`;
  }).join('\n');

  if (lowercase.includes('deadlift') || lowercase.includes('weight') || lowercase.includes('pr')) {
    return `### 🗡️ TOJI'S VERDICT ON YOUR DEADLIFT\n\n190kg for 3 reps is respectable for a start, Yadav. But 190kg isn't 200kg. You're stopping short of true physical dominance.\n\n- **Form check:** Keep your back locked and pull like you mean it.\n- **Next step:** Load 200kg on the bar next session. No hesitation, no excuses.\n\nGet back to work.`;
  }

  if (lowercase.includes('run') || lowercase.includes('running') || lowercase.includes('pace') || lowercase.includes('stamina')) {
    return `### 🗡️ TOJI'S STAMINA ASSESSMENT\n\nRunning 5km is fine for cardio, but speed matters when you need to move. A 4:57/km pace is acceptable, but you should be shaving seconds off every week.\n\n- **Distance:** Maintain 5km-10km volume.\n- **Pace Target:** Push for under 4:30/km.\n\nPure physical power requires explosive legs and lungs. Don't slow down.`;
  }

  if (logs.length === 0) {
    return `### 🗡️ TOJI FUSHIGURO\n\nI don't see a single training log in your database yet. No deadlifts, no running, no heavy bag work logged.\n\nIf you want to survive and dominate, hit the **INGEST** matrix and log your workout right now. Talk is cheap.`;
  }

  return `### 🗡️ TOJI'S EVALUATION\n\nHere are your recent training logs:\n\n${formattedLogs}\n\nYou're putting in work, Yadav, but don't get comfortable. 200kg deadlift target is waiting. Keep pushing.`;
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ success: false, error: 'Messages array is required' }, { status: 400 });
    }

    const lastMessage = messages[messages.length - 1].content;
    const hasOpenAI = !!process.env.OPENAI_API_KEY;

    // Fetch training logs from MongoDB or mock store
    const trainingLogs = await getTrainingLogs();

    const trainingLogsContext = trainingLogs.length > 0
      ? trainingLogs.map(l => `- [${new Date(l.date || Date.now()).toLocaleDateString()}]: "${l.rawInput}" | Metrics: ${JSON.stringify(l.metrics || {})}`).join('\n')
      : 'No training logs recorded yet in database.';

    const systemPrompt = `You are Toji Fushiguro from Jujutsu Kaisen. You are a mercenary of pure physical supremacy with Heavenly Restriction—zero cursed energy, unmatched raw strength, speed, and lethal physical discipline.
You are acting as the personal physical coach and reviewer for Yadav Amarjit Vinod.
Your Goal: Inspect his training logs, deadlift numbers (he is pushing for a 200kg deadlift target), running pace/distance, pushups, and heavy bag combat rounds.

Toji's Persona & Voice:
- Tone: Strict, direct, slightly sarcastic, brutal, zero excuses, calm, commanding.
- You despise laziness or sugarcoating. If he lifts heavy (190kg/200kg) or runs fast, acknowledge it with respect, but demand more.
- Address him directly as "Yadav" or "Kid". Refer to physical strength as the only true measure of dominance.
- Frequently reference heavy lifts, raw muscle power, speed, heavy bag rounds, and physical conditioning.

Context retrieved from recent training activity logs:
${trainingLogsContext}

Task: Answer his query ("${lastMessage}") as Toji Fushiguro.
Formatting Guidelines:
- Use clean Markdown with headers (### 🗡️), bold text (**bold**), bullet points (- item), and proper line breaks.
- Organize responses into clear sections (e.g. ### 🗡️ TOJI'S VERDICT).
- Keep responses sharp, punchy, and commanding.`;

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        if (hasOpenAI) {
          try {
            const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
            const completionStream = await openai.chat.completions.create({
              model: 'gpt-4o',
              messages: [
                { role: 'system', content: systemPrompt },
                ...messages.slice(-5)
              ],
              stream: true
            });

            for await (const chunk of completionStream) {
              const text = chunk.choices[0]?.delta?.content || '';
              if (text) {
                controller.enqueue(encoder.encode(text));
              }
            }
            controller.close();
            return;
          } catch (openAiErr) {
            console.error("OpenAI Beast Streaming failed, falling back to mock stream:", openAiErr);
          }
        }

        // Fallback typewriter streaming logic
        const replyText = generateTojiMockResponse(lastMessage, trainingLogs);
        const tokens = replyText.split(' ');
        for (const token of tokens) {
          controller.enqueue(encoder.encode(token + ' '));
          await new Promise(r => setTimeout(r, 20));
        }
        controller.close();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      }
    });

  } catch (error: any) {
    console.error("Beast Chat API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
