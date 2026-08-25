import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import dbConnect from '@/lib/mongodb';
import StudyTopic from '@/models/StudyTopic';
import ActivityLog from '@/models/ActivityLog';
import { INITIAL_SYLLABUS, SyllabusTopicItem } from '@/lib/syllabusSeed';

// Helper to calculate statistics
function calculateExamStats(topics: SyllabusTopicItem[]) {
  const capfTopics = topics.filter(t => t.exam === 'UPSC CAPF');
  const dsssbTopics = topics.filter(t => t.exam === 'DSSSB TGT CS');

  const calcReadiness = (items: SyllabusTopicItem[]) => {
    if (items.length === 0) return 0;
    const score = items.reduce((acc, curr) => {
      if (curr.status === 'mastered') return acc + 1;
      if (curr.status === 'in_progress') return acc + 0.5;
      return acc;
    }, 0);
    return Math.round((score / items.length) * 100);
  };

  const calcSubjectBreakdown = (items: SyllabusTopicItem[]) => {
    const subjects: Record<string, { total: number; completed: number; hours: number }> = {};
    items.forEach(item => {
      if (!subjects[item.subject]) {
        subjects[item.subject] = { total: 0, completed: 0, hours: 0 };
      }
      subjects[item.subject].total += 1;
      if (item.status === 'mastered') subjects[item.subject].completed += 1;
      if (item.status === 'in_progress') subjects[item.subject].completed += 0.5;
      subjects[item.subject].hours += item.hoursSpent || 0;
    });
    return Object.entries(subjects).map(([subject, data]) => ({
      subject,
      total: data.total,
      completed: Math.round(data.completed),
      percentage: Math.round((data.completed / data.total) * 100),
      hours: data.hours
    }));
  };

  return {
    capf: {
      readiness: calcReadiness(capfTopics),
      totalTopics: capfTopics.length,
      mastered: capfTopics.filter(t => t.status === 'mastered').length,
      inProgress: capfTopics.filter(t => t.status === 'in_progress').length,
      uncovered: capfTopics.filter(t => t.status === 'uncovered').length,
      subjects: calcSubjectBreakdown(capfTopics)
    },
    // Also include 'uppsc' alias for smooth component compatibility
    uppsc: {
      readiness: calcReadiness(capfTopics),
      totalTopics: capfTopics.length,
      mastered: capfTopics.filter(t => t.status === 'mastered').length,
      inProgress: capfTopics.filter(t => t.status === 'in_progress').length,
      uncovered: capfTopics.filter(t => t.status === 'uncovered').length,
      subjects: calcSubjectBreakdown(capfTopics)
    },
    dsssb: {
      readiness: calcReadiness(dsssbTopics),
      totalTopics: dsssbTopics.length,
      mastered: dsssbTopics.filter(t => t.status === 'mastered').length,
      inProgress: dsssbTopics.filter(t => t.status === 'in_progress').length,
      uncovered: dsssbTopics.filter(t => t.status === 'uncovered').length,
      subjects: calcSubjectBreakdown(dsssbTopics)
    }
  };
}

export async function GET() {
  try {
    const hasMongo = !!process.env.MONGODB_URI;
    let topics: SyllabusTopicItem[] = [];
    let recentLogs: any[] = [];

    if (hasMongo) {
      try {
        await dbConnect();
        // Seed database if empty
        const count = await StudyTopic.countDocuments();
        if (count === 0) {
          await StudyTopic.insertMany(INITIAL_SYLLABUS);
        }
        topics = await StudyTopic.find();
        recentLogs = await ActivityLog.find({ category: 'study' }).sort({ date: -1 }).limit(10);
      } catch (e) {
        topics = INITIAL_SYLLABUS;
      }
    } else {
      topics = INITIAL_SYLLABUS;
    }

    const stats = calculateExamStats(topics);

    // Identify weak or priority topics for today
    const weakTopicsCAPF = topics
      .filter(t => t.exam === 'UPSC CAPF' && t.status !== 'mastered')
      .slice(0, 2)
      .map(t => `${t.subject}: ${t.title}`);

    const weakTopicsDSSSB = topics
      .filter(t => t.exam === 'DSSSB TGT CS' && t.status !== 'mastered')
      .slice(0, 2)
      .map(t => `${t.subject}: ${t.title}`);

    return NextResponse.json({
      success: true,
      stats,
      topics,
      dailyTarget: {
        capfFocus: weakTopicsCAPF,
        dsssbFocus: weakTopicsDSSSB,
        suggestedHours: 3.5,
        recommendation: "Focus first on UPSC CAPF Polity & Security Topics followed by DSSSB TGT Deadlocks & Synchronization."
      }
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { topicTitle, action, hoursSpent } = await req.json();
    const hasMongo = !!process.env.MONGODB_URI;

    if (hasMongo && topicTitle) {
      try {
        await dbConnect();
        const topic = await StudyTopic.findOne({ title: topicTitle });
        if (topic) {
          if (action === 'toggle_status') {
            const nextStatus = topic.status === 'uncovered' ? 'in_progress' : topic.status === 'in_progress' ? 'mastered' : 'uncovered';
            topic.status = nextStatus;
          }
          if (hoursSpent) {
            topic.hoursSpent += hoursSpent;
            topic.reviewCount += 1;
            topic.lastReviewed = new Date();
          }
          await topic.save();
        }
      } catch (err) {
        console.error("MongoDB topic update error:", err);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
