import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import WorkoutTarget from '@/models/WorkoutTarget';
import fs from 'fs';
import path from 'path';

const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/mock_db.json');
const MOCK_TARGETS_PATH = path.join(process.cwd(), 'src/lib/mock_workout_targets.json');

const DEFAULT_TARGETS = [
  { _id: 'target_1', name: 'Running', category: 'endurance', currentValue: 5, targetValue: 10, unit: 'km' },
  { _id: 'target_2', name: 'Crunches', category: 'calisthenics', currentValue: 50, targetValue: 150, unit: 'reps' },
  { _id: 'target_3', name: 'Bench Press', category: 'strength', currentValue: 70, targetValue: 100, unit: 'kg' },
  { _id: 'target_4', name: 'Walking', category: 'cardio', currentValue: 4000, targetValue: 10000, unit: 'steps' }
];

function getMockTrainingLogs(): any[] {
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

function getMockTargets(): any[] {
  if (fs.existsSync(MOCK_TARGETS_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(MOCK_TARGETS_PATH, 'utf-8'));
    } catch (e) {
      return DEFAULT_TARGETS;
    }
  }
  return DEFAULT_TARGETS;
}

export async function GET() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    let logs: any[] = [];
    let targets: any[] = [];

    if (hasMongo) {
      try {
        await dbConnect();
        logs = await ActivityLog.find({ category: 'training' }).sort({ date: -1 });
        targets = await WorkoutTarget.find().sort({ createdAt: -1 });
        if (targets.length === 0) targets = DEFAULT_TARGETS;
      } catch (err) {
        console.error("MongoDB fetch in beast review failed, using mock data:", err);
        logs = getMockTrainingLogs();
        targets = getMockTargets();
      }
    } else {
      logs = getMockTrainingLogs();
      targets = getMockTargets();
    }

    const targetsSummary = targets.map((t: any) => ({
      name: t.name,
      category: t.category,
      currentValue: t.currentValue || 0,
      targetValue: t.targetValue || 100,
      unit: t.unit || 'reps',
      progressPercent: Math.round(((t.currentValue || 0) / (t.targetValue || 100)) * 100)
    }));

    let tojiReview = '';

    if (hasOpenAI) {
      try {
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const prompt = `You are Toji Fushiguro from Jujutsu Kaisen (Mercenary of Heavenly Restriction, pure physical supremacy, zero cursed energy).
Review Yadav Amarjit Vinod's custom physical workout targets and recent workout logs:

User Defined Workout Targets & Achievements:
${targetsSummary.map(t => `- ${t.name}: ${t.currentValue} / ${t.targetValue} ${t.unit} (${t.progressPercent}% achieved)`).join('\n')}

Total Workouts Logged: ${logs.length}
Recent Workout Log Snippets:
${logs.slice(0, 5).map(l => `- "${l.rawInput}"`).join('\n') || 'No recent workouts logged yet.'}

Task: Write a strict, brutal, and motivating workout evaluation in Toji Fushiguro's voice inspecting his custom exercises (Running, Walking, Crunches, Gym Lifts, etc.).
Use Markdown formatting:
- ### 🗡️ TOJI'S RUTHLESS VERDICT
- **Custom Exercises Critique (Running, Crunches, Gym Lifts, etc.)**
- **Toji's Direct Orders for Next Session**

Keep it sharp, sarcastic, strict, and commanding.`;

        const res = await openai.chat.completions.create({
          model: 'gpt-4o',
          messages: [{ role: 'user', content: prompt }]
        });
        tojiReview = res.choices[0].message.content || '';
      } catch (e) {
        console.error("OpenAI Beast Review failed, using mock review:", e);
      }
    }

    if (!tojiReview) {
      if (logs.length === 0 && targets.length === 0) {
        tojiReview = `### 🗡️ TOJI'S RUTHLESS VERDICT\n\nNo workouts logged. Zero physical targets defined.\n\nYou talk about physical conditioning, but your database is empty. Add your workout targets (Running, Walking, Crunches, Gym lifts) and hit the gym now.`;
      } else {
        const topTarget = targetsSummary[0] || { name: 'Running', currentValue: 5, targetValue: 10, unit: 'km' };
        tojiReview = `### 🗡️ TOJI'S RUTHLESS VERDICT\n\n**Custom Workout Targets Review:**\n${targetsSummary.map(t => `- **${t.name}:** Current ${t.currentValue} ${t.unit} / Goal: ${t.targetValue} ${t.unit} (${t.progressPercent}% achieved)`).join('\n')}\n\n**Direct Orders:** Push past your limits. No hesitation, no excuses. Make your targets look easy.`;
      }
    }

    return NextResponse.json({
      success: true,
      targets: targetsSummary,
      tojiReview
    });

  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
