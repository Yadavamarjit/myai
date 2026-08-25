export interface SyllabusTopicItem {
  id?: string;
  title: string;
  exam: 'UPSC CAPF' | 'DSSSB TGT CS';
  subject: string;
  status: 'uncovered' | 'in_progress' | 'mastered';
  hoursSpent: number;
  lastReviewed?: string;
  reviewCount: number;
}

export const INITIAL_SYLLABUS: SyllabusTopicItem[] = [
  // --- UPSC CAPF (AC) ---
  // Polity & Governance
  { title: 'Making of the Constitution & Drafting Committee', exam: 'UPSC CAPF', subject: 'Polity & Governance', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Preamble & Fundamental Rights', exam: 'UPSC CAPF', subject: 'Polity & Governance', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Directive Principles & Fundamental Duties', exam: 'UPSC CAPF', subject: 'Polity & Governance', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Union Executive & Parliament', exam: 'UPSC CAPF', subject: 'Polity & Governance', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Judiciary & Constitutional Bodies', exam: 'UPSC CAPF', subject: 'Polity & Governance', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // Security & Defence
  { title: 'Internal Security & Paramilitary Forces', exam: 'UPSC CAPF', subject: 'Security & Defence', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Border Management & Cyber Security', exam: 'UPSC CAPF', subject: 'Security & Defence', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'National & International Security Affairs', exam: 'UPSC CAPF', subject: 'Security & Defence', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // History & Geography
  { title: 'Modern Freedom Movement (1857-1947)', exam: 'UPSC CAPF', subject: 'Indian History', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Ancient India & Indus Valley', exam: 'UPSC CAPF', subject: 'Indian History', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Medieval India & Mughal Era', exam: 'UPSC CAPF', subject: 'Indian History', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Indian Physical Features & Rivers', exam: 'UPSC CAPF', subject: 'Geography', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Climatology & World Geography', exam: 'UPSC CAPF', subject: 'Geography', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // Economy & Science
  { title: 'Indian Economy & Fiscal Policy', exam: 'UPSC CAPF', subject: 'Economy', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'General Science & Applied Technology', exam: 'UPSC CAPF', subject: 'General Science', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'General Mental Ability & Reasoning', exam: 'UPSC CAPF', subject: 'Mental Ability', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // Paper II English
  { title: 'Essay Writing (Polity & Security)', exam: 'UPSC CAPF', subject: 'Paper II English', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Counter Arguments & Report Writing', exam: 'UPSC CAPF', subject: 'Paper II English', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Precis Writing & Comprehension', exam: 'UPSC CAPF', subject: 'Paper II English', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // --- DSSSB TGT Computer Science ---
  // Operating Systems
  { title: 'Process Scheduling & Synchronization', exam: 'DSSSB TGT CS', subject: 'Operating Systems', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Deadlocks & Memory Paging', exam: 'DSSSB TGT CS', subject: 'Operating Systems', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'File Systems & Virtual Memory', exam: 'DSSSB TGT CS', subject: 'Operating Systems', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // Data Structures & Algorithms
  { title: 'Arrays, Linked Lists, Stacks & Queues', exam: 'DSSSB TGT CS', subject: 'Data Structures', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Trees, BST & Graph Algorithms', exam: 'DSSSB TGT CS', subject: 'Data Structures', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Sorting & Searching Time Complexity', exam: 'DSSSB TGT CS', subject: 'Data Structures', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // DBMS & Networks
  { title: 'SQL Joins & Relational Algebra', exam: 'DSSSB TGT CS', subject: 'DBMS', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Normalization (1NF to BCNF)', exam: 'DSSSB TGT CS', subject: 'DBMS', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Transaction Processing & ER Diagrams', exam: 'DSSSB TGT CS', subject: 'DBMS', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'TCP/IP & OSI Model Layers', exam: 'DSSSB TGT CS', subject: 'Computer Networks', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'IP Addressing & Subnetting', exam: 'DSSSB TGT CS', subject: 'Computer Networks', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },

  // Programming
  { title: 'Python OOP & C++ Fundamentals', exam: 'DSSSB TGT CS', subject: 'Programming', status: 'uncovered', hoursSpent: 0, reviewCount: 0 },
  { title: 'Web Technologies (HTML, CSS, JS)', exam: 'DSSSB TGT CS', subject: 'Programming', status: 'uncovered', hoursSpent: 0, reviewCount: 0 }
];
