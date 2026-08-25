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
    // For training: { type: "powerlifting", exercise: "deadlift", weight: 200, unit: "kg", reps: 3 }
    // For study: { exam: "UPPSC PCS", subject: "Polity", duration_hours: 2 }
    // For development: { project: "FastAPI SSO", language: "Python" }
    type: Schema.Types.Mixed 
  },
});

// Avoid OverwriteModelError in Next.js development hot reloading
const ActivityLog = mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);

export default ActivityLog;
