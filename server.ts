import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type MeasurementUnit = 'g' | 'kg' | 'ml' | 'L' | 'un';

interface CatalogItemPayload {
  id: string;
  name: string;
  brand?: string;
  category?: string;
  packageQuantity?: number;
  packageUnit?: MeasurementUnit;
  stockQuantity?: number;
}

interface IdentifyStockBody {
  imageBase64?: string;
  mimeType?: string;
  movementType?: 'IN' | 'OUT';
  hint?: string;
  catalog?: CatalogItemPayload[];
  categories?: string[];
}

const VALID_UNITS = new Set<MeasurementUnit>(['g', 'kg', 'ml', 'L', 'un']);
const VALID_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

function normalizeUnit(value: unknown): MeasurementUnit {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (VALID_UNITS.has(trimmed as MeasurementUnit)) {
      return trimmed as MeasurementUnit;
    }
    const lower = trimmed.toLowerCase();
    if (lower === 'l' || lower === 'litro' || lower === 'litros') return 'L';
    if (lower === 'ml' || lower === 'mililitro' || lower === 'mililitros') return 'ml';
    if (lower === 'kg' || lower === 'quilo' || lower === 'quilos') return 'kg';
    if (lower === 'g' || lower === 'gr' || lower === 'grama' || lower === 'gramas') return 'g';
  }
  return 'un';
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/stock/identify', async (req: Request, res: Response) => {
    const ai = getGenAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Serviço de identificação por IA indisponível neste ambiente (chave GEMINI_API_KEY não configurada). Você pode preencher os campos manualmente.',
      });
      return;
    }

    const body = (req.body ?? {}) as IdentifyStockBody;
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/s);
    const base64Data = dataUrlMatch ? dataUrlMatch[2].trim() : rawBase64;
    const rawMime = (
      (typeof body.mimeType === 'string' && body.mimeType.trim()) ||
      dataUrlMatch?.[1] ||
      'image/jpeg'
    ).toLowerCase();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

    if (!base64Data) {
      res.status(400).json({ error: 'Envie uma foto válida do produto para análise.' });
      return;
    }
    if (!VALID_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: 'Formato de imagem não suportado. Use JPEG, PNG ou WebP.',
      });
      return;
    }

    const movementType = body.movementType === 'OUT' ? 'OUT' : 'IN';
    const hint = typeof body.hint === 'string' ? body.hint.trim().slice(0, 240) : '';
    const catalog: CatalogItemPayload[] = Array.isArray(body.catalog)
      ? body.catalog
          .filter(
            (item): item is CatalogItemPayload =>
              Boolean(item) && typeof item.id === 'string' && typeof item.name === 'string',
          )
          .slice(0, 250)
          .map((item) => ({
            id: item.id.slice(0, 120),
            name: item.name.slice(0, 120),
            brand: typeof item.brand === 'string' ? item.brand.slice(0, 80) : undefined,
            category: typeof item.category === 'string' ? item.category.slice(0, 60) : undefined,
            packageQuantity:
              typeof item.packageQuantity === 'number' && Number.isFinite(item.packageQuantity)
                ? item.packageQuantity
                : undefined,
            packageUnit: item.packageUnit ? normalizeUnit(item.packageUnit) : undefined,
            stockQuantity:
              typeof item.stockQuantity === 'number' && Number.isFinite(item.stockQuantity)
                ? item.stockQuantity
                : undefined,
          }))
      : [];
    const categories = Array.isArray(body.categories)
      ? body.categories
          .map((c) => String(c).trim())
          .filter(Boolean)
          .slice(0, 40)
      : ['Outros'];

    const catalogIds = new Set(catalog.map((item) => item.id));
    const catalogSummary = catalog
      .map(
        (item) =>
          `- id="${item.id}" | nome="${item.name}"` +
          (item.brand ? ` | marca="${item.brand}"` : '') +
          (item.category ? ` | cat="${item.category}"` : '') +
          (item.packageQuantity && item.packageUnit
            ? ` | emb=${item.packageQuantity}${item.packageUnit}`
            : '') +
          (typeof item.stockQuantity === 'number' ? ` | saldo=${item.stockQuantity}` : ''),
      )
      .join('\n');

    const prompt = [
      'Você é um assistente de controle de estoque para uma confeitaria artesanal brasileira.',
      `Analise a foto enviada para registrar uma ${movementType === 'OUT' ? 'BAIXA (saída/uso)' : 'ENTRADA (compra/reposição)'} de insumo.`,
      'Identifique o produto na foto (incluindo múltiplas embalagens visíveis, se houver), marca, peso/volume por embalagem, unidade e quantidade de embalagens.',
      'Regras importantes:',
      '- Responda somente com os campos do JSON solicitado, sempre em português do Brasil.',
      '- Se o produto corresponder a um item já existente no catálogo abaixo (mesmo com variação leve de nome ou tamanho), informe exatamente o id dele em matchedIngredientId. Caso contrário, use string vazia "".',
      '- packageUnit deve ser obrigatoriamente um de: "g", "kg", "ml", "L" ou "un".',
      '- packageQuantity deve ser o conteúdo numérico de UMA embalagem (ex.: 395 para lata de leite condensado de 395g, 1 para caixa de 1L, 1 para unidade).',
      '- unitsCount deve ser a quantidade de embalagens/unidades contadas na foto (ou informadas na dica). Use 1 se não estiver claro.',
      '- category deve preferencialmente ser uma das categorias listadas abaixo.',
      '- notes deve ser uma observação curta e útil (ex.: "3 latas visíveis na foto" ou "embalagem aberta"), ou "".',
      hint ? `Dica do usuário: "${hint}"` : '',
      `Categorias disponíveis: ${categories.join(', ') || 'Outros'}`,
      catalogSummary
        ? `Catálogo atual de insumos:\n${catalogSummary}`
        : 'Catálogo atual de insumos: (vazio)',
    ]
      .filter(Boolean)
      .join('\n');

    const schema = {
      type: 'object',
      properties: {
        matchedIngredientId: {
          type: 'string',
          description: 'ID exato de um item do catálogo se houver correspondência, ou ""',
        },
        productName: {
          type: 'string',
          description: 'Nome claro do insumo em português',
        },
        brand: {
          type: 'string',
          description: 'Marca identificada no rótulo ou ""',
        },
        category: {
          type: 'string',
          description: 'Categoria mais adequada para o insumo',
        },
        packageQuantity: {
          type: 'number',
          description: 'Tamanho/peso/volume de uma embalagem (maior que 0)',
        },
        packageUnit: {
          type: 'string',
          enum: ['g', 'kg', 'ml', 'L', 'un'],
          description: 'Unidade da embalagem',
        },
        unitsCount: {
          type: 'number',
          description: 'Quantidade de embalagens ou unidades (maior que 0)',
        },
        notes: {
          type: 'string',
          description: 'Observação breve sobre o que foi visto ou ""',
        },
      },
      required: [
        'matchedIngredientId',
        'productName',
        'brand',
        'category',
        'packageQuantity',
        'packageUnit',
        'unitsCount',
        'notes',
      ],
    };

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        input: [
          { type: 'text', text: prompt },
          {
            type: 'image',
            data: base64Data,
            mime_type: mimeType,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const rawText = interaction.output_text ?? '';
      if (!rawText.trim()) {
        res.status(502).json({
          error: 'A IA não retornou dados para esta imagem. Tente uma foto mais nítida ou preencha manualmente.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const rawMatchedId =
        typeof parsed.matchedIngredientId === 'string'
          ? parsed.matchedIngredientId.trim()
          : '';
      const matchedIngredientId =
        rawMatchedId && catalogIds.has(rawMatchedId) ? rawMatchedId : null;

      const packageQuantityNum = Number(parsed.packageQuantity);
      const unitsCountNum = Number(parsed.unitsCount);

      const fallbackCategory = categories[0] || 'Outros';
      const result = {
        matchedIngredientId,
        productName:
          typeof parsed.productName === 'string'
            ? parsed.productName.trim().slice(0, 120)
            : '',
        brand:
          typeof parsed.brand === 'string' ? parsed.brand.trim().slice(0, 80) : '',
        category:
          typeof parsed.category === 'string' && parsed.category.trim()
            ? parsed.category.trim().slice(0, 60)
            : fallbackCategory,
        packageQuantity:
          Number.isFinite(packageQuantityNum) && packageQuantityNum > 0
            ? Number(packageQuantityNum.toFixed(4))
            : 1,
        packageUnit: normalizeUnit(parsed.packageUnit),
        unitsCount:
          Number.isFinite(unitsCountNum) && unitsCountNum > 0
            ? Number(unitsCountNum.toFixed(4))
            : 1,
        notes:
          typeof parsed.notes === 'string' ? parsed.notes.trim().slice(0, 300) : '',
      };

      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Erro desconhecido ao consultar IA.';
      console.error('Erro em /api/stock/identify:', message);
      res.status(502).json({
        error:
          'Não foi possível identificar o produto pela foto agora. Tente novamente ou preencha manualmente.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`PrecificaDoce rodando em http://0.0.0.0:${port}`);
  });
}

void createApp();
