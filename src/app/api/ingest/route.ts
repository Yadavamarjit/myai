import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import StudyTopic from '@/models/StudyTopic';
import { Pinecone } from '@pinecone-database/pinecone';
import fs from 'fs';
import path from 'path';

// Path for mock database persistence
const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/mock_db.json');

async function syncStudyTopic(category: string, metrics: any) {
  if (category !== 'study' || !metrics) return;
  try {
    const subjectName = metrics.subject;
    const topicName = metrics.topic;
    const hours = parseFloat(metrics.duration_hours) || 1.0;

    if (subjectName || topicName) {
      let topic = null;
      if (topicName) {
        const cleanTopic = topicName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        topic = await StudyTopic.findOne({ title: new RegExp(cleanTopic, 'i') });
      }
      if (!topic && subjectName) {
        const cleanSub = subjectName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        topic = await StudyTopic.findOne({ subject: new RegExp(cleanSub, 'i') });
      }
      if (topic) {
        topic.hoursSpent = (topic.hoursSpent || 0) + hours;
        topic.reviewCount = (topic.reviewCount || 0) + 1;
        if (topic.status === 'uncovered') topic.status = 'in_progress';
        topic.lastReviewed = new Date();
        await topic.save();
      }
    }
  } catch (e) {
    console.error("Failed to auto-sync study topic:", e);
  }
}

