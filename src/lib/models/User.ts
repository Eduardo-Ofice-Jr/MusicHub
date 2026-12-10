import mongoose from 'mongoose';
const { Schema, model, models } = mongoose;

const UserSchema = new Schema(
  {
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'admin' },
    imageUrl: { type: String, default: '' },
    imageUpdatedAt: { type: Date, default: null },
    socialLinks: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true },
);

export const User = models.User || model('User', UserSchema);
