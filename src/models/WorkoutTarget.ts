import mongoose, { Schema, Document } from 'mongoose';

export interface IWorkoutTarget extends Document {
  name: string; // e.g. "Running", "Crunches", "Bench Press"
  category: 'strength' | 'endurance' | 'calisthenics' | 'cardio';
  currentValue: number;
  targetValue: number;
  unit: string; // e.g. "km", "reps", "kg", "mins"
  createdAt?: Date;
  updatedAt?: Date;
}

const WorkoutTargetSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    category: { type: String, enum: ['strength', 'endurance', 'calisthenics', 'cardio'], default: 'strength' },
    currentValue: { type: Number, default: 0 },
    targetValue: { type: Number, default: 100 },
    unit: { type: String, default: 'reps' }
  },
  { timestamps: true }
);

export default mongoose.models.WorkoutTarget || mongoose.model<IWorkoutTarget>('WorkoutTarget', WorkoutTargetSchema);
