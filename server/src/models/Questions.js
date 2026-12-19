import mongoose from 'mongoose';

const exampleSchema = new mongoose.Schema(
  {
    input: { type: String, required: [true, 'Example input is required'] },
    output: { type: String, required: [true, 'Example output is required'] },
    explanation: { type: String, trim: true },
  },
  { _id: false },
);

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, required: [true, 'Test case input is required'] },
    expectedOutput: { type: String, required: [true, 'Test case expectedOutput is required'] },
    isHidden: { type: Boolean, default: true },
  },
  { _id: false },
);

const questionsSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [200, 'Slug must be at most 200 characters'],
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topics',
      required: [true, 'Topic is required'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: [true, 'Difficulty is required'],
    },
    companies: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    constraints: {
      type: String,
      trim: true,
    },
    examples: {
      type: [exampleSchema],
      default: [],
    },
    hints: {
      type: [String],
      default: [],
    },
    editorial: {
      type: String,
      trim: true,
    },
    // Hidden test cases must never be returned in public question reads.
    testCases: {
      type: [testCaseSchema],
      select: false,
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    acceptedRate: {
      type: Number,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.testCases;
        return ret;
      },
    },
  },
);

questionsSchema.index({ topic: 1 });
questionsSchema.index({ difficulty: 1 });
questionsSchema.index({ isActive: 1, difficulty: 1, topic: 1 });
questionsSchema.index({ title: 'text', description: 'text' });

export const Questions = mongoose.models.Questions || mongoose.model('Questions', questionsSchema);
export default Questions;