// Helper to get mock data
function getMockData() {
  if (!fs.existsSync(MOCK_DB_PATH)) {
    const initialRecords: any[] = [];
    fs.mkdirSync(path.dirname(MOCK_DB_PATH), { recursive: true });
    fs.writeFileSync(MOCK_DB_PATH, JSON.stringify(initialRecords, null, 2));
    return initialRecords;
  }
  try {
    const raw = fs.readFileSync(MOCK_DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

// Helper to save mock data
function saveMockData(records: any[]) {
  fs.mkdirSync(path.dirname(MOCK_DB_PATH), { recursive: true });
  fs.writeFileSync(MOCK_DB_PATH, JSON.stringify(records, null, 2));
}

// Heuristic fallback extractor
function mockExtract(text: string) {
  const lowercase = text.toLowerCase();
  
  // 1. Fitness / Training Micro-Extraction
  if (lowercase.includes('deadlift') || lowercase.includes('heavy bag') || lowercase.includes('workout') || lowercase.includes('legs') || lowercase.includes('training') || lowercase.includes('running') || lowercase.includes('pushups') || lowercase.includes('gym')) {
    const weightMatch = text.match(/(\d+)\s*(?:kg|lbs|pounds)/i);
    const repsMatch = text.match(/(\d+)\s*(?:reps|rep|pushups|push-ups|situps|pullups)/i);
    const distMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:km|miles|k)/i);
    const timeMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:mins|min|minutes|hrs|hours|hr)/i);

    let durationMins = 30;
    let timeInferred = true;
    if (timeMatch) {
      const val = parseFloat(timeMatch[1]);
      durationMins = timeMatch[0].includes('h') ? val * 60 : val;
      timeInferred = false;
    }

    return {
      category: 'training',
      metrics: {
        activity_type: lowercase.includes('running') ? 'running' : lowercase.includes('pushups') ? 'calisthenics' : 'gym',
        exercise: lowercase.includes('deadlift') ? 'deadlift' : lowercase.includes('pushups') ? 'pushups' : lowercase.includes('running') ? 'running' : 'workout',
        weight_kg: weightMatch ? parseInt(weightMatch[1]) : (lowercase.includes('deadlift') ? 190 : 0),
        reps: repsMatch ? parseInt(repsMatch[1]) : (lowercase.includes('pushups') ? 50 : 0),
        distance_km: distMatch ? parseFloat(distMatch[1]) : (lowercase.includes('running') ? 5 : 0),
        duration_mins: durationMins,
        time_inferred: timeInferred
      }
    };
  }
  
  // 2. Study Session Micro-Extraction
  if (lowercase.includes('polity') || lowercase.includes('constitution') || lowercase.includes('rights') || lowercase.includes('capf') || lowercase.includes('study') || lowercase.includes('studied') || lowercase.includes('tgt') || lowercase.includes('os') || lowercase.includes('deadlocks') || lowercase.includes('dbms') || lowercase.includes('exam')) {
    const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr)/i);
    const minsMatch = text.match(/(\d+)\s*(?:mins|min|minutes)/i);

    let durationHours = 1.0;
    let timeInferred = true;

    if (hoursMatch) {
      durationHours = parseFloat(hoursMatch[1]);
      timeInferred = false;
    } else if (minsMatch) {
      durationHours = parseFloat(minsMatch[1]) / 60;
      timeInferred = false;
    }

    const isDSSSB = lowercase.includes('tgt') || lowercase.includes('deadlocks') || lowercase.includes('os') || lowercase.includes('dbms') || lowercase.includes('c++') || lowercase.includes('python');
    const exam = isDSSSB ? 'DSSSB TGT CS' : 'UPSC CAPF';
    
    let subject = isDSSSB ? 'Operating Systems' : 'Polity & Governance';
    let topic = 'Making of the Constitution & Drafting Committee';

    if (lowercase.includes('constitution')) {
      subject = 'Polity & Governance';
      topic = 'Making of the Constitution & Drafting Committee';
    } else if (lowercase.includes('rights')) {
      subject = 'Polity & Governance';
      topic = 'Preamble & Fundamental Rights';
    } else if (lowercase.includes('deadlocks') || lowercase.includes('os')) {
      subject = 'Operating Systems';
      topic = 'Deadlocks & Memory Paging';
    } else if (lowercase.includes('sql') || lowercase.includes('dbms')) {
      subject = 'DBMS';
      topic = 'SQL Joins & Relational Algebra';
    }

    return {
      category: 'study',
      metrics: {
        exam,
        subject,
        topic,
        duration_hours: durationHours,
        time_inferred: timeInferred
      }
    };
  }
  
  // 3. Development / Code
  if (lowercase.includes('next.js') || lowercase.includes('python') || lowercase.includes('fastapi') || lowercase.includes('gcp') || lowercase.includes('development') || lowercase.includes('code') || lowercase.includes('build')) {
    const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr)/i);
    return {
      category: 'development',
      metrics: {
        project: "Personal Twin Ingestion",
        tech: lowercase.includes('next.js') ? ["Next.js"] : ["Python"],
        duration_hours: hoursMatch ? parseFloat(hoursMatch[1]) : 2.0,
        time_inferred: !hoursMatch
      }
    };
  }
  
  // General fallback
  return {
    category: 'general',
    metrics: {
      raw_notes: text,
      extracted_at: new Date().toISOString()
    }
  };
}

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    if (!text || text.trim() === '') {
      return NextResponse.json({ success: false, error: 'Text input is required' }, { status: 400 });
    }

    const hasMongo = !!process.env.MONGODB_URI;
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    const hasPinecone = !!process.env.PINECONE_API_KEY && !!process.env.PINECONE_INDEX;

    let parsedData;
    let savedLogId;

    if (hasMongo && hasOpenAI) {
      try {
        await dbConnect();
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

        // 1. Extract Micro-Level Structured Data using gpt-4o-mini
        const extraction = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            { 
              role: "system", 
              content: `You are a micro-level data extraction engine. Analyze the log.
Categorize as 'study', 'training', 'development', or 'general'.

If category is 'study':
- exam: "UPSC CAPF" or "DSSSB TGT CS"
- subject: e.g. "Polity & Governance", "Indian History", "Operating Systems", "DBMS", "Data Structures", "Security & Defence"
- topic: micro-level topic (e.g. "Making of the Constitution & Drafting Committee", "Preamble & Fundamental Rights", "Deadlocks & Memory Paging", "SQL Joins & Relational Algebra")
- duration_hours: numeric hours spent (e.g. 2.0). If duration is NOT explicitly mentioned in the text, set duration_hours to 1.0 and time_inferred to true.
- time_inferred: boolean (true if time was omitted in text, false if explicit time was given)

If category is 'training':
- activity_type: "running", "gym", "calisthenics", or "combat"
- exercise: e.g. "pushups", "deadlift", "running", "heavy bag"
- reps: numeric count of reps if applicable
- distance_km: numeric distance in km if applicable
- weight_kg: numeric weight in kg if applicable
- duration_mins: numeric duration in minutes. If omitted, default to 30 and set time_inferred to true.
- time_inferred: boolean

Return ONLY valid JSON with format: { "category": "...", "metrics": { ... } }`
            },
            { role: "user", content: text }
          ]
        });

        parsedData = JSON.parse(extraction.choices[0].message.content || '{}');

        // 2. Save structured data to MongoDB for Dashboards
        const newLog = await ActivityLog.create({
          rawInput: text,
          category: parsedData.category || 'general',
          metrics: parsedData.metrics || {},
          date: new Date()
        });
        savedLogId = newLog._id.toString();

        // 2.5 Auto sync micro-topic progress
        await syncStudyTopic(parsedData.category, parsedData.metrics);

        // 3. Save Vector Embedding to Pinecone if available
        if (hasPinecone) {
          try {
            const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
            const embeddingRes = await openai.embeddings.create({
              model: 'text-embedding-3-small',
              input: text,
            });
            
            const index = pc.index(process.env.PINECONE_INDEX!);
            await index.upsert({
              records: [{
                id: savedLogId,
                values: embeddingRes.data[0].embedding,
                metadata: { text, category: parsedData.category, date: new Date().toISOString() }
              }]
            });
          } catch (pcErr) {
            console.error("Pinecone upsert failed, continuing:", pcErr);
          }
        }
      } catch (dbAiErr) {
        console.error("Real DB or AI extraction failed, falling back to mock:", dbAiErr);
        parsedData = null;
      }
    }

    // Run Mock/Local persistence if not completed via cloud integrations
    if (!parsedData) {
      parsedData = mockExtract(text);
      const mockRecords = getMockData();
      
      const newMockLog = {
        _id: "mock-" + Math.random().toString(36).substring(2, 9),
        rawInput: text,
        category: parsedData.category,
        date: new Date().toISOString(),
        metrics: parsedData.metrics
      };
      
      mockRecords.push(newMockLog);
      saveMockData(mockRecords);
      savedLogId = newMockLog._id;
    }

    return NextResponse.json({ 
      success: true, 
      parsedData, 
      id: savedLogId,
      mode: (hasMongo && hasOpenAI) ? "production" : "mock" 
    });
  } catch (error: any) {
    console.error("Ingestion API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// GET route to fetch all logs
export async function GET() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;
    let logs = [];

    if (hasMongo) {
      try {
        await dbConnect();
        logs = await ActivityLog.find().sort({ date: -1 }).limit(100);
      } catch (err) {
        console.error("MongoDB fetch failed, fetching mocks instead:", err);
        logs = getMockData();
      }
    } else {
      logs = getMockData();
    }

    return NextResponse.json({ success: true, logs });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
