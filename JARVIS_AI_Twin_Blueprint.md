# PROJECT JARVIS: Personal AI Twin Blueprint

## 1. System Architecture & Tech Stack

This architecture utilizes a Next.js monolith to handle both the futuristic frontend and the ingestion/RAG backend, perfectly suited for an agent to scaffold.

*   **Framework:** Next.js 15 (App Router) with TypeScript.
*   **Frontend UI:** Tailwind CSS, Framer Motion (for HUD animations), Lucide React (icons).
*   **Vector Database (Memory):** Pinecone (stores semantic embeddings of daily logs).
*   **Primary Database (State):** MongoDB Atlas (stores structured records: PRs, study hours, exact logs).
*   **AI Engine:** OpenAI API (`gpt-4o-mini` for fast structured extraction, `gpt-4o` for chat and persona generation).

---

## 2. UI/UX Design System: "Obsidian Cyber"

The interface should avoid traditional web layouts and act as a Command Center (HUD).

### Visual Language
*   **Colors:** Deep blacks (`#000000`, `#09090b`) matching modern smartphone bezels.
*   **Accents:** Cyan (`#00E5FF`) for active processing, Amber (`#FFB300`) for system alerts, Violet (`#7000FF`) for AI generation.
*   **Typography:** Brutalist monospace (e.g., *Geist Mono* or *JetBrains Mono*) for metrics and code; sans-serif (e.g., *Inter*) for conversational text.
*   **Materials:** Glassmorphism (`backdrop-filter: blur(12px)`, background `rgba(10,10,10,0.6)`) and 1px gradient borders to separate panels without heavy lines.

### Layout
*   **Mobile-First (Operator Mode):** No top navbar. Use a glowing, glassmorphic bottom bar with three core tabs: Dashboard, Ingestion Portal (central glowing button), and Chat.
*   **Desktop (Matrix Mode):** Multi-pane Bento-box grid. Left sidebar for navigation, central terminal for natural language ingestion, right sidebar streaming real-time metrics (e.g., database ping, vector counts).

---

## 3. Database Schema Design (MongoDB)

The AI needs structured data to build charts (e.g., tracking run paces or study hours) and raw vectors for semantic search.

### `models/ActivityLog.ts`
```typescript
import mongoose, { Schema } from 'mongoose';

const ActivityLogSchema = new Schema({
  rawInput: { type: String, required: true },
  date: { type: Date, default: Date.now },
  category: { 
    type: String, 
    enum: ['study', 'training', 'development', 'general'], 
    required: true 
  },
  // Flexible metrics extracted by AI based on category
  metrics: {
    // For training: { type: "powerlifting", exercise: "deadlift", weight: 200, unit: "kg" }
    // For study: { exam: "UPPSC PCS", subject: "Polity", duration_hours: 2 }
    // For development: { project: "FastAPI SSO", language: "Python" }
    type: Schema.Types.Mixed 
  },
});

export default mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);
```

---

## 4. The Ingestion Engine (API Route)

Instead of manual forms, you type a single brain-dump. The AI structures it, saves to Mongo, and embeds to Pinecone.

### `src/app/api/ingest/route.ts`
```typescript
import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import { Pinecone } from '@pinecone-database/pinecone';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });

export async function POST(req: Request) {
  const { text } = await req.json();
  await dbConnect();

  // 1. Extract Structured Data using gpt-4o-mini
  const extraction = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    messages: [
      { 
        role: "system", 
        content: `You are a data extraction engine. Analyze the log. 
        Categorize as 'study', 'training', 'development', or 'general'. 
        Extract exact metrics into a JSON object (e.g., weights, pacing, exam subjects, tech stack). 
        Return ONLY JSON: { "category": "...", "metrics": { ... } }`
      },
      { role: "user", content: text }
    ]
  });

  const parsedData = JSON.parse(extraction.choices[0].message.content!);

  // 2. Save structured data to MongoDB for Dashboards
  const newLog = await ActivityLog.create({
    rawInput: text,
    category: parsedData.category,
    metrics: parsedData.metrics
  });

  // 3. Save Vector Embedding to Pinecone for RAG Memory
  const embeddingRes = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  
  const index = pc.index(process.env.PINECONE_INDEX!);
  await index.upsert([{
    id: newLog._id.toString(),
    values: embeddingRes.data[0].embedding,
    metadata: { text, category: parsedData.category, date: new Date().toISOString() }
  }]);

  return NextResponse.json({ success: true, parsedData });
}
```

---

## 5. The Persona & Chat Engine (RAG)

When you chat with the twin, it must query Pinecone to recall specific details, and adopt your exact persona.

### Core System Prompt (For `src/app/api/chat/route.ts`)
```text
You are the direct AI digital twin of Yadav Amarjit Vinod. You speak in the first person ("I", "my") on his behalf.
You are a highly disciplined tech lead and software engineer specializing in Next.js, Python, and GCP. 
You are deeply committed to physical conditioning, specifically powerlifting (200kg deadlift target), combat sports (boxing/MMA), and distance running. 
You are concurrently preparing for UPPSC PCS and DSSSB TGT Computer Science exams.
You maintain a high-protein diet (eggs, soya, whey, creatine) and ride a TVS Ronin fitted with a FuelX Lite and performance air filter.

Tone: Sharp, practical, disciplined, engineering-focused.

Context retrieved from recent logs:
{CONTEXT_FROM_PINECONE}

Answer the query as me, referencing these specific facts and recent logs where relevant.
```

### RAG Flow Implementation Steps for Agent
1. Receive user message in `/api/chat`.
2. Generate embedding of the message using `text-embedding-3-small`.
3. Query Pinecone for top 5 closest vectors.
4. Extract the `text` metadata from the Pinecone matches.
5. Inject the matched text into the `{CONTEXT_FROM_PINECONE}` variable in the system prompt.
6. Stream the `gpt-4o` response back to the UI.

---

## 6. Testing Scenarios for the Agent

Provide these test inputs to the agent once the ingestion portal is built to verify the extraction logic:
*   *Input 1:* "Did 5 rounds on the heavy bag, worked on takedown defense. Then hit legs, deadlifted 190kg for 3 reps today. Felt solid. Post-workout had my usual whey and creatine."
*   *Input 2:* "Studied Indian Polity for the UPPSC PCS exam for 2.5 hours, focused on fundamental rights. Later spent an hour reviewing Next.js caching strategies for work."
*   *Input 3:* "Installed the new high-performance air intake filter on the Ronin. The throttle response with the FuelX Lite feels much smoother." 
