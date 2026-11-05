import { z } from "zod";

export const uuidSchema = z.string().uuid();
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
});
export const timeOnlySchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const themeSchema = z.enum(["GOLDEN_SUN", "NEBULA_PURPLE", "AMBER_GLOW", "EMERALD_AURORA"]);
export const currencySchema = z.enum(["VND", "USD", "EUR", "GBP", "JPY", "CNY", "KRW", "SGD", "THB", "AUD", "CAD", "CHF", "INR", "IDR", "MYR", "PHP", "HKD"]);
export const timeSlotSchema = z.enum(["MORNING", "NOON", "AFTERNOON", "EVENING", "LATE_NIGHT", "CUSTOM"]);
export const statusSchema = z.enum(["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"]);
export const relativeRoleSchema = z.enum(["MAIN", "COMPANION"]);
export const giftReactionSchema = z.enum(["LOVED", "NEUTRAL", "UNUSED"]);

const participantSchema = z.object({
  relativeId: uuidSchema,
  role: relativeRoleSchema.default("COMPANION"),
}).strict();

const payerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("USER") }).strict(),
  z.object({ type: z.literal("SPLIT") }).strict(),
  z.object({ type: z.literal("PARTICIPANT"), relativeId: uuidSchema }).strict(),
  z.object({ type: z.literal("OTHER"), label: z.string().trim().min(1).max(80) }).strict(),
]);

const stopWriteShape = {
  stopId: uuidSchema.optional(),
  orderIndex: z.number().int().min(0).max(99),
  timeSlot: timeSlotSchema,
  specificTime: timeOnlySchema.nullable().optional(),
  locationName: z.string().trim().min(2).max(150),
  locationAddress: z.string().max(500).nullable().optional(),
  expenseAmount: z.number().int().min(0).max(999_999_999),
  expenseCurrency: currencySchema,
  payer: payerSchema,
  expenseNote: z.string().max(255).nullable().optional(),
  stopNotes: z.string().max(2000).nullable().optional(),
  participants: z.array(participantSchema).max(100),
  giftDeliveryIds: z.array(uuidSchema).max(100),
  mediaIds: z.array(uuidSchema).max(5),
};

const stopWriteBaseSchema = z.object({
  ...stopWriteShape,
  expenseAmount: stopWriteShape.expenseAmount.default(0),
  expenseCurrency: stopWriteShape.expenseCurrency.default("VND"),
  payer: stopWriteShape.payer.default({ type: "USER" }),
  participants: stopWriteShape.participants.default([]),
  giftDeliveryIds: stopWriteShape.giftDeliveryIds.default([]),
  mediaIds: stopWriteShape.mediaIds.default([]),
}).strict();

type StopValidationInput = Pick<z.output<typeof stopWriteBaseSchema>,
  "timeSlot" | "specificTime" | "payer" | "participants" | "giftDeliveryIds" | "mediaIds">;

function validateStop(stop: StopValidationInput, context: z.RefinementCtx) {
  if (stop.timeSlot === "CUSTOM" && !stop.specificTime) {
    context.addIssue({ code: "custom", path: ["specificTime"], message: "A custom time slot requires a specific time." });
  }
  const payer = stop.payer;
  if (payer.type === "PARTICIPANT" && !stop.participants.some(item => item.relativeId === payer.relativeId)) {
    context.addIssue({ code: "custom", path: ["payer", "relativeId"], message: "The payer must be a participant in this stop." });
  }
  const participantIds = stop.participants.map(item => item.relativeId);
  if (new Set(participantIds).size !== participantIds.length) {
    context.addIssue({ code: "custom", path: ["participants"], message: "Participants must be unique." });
  }
  for (const [field, ids] of [["giftDeliveryIds", stop.giftDeliveryIds], ["mediaIds", stop.mediaIds]] as const) {
    if (new Set(ids).size !== ids.length) context.addIssue({ code: "custom", path: [field], message: "IDs must be unique." });
  }
}

export const stopWriteSchema = stopWriteBaseSchema.superRefine(validateStop);

