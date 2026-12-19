import mongoose from 'mongoose';

export const BOOKMARK_MODEL_MAP = {
  question: 'Questions',
  topic: 'Topics',
  company: 'Companies',
  subject: 'Subjects',
  roadmap: 'Roadmaps',
};

const bookmarksSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    itemType: {
      type: String,
      enum: Object.keys(BOOKMARK_MODEL_MAP),
      required: [true, 'Item type is required'],
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Item ID is required'],
    },
  },
  { timestamps: true },
);

bookmarksSchema.virtual('item', {
  ref: (doc) => BOOKMARK_MODEL_MAP[doc.itemType],
  localField: 'itemId',
  foreignField: '_id',
  justOne: true,
});

bookmarksSchema.index({ itemId: 1 });
bookmarksSchema.index({ user: 1, createdAt: -1 });
bookmarksSchema.index({ user: 1, itemType: 1, itemId: 1 }, { unique: true });

export const Bookmarks = mongoose.models.Bookmarks || mongoose.model('Bookmarks', bookmarksSchema);
export default Bookmarks;
