import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_PRIMARY_MODEL,
  PROMPT_VERSION,
} from '@/lib/extractor-ai';
import { PipelineError, runProcurementPipeline } from '@/lib/pipeline';

const MAX_BODY_BYTES = 65_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip')?.trim() || 'local';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const current = rateLimitStore.get(ip);

  if (!current || now > current.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }

  current.count += 1;
  return true;
}

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    openrouterConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    primaryModel: process.env.OPENROUTER_PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY_MODEL,
    fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL,
    promptVersion: PROMPT_VERSION,
  });
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: 'Demasiadas solicitudes en un minuto. Intenta nuevamente en breve.',
        },
      },
      { status: 429 }
    );
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'El cuerpo de la solicitud supera el límite permitido de 65 KB.',
        },
      },
      { status: 413 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'El cuerpo enviado no es JSON válido.',
        },
      },
      { status: 400 }
    );
  }

  try {
    const result = await runProcurementPipeline(payload, {
      apiKey: process.env.OPENROUTER_API_KEY,
      primaryModel: process.env.OPENROUTER_PRIMARY_MODEL,
      fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Los parámetros enviados no cumplen el esquema esperado.',
            issues: err.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    if (err instanceof PipelineError) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        },
        { status: err.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Ocurrió un error interno al procesar el análisis.',
        },
      },
      { status: 500 }
    );
  }
}
