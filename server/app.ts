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
import { AiServiceError, geminiAiService } from './ai/geminiService.ts';
import {
  getEnvironmentalSnapshot,
  searchLocations,
} from './providers/environmentalProvider.ts';
import {
  createAnonymousSessionId,
  createRateLimiter,
  securityHeadersMiddleware,
  verifyAnonymousSessionToken,
} from './security.ts';
import {
  createCommunityPost,
  deleteCommunityPost,
  listCommunityPosts,
  reportCommunityPost,
} from './store/localStore.ts';

function extractSessionId(req: Request): string | null {
  const headerToken = req.headers['x-clearair-session'];
  const token = typeof headerToken === 'string' ? headerToken : undefined;
  return verifyAnonymousSessionToken(token);
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '64kb' }));

  const generalLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 90,
    name: 'general',
  });
  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
    name: 'ai',
  });
  const communityWriteLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 8,
    name: 'community_write',
  });

  app.use('/api', generalLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      capabilities: {
        geminiConfigured: geminiAiService.isConfigured(),
        openAqConfigured: Boolean(process.env.OPENAQ_API_KEY?.trim()),
        environmentalProvider: 'Open-Meteo Air Quality & Weather',
      },
    });
  });

  app.post('/api/session/anonymous', (_req: Request, res: Response) => {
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
      const results = await searchLocations(parsed.data.q);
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
      const snapshot = await getEnvironmentalSnapshot(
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
      const snapshot = await getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const briefing = await geminiAiService.generateBriefing(snapshot, parsed.data.profile);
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
      const snapshot = await getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const reply = await geminiAiService.answerQuestion(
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
      const snapshot = await getEnvironmentalSnapshot(
        {
          name: parsed.data.locationName,
          latitude: parsed.data.lat,
          longitude: parsed.data.lon,
          source: 'manual_search',
        },
        parsed.data.standard
      );
      const result = await geminiAiService.generateQuickTip(snapshot);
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
        const result = await geminiAiService.findNearbyPlaces(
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

  // Centralized error handler — never expose internal stack traces or secrets
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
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
