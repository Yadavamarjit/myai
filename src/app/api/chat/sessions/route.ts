import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import ChatSession from '@/models/ChatSession';
import fs from 'fs';
import path from 'path';

const MOCK_SESSIONS_PATH = path.join(process.cwd(), 'src/lib/mock_chat_sessions.json');

function getMockSessions(): any[] {
  if (fs.existsSync(MOCK_SESSIONS_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(MOCK_SESSIONS_PATH, 'utf-8'));
    } catch (e) {
      return [];
    }
  }
  return [];
}

function saveMockSessions(sessions: any[]) {
  fs.mkdirSync(path.dirname(MOCK_SESSIONS_PATH), { recursive: true });
  fs.writeFileSync(MOCK_SESSIONS_PATH, JSON.stringify(sessions, null, 2));
}

// GET: Fetch all chat sessions
export async function GET() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;
    let sessions: any[] = [];

    if (hasMongo) {
      try {
        await dbConnect();
        sessions = await ChatSession.find().sort({ updatedAt: -1 }).limit(50);
      } catch (err) {
        console.error("MongoDB sessions fetch failed, using mock sessions:", err);
        sessions = getMockSessions();
      }
    } else {
      sessions = getMockSessions();
    }

    return NextResponse.json({ success: true, sessions });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// POST: Create a new chat session
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const title = body.title || `Chat Session ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;

    const hasMongo = !!process.env.MONGODB_URI;
    let newSession: any;

    if (hasMongo) {
      try {
        await dbConnect();
        newSession = await ChatSession.create({
          title,
          messages: [
            {
              role: 'assistant',
              content: 'Digital Twin initialized. Autonomous cognitive session online. Ask me about study plans, exam topics, or training logs.',
              timestamp: new Date()
            }
          ]
        });
      } catch (err) {
        console.error("MongoDB session creation failed, using mock session:", err);
      }
    }

    if (!newSession) {
      const mockSessions = getMockSessions();
      newSession = {
        _id: "session-" + Math.random().toString(36).substring(2, 9),
        title,
        messages: [
          {
            role: 'assistant',
            content: 'Digital Twin initialized. Autonomous cognitive session online. Ask me about study plans, exam topics, or training logs.',
            timestamp: new Date().toISOString()
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      mockSessions.unshift(newSession);
      saveMockSessions(mockSessions);
    }

    return NextResponse.json({ success: true, session: newSession });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// DELETE: Delete a session by ID
export async function DELETE(req: Request) {
  try {
    const { sessionId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'sessionId is required' }, { status: 400 });
    }

    const hasMongo = !!process.env.MONGODB_URI;

    if (hasMongo) {
      try {
        await dbConnect();
        await ChatSession.findByIdAndDelete(sessionId);
      } catch (err) {
        console.error("MongoDB delete session failed:", err);
      }
    }

    // Also remove from mock store
    const mockSessions = getMockSessions().filter(s => s._id !== sessionId);
    saveMockSessions(mockSessions);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
