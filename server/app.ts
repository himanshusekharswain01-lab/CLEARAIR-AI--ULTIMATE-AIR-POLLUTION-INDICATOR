import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  AiBriefingRequestSchema,
  AiQuestionRequestSchema,
  CoordinatesQuerySchema,
  CreateCommunityPostSchema,
  LocationSearchQuerySchema,
  PlacesGroundingRequestSchema,
  ReportPostSchema,
} from '../src/domain/validation.ts';
import { AiServiceError, geminiAiService, type AiProvider } from './ai/geminiService.ts';
import {
  openMeteoEnvironmentalProvider,
  type EnvironmentalProvider,
} from './providers/environmentalProvider.ts';
import {
  createAnonymousSessionId,
  createRateLimiter,
  securityHeadersMiddleware,
  verifyAnonymousSessionToken,
  verifySameOriginWriteMiddleware,
} from './security.ts';
import {
  createCommunityPost,
  deleteCommunityPost,
  listCommunityPosts,
  reportCommunityPost,
} from './store/localStore.ts';

export interface AppDependencies {
  aiProvider?: AiProvider;
  environmentalProvider?: EnvironmentalProvider;
  rateLimits?: {
    generalMax?: number;
    aiMax?: number;
    communityWriteMax?: number;
  };
}

function extractSessionId(req: Request): string | null {
  const headerToken = req.headers['x-clearair-session'];
  const token = typeof headerToken === 'string' ? headerToken : undefined;
  return verifyAnonymousSessionToken(token);
}

export function createApp(deps?: AppDependencies): Express {
  const aiProvider = deps?.aiProvider ?? geminiAiService;
  const envProvider = deps?.environmentalProvider ?? openMeteoEnvironmentalProvider;

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware);
  app.use(verifySameOriginWriteMiddleware);
  app.use(express.json({ limit: '64kb' }));

  const generalLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: deps?.rateLimits?.generalMax ?? 90,
    name: 'general',
  });
  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: deps?.rateLimits?.aiMax ?? 15,
    name: 'ai',
  });
  const communityWriteLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: deps?.rateLimits?.communityWriteMax ?? 8,
    name: 'community_write',
  });

  app.use('/api', generalLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      capabilities: {
        geminiConfigured: aiProvider.isConfigured(),
        openAqConfigured: Boolean(process.env.OPENAQ_API_KEY?.trim()),
        environmentalProvider: 'Open-Meteo Air Quality & Weather',
      },
    });
  });

  app.post('/api/session/anonymous', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = createAnonymousSessionId();
    res.json({ sessionToken: token });
  });

  app.get('/api/locations/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = LocationSearchQuerySchema.safeParse({ q: req.query.q });
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid search query',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const results = await envProvider.searchLocations(parsed.data.q);
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.json({ results });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/environment', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CoordinatesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Valid latitude (-90..90), longitude (-180..180), and AQI standard are required.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const { lat, lon, standard, name, admin1, country, source } = parsed.data;
      const snapshot = await envProvider.getEnvironmentalSnapshot(
        {
          name: name ?? `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
          admin1,
          country,
          latitude: lat,
          longitude: lon,
          source: source ?? 'manual_search',
        },
        standard
      );
      res.setHeader('Cache-Control', 'private, max-age=120');
      res.json(snapshot);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/briefing', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AiBriefingRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid briefing request payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const snapshot = await envProvider.getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const briefing = await aiProvider.generateBriefing(snapshot, parsed.data.profile);
      res.json(briefing);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/ask', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AiQuestionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid question request.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const snapshot = await envProvider.getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const reply = await aiProvider.answerQuestion(
        parsed.data.question,
        snapshot,
        parsed.data.profile
      );
      res.json(reply);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/quick-tip', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AiBriefingRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid quick-tip request.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const snapshot = await envProvider.getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const result = await aiProvider.generateQuickTip(snapshot);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/ai/places-grounding',
    aiLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const parsed = PlacesGroundingRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: 'Invalid places lookup request.',
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const result = await aiProvider.findNearbyPlaces(
          parsed.data.lat,
          parsed.data.lon,
          parsed.data.locationName,
          parsed.data.intent
        );
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/community/posts', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId = extractSessionId(req);
      const posts = await listCommunityPosts(sessionId);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ posts });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/community/posts',
    communityWriteLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const sessionId = extractSessionId(req);
        if (!sessionId) {
          res.status(401).json({
            error: 'A valid anonymous session token is required to submit community posts.',
            code: 'SESSION_REQUIRED',
          });
          return;
        }
        const parsed = CreateCommunityPostSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? 'Invalid community post fields.',
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const post = await createCommunityPost(parsed.data, sessionId);
        res.status(201).json({ post });
      } catch (err) {
        if (err instanceof Error && err.message === 'DUPLICATE_POST') {
          res.status(409).json({
            error: 'A duplicate post with the same title and message was recently submitted.',
            code: 'DUPLICATE_POST',
          });
          return;
        }
        next(err);
      }
    }
  );

  app.post(
    '/api/community/posts/:id/report',
    communityWriteLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const sessionId = extractSessionId(req);
        if (!sessionId) {
          res.status(401).json({
            error: 'Session token required to report posts.',
            code: 'SESSION_REQUIRED',
          });
          return;
        }
        const parsed = ReportPostSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid report reason.', code: 'VALIDATION_ERROR' });
          return;
        }
        const result = await reportCommunityPost(req.params.id, sessionId);
        if (!result) {
          res.status(404).json({ error: 'Post not found.', code: 'NOT_FOUND' });
          return;
        }
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete('/api/community/posts/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId = extractSessionId(req);
      if (!sessionId) {
        res.status(401).json({
          error: 'Session token required to delete your post.',
          code: 'SESSION_REQUIRED',
        });
        return;
      }
      const outcome = await deleteCommunityPost(req.params.id, sessionId);
      if (outcome === 'not_found') {
        res.status(404).json({ error: 'Post not found.', code: 'NOT_FOUND' });
        return;
      }
      if (outcome === 'forbidden') {
        res.status(403).json({
          error: 'You can only delete posts created in your own session.',
          code: 'FORBIDDEN',
        });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({
        error: 'Request payload exceeds the 64 KB limit.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    if (err instanceof AiServiceError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
      });
      return;
    }
    res.status(500).json({
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}
