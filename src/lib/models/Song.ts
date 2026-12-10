import mongoose from 'mongoose';
const { Schema, model, models } = mongoose;

const SongSchema = new Schema(
  {
    title: { type: String, required: true },
    fileKey: { type: String, required: true }, // songs/{uuid}.mp3
    originalFileName: { type: String, default: '' },
    coverUrl: { type: String, default: '' },
    releasedAt: { type: Date, default: Date.now },
    downloads: { type: Number, default: 0 },
    plays: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Song = models.Song || model('Song', SongSchema);
