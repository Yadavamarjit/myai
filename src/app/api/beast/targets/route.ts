import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import WorkoutTarget from '@/models/WorkoutTarget';
import fs from 'fs';
import path from 'path';

const MOCK_TARGETS_PATH = path.join(process.cwd(), 'src/lib/mock_workout_targets.json');

const DEFAULT_TARGETS = [
  { _id: 'target_1', name: 'Running', category: 'endurance', currentValue: 5, targetValue: 10, unit: 'km' },
  { _id: 'target_2', name: 'Crunches', category: 'calisthenics', currentValue: 50, targetValue: 150, unit: 'reps' },
  { _id: 'target_3', name: 'Bench Press', category: 'strength', currentValue: 70, targetValue: 100, unit: 'kg' },
  { _id: 'target_4', name: 'Walking', category: 'cardio', currentValue: 4000, targetValue: 10000, unit: 'steps' }
];

function getMockTargets() {
  if (fs.existsSync(MOCK_TARGETS_PATH)) {
    try {
      const data = fs.readFileSync(MOCK_TARGETS_PATH, 'utf-8');
      return JSON.parse(data);
    } catch (e) {
      return DEFAULT_TARGETS;
    }
  }
  fs.writeFileSync(MOCK_TARGETS_PATH, JSON.stringify(DEFAULT_TARGETS, null, 2));
  return DEFAULT_TARGETS;
}

function saveMockTargets(targets: any[]) {
  try {
    fs.writeFileSync(MOCK_TARGETS_PATH, JSON.stringify(targets, null, 2));
  } catch (e) {
    console.error("Failed to save mock workout targets:", e);
  }
}

export async function GET() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;
    if (hasMongo) {
      try {
        await dbConnect();
        let targets = await WorkoutTarget.find().sort({ createdAt: -1 });
        if (targets.length === 0) {
          // Seed default custom targets
          targets = await WorkoutTarget.insertMany(DEFAULT_TARGETS.map(t => {
            const { _id, ...rest } = t;
            return rest;
          }));
        }
        return NextResponse.json({ success: true, targets });
      } catch (err) {
        console.error("MongoDB fetch workout targets failed, falling back to mock:", err);
      }
    }
    const mockTargets = getMockTargets();
    return NextResponse.json({ success: true, targets: mockTargets });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, category, currentValue, targetValue, unit } = await req.json();
    if (!name || !targetValue) {
      return NextResponse.json({ success: false, error: 'Name and target value are required' }, { status: 400 });
    }

    const hasMongo = !!process.env.MONGODB_URI;
    if (hasMongo) {
      try {
        await dbConnect();
        const newTarget = await WorkoutTarget.create({
          name: name.trim(),
          category: category || 'strength',
          currentValue: Number(currentValue) || 0,
          targetValue: Number(targetValue),
          unit: unit || 'reps'
        });
        return NextResponse.json({ success: true, target: newTarget });
      } catch (err) {
        console.error("MongoDB create workout target failed, using mock:", err);
      }
    }

    const mockTargets = getMockTargets();
    const newMockTarget = {
      _id: 'target_' + Date.now(),
      name: name.trim(),
      category: category || 'strength',
      currentValue: Number(currentValue) || 0,
      targetValue: Number(targetValue),
      unit: unit || 'reps',
      createdAt: new Date().toISOString()
    };
    mockTargets.unshift(newMockTarget);
    saveMockTargets(mockTargets);

    return NextResponse.json({ success: true, target: newMockTarget });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { targetId } = await req.json();
    if (!targetId) {
      return NextResponse.json({ success: false, error: 'Target ID is required' }, { status: 400 });
    }

    const hasMongo = !!process.env.MONGODB_URI;
    if (hasMongo) {
      try {
        await dbConnect();
        await WorkoutTarget.findByIdAndDelete(targetId);
        return NextResponse.json({ success: true });
      } catch (err) {
        console.error("MongoDB delete workout target failed, using mock:", err);
      }
    }

    let mockTargets = getMockTargets();
    mockTargets = mockTargets.filter((t: any) => t._id !== targetId);
    saveMockTargets(mockTargets);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
