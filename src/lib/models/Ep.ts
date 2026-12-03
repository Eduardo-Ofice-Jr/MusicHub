import mongoose from 'mongoose';
const { Schema, model, models } = mongoose;

const EpSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    fileKey: { type: String, required: true }, // eps/uuid/nome.ext
    originalFileName: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    fileType: { type: String, default: 'application/octet-stream' },
    trackCount: { type: Number, default: 0 },
    coverUrl: { type: String, default: '' },
    releasedAt: { type: Date, default: Date.now },
    downloads: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Ep = models.Ep || model('Ep', EpSchema);
