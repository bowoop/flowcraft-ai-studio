import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import {
  AIFlowchartPayloadSchema,
  GEMINI_FLOWCHART_SCHEMA,
  GEMINI_IPO_SCHEMA,
  GenerateRequestSchema,
  IpoPayloadSchema,
  sanitizeAiPayload,
  sanitizeIpoPayload,
} from '@/lib/ai-schema';
import {
  buildIpoRevisePrompt,
  buildIpoSketchPrompt,
  buildIpoTextPrompt,
  buildRevisePrompt,
  buildSketchPrompt,
  buildTextPrompt,
  IPO_SYSTEM_PROMPT,
  SYSTEM_PROMPT,
} from '@/lib/prompts';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const customApiKey = req.headers.get('x-custom-api-key')?.trim() || '';
    const appPasscode = req.headers.get('x-app-passcode')?.trim() || '';
    const serverPasscode = process.env.APP_PASSCODE?.trim() || '';
    const serverGeminiKey = process.env.GEMINI_API_KEY?.trim() || '';

    let apiKeyToUse = '';

    if (customApiKey) {
      apiKeyToUse = customApiKey;
    } else {
      if (serverPasscode && appPasscode !== serverPasscode) {
        return NextResponse.json(
          {
            error:
              'Passcode tidak valid atau belum diisi. Masukkan passcode kelas atau gunakan Gemini API Key pribadi di Settings (BYOK).',
            code: 'UNAUTHORIZED',
          },
          { status: 401 }
        );
      }

      if (!serverGeminiKey) {
        return NextResponse.json(
          {
            error:
              'Server GEMINI_API_KEY belum dikonfigurasi. Isi GEMINI_API_KEY di .env.local / Vercel, atau masukkan API Key pribadi di Settings (BYOK).',
            code: 'MISSING_API_KEY',
          },
          { status: 503 }
        );
      }

      apiKeyToUse = serverGeminiKey;
    }

    const rawBody = await req.json();
    const parsedReq = GenerateRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        {
          error: 'Invalid request payload.',
          details: parsedReq.error.flatten(),
        },
        { status: 400 }
      );
    }

    const {
      diagramMode,
      mode,
      text,
      imageBase64,
      mimeType,
      density,
      currentGraph,
      currentIpo,
    } = parsedReq.data;

    const isIpo = diagramMode === 'ipo';
    let contents: unknown;

    if (mode === 'sketch') {
      if (!imageBase64) {
        return NextResponse.json(
          { error: 'Please upload or paste a sketch image first.' },
          { status: 400 }
        );
      }
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      contents = [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
            { text: isIpo ? buildIpoSketchPrompt(text) : buildSketchPrompt(text) },
          ],
        },
      ];
    } else if (mode === 'revise') {
      if (isIpo) {
        if (!text?.trim() || !currentIpo) {
          return NextResponse.json(
            { error: 'Revision instruction and active IPO matrix are required.' },
            { status: 400 }
          );
        }
        contents = buildIpoRevisePrompt(currentIpo, text);
      } else {
        if (!text?.trim() || !currentGraph) {
          return NextResponse.json(
            { error: 'Revision instruction and active flowchart are required.' },
            { status: 400 }
          );
        }
        contents = buildRevisePrompt(currentGraph, text);
      }
    } else {
      if (!text?.trim()) {
        return NextResponse.json(
          { error: 'Please enter proposal or procedure text.' },
          { status: 400 }
        );
      }
      contents = isIpo ? buildIpoTextPrompt(text) : buildTextPrompt(text, density);
    }

    const ai = new GoogleGenAI({ apiKey: apiKeyToUse });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
      config: {
        systemInstruction: isIpo ? IPO_SYSTEM_PROMPT : SYSTEM_PROMPT,
        temperature: isIpo ? 0.1 : 0.2,
        responseMimeType: 'application/json',
        responseSchema: isIpo ? GEMINI_IPO_SCHEMA : GEMINI_FLOWCHART_SCHEMA,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: 'AI returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'AI response could not be parsed as valid JSON.' },
        { status: 502 }
      );
    }

    if (isIpo) {
      const validated = IpoPayloadSchema.safeParse(parsedJson);
      if (!validated.success) {
        return NextResponse.json(
          {
            error: 'AI output did not match IPO Matrix schema.',
            details: validated.error.flatten(),
          },
          { status: 502 }
        );
      }
      return NextResponse.json(sanitizeIpoPayload(validated.data), { status: 200 });
    }

    const validated = AIFlowchartPayloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: 'AI output did not match flowchart schema.',
          details: validated.error.flatten(),
        },
        { status: 502 }
      );
    }

    const sanitized = sanitizeAiPayload(validated.data);
    return NextResponse.json(sanitized, { status: 200 });
  } catch (err) {
    console.error('[/api/generate] Error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected server error.';
    const isAuthError =
      message.toLowerCase().includes('api key') ||
      message.toLowerCase().includes('api_key') ||
      message.includes('401') ||
      message.includes('403');
    return NextResponse.json(
      {
        error: isAuthError
          ? 'Gemini API Key tidak valid atau ditolak. Periksa API Key di Settings.'
          : message,
      },
      { status: isAuthError ? 401 : 500 }
    );
  }
}
