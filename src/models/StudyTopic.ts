import mongoose, { Schema } from 'mongoose';

const StudyTopicSchema = new Schema({
  title: { type: String, required: true },
  exam: { 
    type: String, 
    enum: ['UPSC CAPF', 'DSSSB TGT CS'], 
    required: true 
  },
  subject: { type: String, required: true }, // e.g. "Indian Polity", "Operating Systems"
  status: { 
    type: String, 
    enum: ['uncovered', 'in_progress', 'mastered'], 
    default: 'uncovered' 
  },
  hoursSpent: { type: Number, default: 0 },
  lastReviewed: { type: Date },
  reviewCount: { type: Number, default: 0 },
});

const StudyTopic = mongoose.models.StudyTopic || mongoose.model('StudyTopic', StudyTopicSchema);

export default StudyTopic;
