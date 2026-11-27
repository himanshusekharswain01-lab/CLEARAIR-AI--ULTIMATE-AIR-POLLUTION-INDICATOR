import { z } from 'zod';

export const AqiStandardSchema = z.enum(['US_EPA', 'INDIA_CPCB']);

export const CoordinatesQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
  standard: AqiStandardSchema.default('US_EPA'),
  name: z.string().trim().min(1).max(120).optional(),
  admin1: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  source: z.enum(['manual_search', 'preset', 'browser_geolocation']).optional(),
});

export const LocationSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, 'Search query must be at least 2 characters')
    .max(80, 'Search query is too long')
    .regex(/^[\p{L}\p{N}\s,.-]+$/u, 'Search query contains unsupported characters'),
});

export const HouseholdProfileSchema = z.object({
  householdSize: z.number().int().min(1).max(20),
  routineFocus: z.enum(['family_school', 'commuter', 'outdoor_worker', 'general']),
  commuteMode: z.enum([
    'walking',
    'cycling',
    'public_transit',
    'carpool',
    'private_car',
    'remote',
  ]),
  outdoorExerciseWindow: z.enum(['morning', 'midday', 'evening', 'flexible']),
  indoorVentilationType: z.enum(['natural_windows', 'mechanical_hvac', 'portable_hepa', 'mixed']),
  hasGasStoveOrSolidFuel: z.boolean(),
  aqiAlertThreshold: z.number().int().min(25).max(400),
});

export const StructuredRecommendationSchema = z.object({
  title: z.string().min(3).max(140),
  recommendation: z.string().min(5).max(500),
  reason: z.string().min(5).max(400),
  supportingData: z.string().min(3).max(300),
  suggestedAction: z.string().min(5).max(400),
  expectedBenefit: z.string().min(3).max(300),
  limitations: z.string().min(3).max(300),
  classification: z.enum([
    'verified_environmental_fact',
    'calculated_estimate',
    'general_educational_guidance',
    'preference_recommendation',
    'unavailable_or_uncertain',
  ]),
});

export const GeminiBriefingOutputSchema = z.object({
  summary: z.string().min(10).max(900),
  dataBasisNotice: z.string().min(10).max(400),
  recommendations: z.array(StructuredRecommendationSchema).min(1).max(5),
  indoorSummary: z.string().min(10).max(600),
  travelSummary: z.string().min(10).max(600),
  uncertaintyNotes: z.array(z.string().min(3).max(300)).min(1).max(5),
});

export const GeminiChatOutputSchema = z.object({
  answer: z.string().min(5).max(1600),
  factTypeBreakdown: z.object({
    verifiedFacts: z.array(z.string().max(300)).max(6),
    calculatedEstimates: z.array(z.string().max(300)).max(6),
    educationalGuidance: z.array(z.string().max(300)).max(6),
    uncertainOrUnavailable: z.array(z.string().max(300)).max(6),
  }),
  recommendations: z.array(StructuredRecommendationSchema).max(4),
});

export const AiQuestionRequestSchema = z.object({
  question: z.string().trim().min(3, 'Question is too short').max(500, 'Question exceeds 500 characters'),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  standard: AqiStandardSchema,
  locationName: z.string().trim().min(1).max(120),
  profile: HouseholdProfileSchema.optional(),
});

export const AiBriefingRequestSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  standard: AqiStandardSchema,
  locationName: z.string().trim().min(1).max(120),
  profile: HouseholdProfileSchema.optional(),
});

export const PlacesGroundingRequestSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  locationName: z.string().trim().min(1).max(120),
  intent: z.enum(['clean_air_parks', 'transit_hubs', 'indoor_public_spaces']),
});

export const CreateCommunityPostSchema = z.object({
  title: z.string().trim().min(4).max(100),
  category: z.enum([
    'local_observation',
    'clean_air_initiative',
    'community_campaign',
    'educational_resource',
  ]),
  areaLabel: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .refine(
      (val) => !/-?\d{1,3}\.\d{3,}/.test(val),
      'Do not include precise GPS coordinates in public posts; use a neighborhood or city name.'
    ),
  body: z.string().trim().min(10).max(600),
});

export const ReportPostSchema = z.object({
  reason: z.enum(['spam', 'misinformation', 'privacy_concern', 'inappropriate']),
});
