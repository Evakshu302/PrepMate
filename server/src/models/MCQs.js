import mongoose from 'mongoose';

const mcqsSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subjects',
      required: [true, 'Subject is required'],
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topics',
      default: null,
    },
    question: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    options: {
      type: [{ type: String, trim: true }],
      required: [true, 'Options are required'],
      validate: {
        validator: (value) =>
          Array.isArray(value) && value.length === 4 && value.every((opt) => typeof opt === 'string' && opt.trim().length > 0),
        message: 'Exactly 4 non-empty options are required',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: [true, 'Correct option index is required'],
      min: [0, 'correctOptionIndex must be between 0 and 3'],
      max: [3, 'correctOptionIndex must be between 0 and 3'],
      validate: {
        validator: Number.isInteger,
        message: 'correctOptionIndex must be an integer between 0 and 3',
      },
    },
    explanation: {
      type: String,
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

mcqsSchema.index({ subject: 1 });
mcqsSchema.index({ subject: 1, topic: 1 });
mcqsSchema.index({ difficulty: 1 });
mcqsSchema.index({ isActive: 1 });

export const MCQs = mongoose.models.MCQs || mongoose.model('MCQs', mcqsSchema);
export default MCQs;
