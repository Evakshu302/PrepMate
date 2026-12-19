import mongoose from 'mongoose';

const notificationsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      maxlength: [1000, 'Message must be at most 1000 characters'],
    },
    type: {
      type: String,
      enum: ['info', 'success', 'warning', 'error'],
      default: 'info',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    link: {
      type: String,
      trim: true,
      maxlength: [500, 'Link must be at most 500 characters'],
    },
  },
  { timestamps: true },
);

notificationsSchema.index({ user: 1, isRead: 1, createdAt: -1 });
notificationsSchema.index({ user: 1, createdAt: -1 });

export const Notifications = mongoose.models.Notifications || mongoose.model('Notifications', notificationsSchema);
export default Notifications;