export const stopArraySchema = z.array(stopWriteSchema).min(1).max(100).superRefine((stops, context) => {
  const indexes = stops.map(stop => stop.orderIndex).sort((a, b) => a - b);
  if (indexes.some((index, position) => index !== position)) {
    context.addIssue({ code: "custom", path: ["orderIndex"], message: "Stop order must be dense starting at zero." });
  }
  const ids = stops.flatMap(stop => stop.stopId ? [stop.stopId] : []);
  if (new Set(ids).size !== ids.length) context.addIssue({ code: "custom", path: ["stopId"], message: "Stop IDs must be unique." });
  const giftIds = stops.flatMap(stop => stop.giftDeliveryIds);
  if (new Set(giftIds).size !== giftIds.length) context.addIssue({ code: "custom", path: ["giftDeliveryIds"], message: "A gift delivery can only be linked once per journey." });
  const mediaIds = stops.flatMap(stop => stop.mediaIds);
  if (new Set(mediaIds).size !== mediaIds.length) context.addIssue({ code: "custom", path: ["mediaIds"], message: "Media IDs must be unique across the journey." });
});

export const createJourneySchema = z.object({
  title: z.string().trim().min(2).max(120),
  journeyDate: dateOnlySchema,
  theme: themeSchema.default("GOLDEN_SUN"),
  takeawayNotes: z.string().max(5000).nullable().optional(),
  stops: stopArraySchema,
}).strict();

export const replaceJourneySchema = createJourneySchema.extend({
  status: z.enum(["PLANNED", "ONGOING", "CANCELLED"]).optional(),
}).strict();

export const journeyPatchSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  journeyDate: dateOnlySchema.optional(),
  theme: themeSchema.optional(),
  takeawayNotes: z.string().max(5000).nullable().optional(),
  status: z.enum(["PLANNED", "ONGOING", "CANCELLED"]).optional(),
}).strict().refine(value => Object.keys(value).length > 0);

export const createStopSchema = stopWriteBaseSchema.omit({ stopId: true, orderIndex: true }).strict().superRefine(validateStop);
export const stopPatchSchema = z.object(stopWriteShape).omit({ stopId: true, orderIndex: true }).partial().strict()
  .refine(value => Object.keys(value).length > 0)
  .superRefine((stop, context) => {
    if (stop.timeSlot === "CUSTOM" && stop.specificTime !== undefined && !stop.specificTime) {
      context.addIssue({ code: "custom", path: ["specificTime"], message: "A custom time slot requires a specific time." });
    }
    const participantIds = stop.participants?.map(item => item.relativeId);
    if (participantIds && new Set(participantIds).size !== participantIds.length) {
      context.addIssue({ code: "custom", path: ["participants"], message: "Participants must be unique." });
    }
    if (stop.payer?.type === "PARTICIPANT" && participantIds && !participantIds.includes(stop.payer.relativeId)) {
      context.addIssue({ code: "custom", path: ["payer", "relativeId"], message: "The payer must be a participant in this stop." });
    }
    for (const [field, ids] of [["giftDeliveryIds", stop.giftDeliveryIds], ["mediaIds", stop.mediaIds]] as const) {
      if (ids && new Set(ids).size !== ids.length) context.addIssue({ code: "custom", path: [field], message: "IDs must be unique." });
    }
  });
export const reorderStopsSchema = z.object({ stopIds: z.array(uuidSchema).min(1).max(100) }).strict()
  .refine(value => new Set(value.stopIds).size === value.stopIds.length);
export const mediaPatchSchema = z.object({
  caption: z.string().max(200).nullable().optional(),
  sortOrder: z.number().int().min(0).max(4).optional(),
}).strict().refine(value => Object.keys(value).length > 0);
export const completeJourneySchema = z.object({
  giftReactions: z.array(z.object({
    deliveryId: uuidSchema,
    reaction: giftReactionSchema,
    reactionNote: z.string().max(1000).nullable().optional(),
  }).strict()).max(100).default([]),
}).strict();

export const datesListQuerySchema = z.object({
  view: z.enum(["sky", "timeline"]).default("sky"),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  status: statusSchema.optional(),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
}).strict().refine(value => !value.from || !value.to || value.from <= value.to);

export const journeyPathSchema = z.object({ journeyId: uuidSchema }).strict();
export const stopPathSchema = journeyPathSchema.extend({ stopId: uuidSchema }).strict();
export const mediaPathSchema = z.object({ mediaId: uuidSchema }).strict();
export const mediaContentQuerySchema = z.object({ variant: z.enum(["original", "thumbnail"]).default("original") }).strict();

export type CreateJourney = z.infer<typeof createJourneySchema>;
export type ReplaceJourney = z.infer<typeof replaceJourneySchema>;
export type JourneyPatch = z.infer<typeof journeyPatchSchema>;
export type StopWrite = z.infer<typeof stopWriteSchema>;
export type StopPatch = z.infer<typeof stopPatchSchema>;
