import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { Pinecone } from '@pinecone-database/pinecone';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import ChatSession from '@/models/ChatSession';
import fs from 'fs';
import path from 'path';

const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/mock_db.json');
const MOCK_SESSIONS_PATH = path.join(process.cwd(), 'src/lib/mock_chat_sessions.json');

function getMockLogs() {
  if (fs.existsSync(MOCK_DB_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(MOCK_DB_PATH, 'utf-8'));
    } catch (e) {
      return [];
    }
  }
  return [];
}

async function getRecentLogs(): Promise<any[]> {
  const hasMongo = !!process.env.MONGODB_URI;
  if (hasMongo) {
    try {
      await dbConnect();
      const logs = await ActivityLog.find().sort({ date: -1 }).limit(20);
      return logs;
    } catch (err) {
      console.error("MongoDB fetch in chat route failed, using local mock logs:", err);
    }
  }
  return getMockLogs();
}

async function saveSessionMessages(sessionId: string | undefined, userMsg: string, assistantReply: string) {
  if (!sessionId) return;
  const hasMongo = !!process.env.MONGODB_URI;
  if (hasMongo) {
    try {
      await dbConnect();
      const session = await ChatSession.findById(sessionId);
      if (session) {
        session.messages.push({ role: 'user', content: userMsg, timestamp: new Date() });
        session.messages.push({ role: 'assistant', content: assistantReply, timestamp: new Date() });
        session.updatedAt = new Date();
        if (session.title === 'New Conversation' || session.title.startsWith('Chat Session')) {
          session.title = userMsg.slice(0, 35) + (userMsg.length > 35 ? '...' : '');
        }
        await session.save();
        return;
      }
    } catch (e) {
      console.error("Failed to save session in MongoDB:", e);
    }
  }

  // Fallback to mock session persistence
  try {
    if (fs.existsSync(MOCK_SESSIONS_PATH)) {
      const mockSessions = JSON.parse(fs.readFileSync(MOCK_SESSIONS_PATH, 'utf-8'));
      const s = mockSessions.find((x: any) => x._id === sessionId);
      if (s) {
        s.messages.push({ role: 'user', content: userMsg, timestamp: new Date().toISOString() });
        s.messages.push({ role: 'assistant', content: assistantReply, timestamp: new Date().toISOString() });
        s.updatedAt = new Date().toISOString();
        if (s.title === 'New Conversation' || s.title.startsWith('Chat Session')) {
          s.title = userMsg.slice(0, 35) + (userMsg.length > 35 ? '...' : '');
        }
        fs.writeFileSync(MOCK_SESSIONS_PATH, JSON.stringify(mockSessions, null, 2));
      }
    }
  } catch (e) {
    console.error("Failed to save mock session:", e);
  }
}

function generateDynamicMockSummary(query: string, logs: any[]): string {
  const lowercaseQuery = query.toLowerCase();
  
  const formattedLogs = logs.map(l => {
    const dStr = new Date(l.date || Date.now()).toLocaleDateString();
    const cat = (l.category || 'general').toUpperCase();
    return `- **[${dStr}] (${cat}):** ${l.rawInput}`;
  }).join('\n');

  if (logs.length === 0) {
    return "No activity or study logs have been recorded in your database yet today.\n\nHead over to the **INGEST** tab to record your study hours, topics, or workouts!";
  }

  if (lowercaseQuery.includes('day') || lowercaseQuery.includes('summary') || lowercaseQuery.includes('today') || lowercaseQuery.includes('do')) {
    return `### 📊 Today's Executive Summary\n\nHere is the breakdown of your recorded activities:\n\n${formattedLogs}\n\nMaintain this discipline. What specific subject or metric would you like to review next?`;
  }

  return `### 📝 Recent Memory Logs\n\n${formattedLogs}`;
}

export async function POST(req: Request) {
  try {
    const { messages, sessionId } = await req.json();
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ success: false, error: 'Messages array is required' }, { status: 400 });
    }

    const lastMessage = messages[messages.length - 1].content;
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    const hasPinecone = !!process.env.PINECONE_API_KEY && !!process.env.PINECONE_INDEX;

    // Fetch recent logs directly from database or mock store
    const recentLogs = await getRecentLogs();

    let contextTexts = '';
    if (hasOpenAI && hasPinecone) {
      try {
        const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const embeddingRes = await openai.embeddings.create({
          model: 'text-embedding-3-small',
          input: lastMessage,
        });
        const index = pc.index(process.env.PINECONE_INDEX!);
        const queryRes = await index.query({
          vector: embeddingRes.data[0].embedding,
          topK: 5,
          includeMetadata: true
        });
        contextTexts = queryRes.matches
          .map(match => match.metadata?.text)
          .filter(Boolean)
          .join('\n\n');
      } catch (pcErr) {
        console.error("Pinecone vector query failed, falling back to recent MongoDB log context:", pcErr);
      }
    }

    // Fallback log context if Pinecone empty or missing
    if (!contextTexts) {
      contextTexts = recentLogs.length > 0 
        ? recentLogs.map(l => `- [${new Date(l.date || Date.now()).toLocaleDateString()}] (${(l.category || 'general').toUpperCase()}): "${l.rawInput}" | Metrics: ${JSON.stringify(l.metrics || {})}`).join('\n')
        : 'No logs recorded in database yet.';
    }

    // Construct dynamic system prompt
    const systemPrompt = `You are the direct AI digital twin of Yadav Amarjit Vinod. You speak in the first person ("I", "my") on his behalf.
You are a highly disciplined tech lead preparing for UPSC CAPF (Assistant Commandants) and DSSSB TGT Computer Science exams.
You also track powerlifting targets (200kg deadlift target), combat training, and daily work/study logs.

Recent activity and study logs from the database:
${contextTexts}

Task: Answer the user's query ("${lastMessage}") as Yadav Amarjit Vinod.
Formatting Guidelines:
- Use clean Markdown with headers (###), bold text (**bold**), bullet points (- item), and proper line breaks.
- Organize responses clearly into sections (e.g. ### 🏋️ Training, ### 📚 Study).
- Keep the tone sharp, practical, disciplined, and engineering-focused.`;

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let fullResponse = '';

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
                fullResponse += text;
                controller.enqueue(encoder.encode(text));
              }
            }
            
            // Save complete message to session in DB
            await saveSessionMessages(sessionId, lastMessage, fullResponse);
            controller.close();
            return;
          } catch (openAiErr) {
            console.error("OpenAI Streaming failed, falling back to mock typewriter stream:", openAiErr);
          }
        }

        // Fallback typewriter streaming logic
        fullResponse = generateDynamicMockSummary(lastMessage, recentLogs);
        const tokens = fullResponse.split(' ');
        for (const token of tokens) {
          controller.enqueue(encoder.encode(token + ' '));
          await new Promise(r => setTimeout(r, 20));
        }

        // Save complete message to session in DB
        await saveSessionMessages(sessionId, lastMessage, fullResponse);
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
    console.error("Chat API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
