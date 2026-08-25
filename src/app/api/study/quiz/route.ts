import { NextResponse } from 'next/server';
import OpenAI from 'openai';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  subject: string;
}

const FALLBACK_QUIZZES: Record<string, QuizQuestion[]> = {
  'UPSC CAPF': [
    {
      id: 'q1',
      subject: 'Polity & Governance',
      question: 'Which Article of the Indian Constitution guarantees the Right to Constitutional Remedies?',
      options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
      correctAnswer: 3,
      explanation: 'Article 32 gives citizens the right to move the Supreme Court for the enforcement of Fundamental Rights.'
    },
    {
      id: 'q2',
      subject: 'Security & Defence',
      question: 'Which Central Armed Police Force (CAPF) is designated as the Border Guarding Force along the Indo-Tibetan Border?',
      options: ['BSF', 'ITBP', 'SSB', 'CRPF'],
      correctAnswer: 1,
      explanation: 'The Indo-Tibetan Border Police (ITBP) guards the Indo-China border from Karakoram Pass in Ladakh to Jachep La in Arunachal Pradesh.'
    },
    {
      id: 'q3',
      subject: 'Paper II English',
      question: 'In the UPSC CAPF Paper II format, what is the essential structure of a Counter Argument prompt?',
      options: [
        'Single paragraph opinion only',
        'Arguments For, Arguments Against, and Conclusion',
        'Summary of historical facts',
        'Poetic analysis'
      ],
      correctAnswer: 1,
      explanation: 'CAPF Counter Arguments require clear points FOR the motion, points AGAINST the motion, and a balanced concluding synthesis.'
    }
  ],
  'DSSSB TGT CS': [
    {
      id: 'q1',
      subject: 'Operating Systems',
      question: 'Which of the following conditions is NOT a necessary condition for a deadlock to occur?',
      options: ['Mutual Exclusion', 'Hold and Wait', 'Preemption', 'Circular Wait'],
      correctAnswer: 2,
      explanation: 'Deadlock requires NO PREEMPTION. If preemption is allowed, resources can be taken away to break the deadlock.'
    },
    {
      id: 'q2',
      subject: 'Data Structures',
      question: 'What is the worst-case time complexity of Quick Sort algorithm?',
      options: ['O(n log n)', 'O(n)', 'O(n^2)', 'O(log n)'],
      correctAnswer: 2,
      explanation: 'Quick Sort takes O(n^2) time in the worst case when the pivot chosen is consistently the smallest or largest element.'
    },
    {
      id: 'q3',
      subject: 'DBMS',
      question: 'A table is in 2NF if it is in 1NF and satisfies which of the following conditions?',
      options: [
        'No transitive functional dependency',
        'No partial functional dependency on primary key',
        'Every determinant is a candidate key',
        'No multi-valued dependencies'
      ],
      correctAnswer: 1,
      explanation: 'Second Normal Form (2NF) requires that all non-key attributes are fully functionally dependent on the entire primary key.'
    }
  ]
};

export async function POST(req: Request) {
  try {
    const { exam = 'UPSC CAPF', subject } = await req.json();
    const hasOpenAI = !!process.env.OPENAI_API_KEY;

    if (hasOpenAI) {
      try {
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const prompt = `Generate a 3-question active recall multiple choice quiz for exam prep: "${exam}"${subject ? ` focusing on subject: "${subject}"` : ''}.
Return JSON only:
{
  "questions": [
    {
      "id": "q1",
      "subject": "${subject || 'General'}",
      "question": "Question text here...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0, // 0-indexed number of correct option
      "explanation": "Detailed explanation why this answer is correct."
    }
  ]
}`;

        const res = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }]
        });

        const data = JSON.parse(res.choices[0].message.content || '{}');
        if (data.questions && Array.isArray(data.questions)) {
          return NextResponse.json({ success: true, questions: data.questions, mode: 'ai' });
        }
      } catch (err) {
        console.error("OpenAI Quiz generation failed, falling back to static:", err);
      }
    }

    // Fallback quiz generator
    const questions = FALLBACK_QUIZZES[exam] || FALLBACK_QUIZZES['UPSC CAPF'];
    return NextResponse.json({ success: true, questions, mode: 'mock' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
