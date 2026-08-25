import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import ActivityLog from '@/models/ActivityLog';
import StudyTopic from '@/models/StudyTopic';
import fs from 'fs';
import path from 'path';

const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/mock_db.json');

export async function POST() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;

    // Reset local mock json file
    fs.mkdirSync(path.dirname(MOCK_DB_PATH), { recursive: true });
    fs.writeFileSync(MOCK_DB_PATH, JSON.stringify([], null, 2));

    // Reset MongoDB collections if connected
    if (hasMongo) {
      try {
        await dbConnect();
        await ActivityLog.deleteMany({});
        await StudyTopic.updateMany({}, {
          status: 'uncovered',
          hoursSpent: 0,
          reviewCount: 0,
          lastReviewed: undefined
        });
      } catch (err) {
        console.error("MongoDB cleanup error:", err);
      }
    }

    return NextResponse.json({ success: true, message: 'All test data wiped. Database reset to fresh clean slate.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
