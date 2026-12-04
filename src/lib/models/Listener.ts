import mongoose from 'mongoose';
const { Schema, model, models } = mongoose;

/**
 * Visitantes únicos do site.
 *
 * A coleção continua se chamando `listeners` para preservar o histórico já
 * gravado, mas o painel exibe esses registros como "Visitantes".
 */
const ListenerSchema = new Schema(
  {
    visitorId: { type: String, required: true, unique: true },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    visits: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Listener = models.Listener || model('Listener', ListenerSchema);
