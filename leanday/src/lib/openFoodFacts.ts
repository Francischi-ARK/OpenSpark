import { createManualFood, uid, type RecognitionDraft } from './recognize'

export interface BarcodeProduct {
  barcode: string
  name: string
  brand?: string
  /** kcal per 100g or 100ml when available */
  kcalPer100g: number | null
  servingGrams: number | null
  imageUrl?: string
}

/** Open Food Facts public API — packaged foods / barcodes. */
export async function fetchOpenFoodFacts(barcode: string): Promise<BarcodeProduct> {
  const code = barcode.trim()
  if (!/^\d{8,14}$/.test(code)) {
    throw new Error('请输入 8–14 位条码数字')
  }

  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`)
  if (!res.ok) throw new Error('条码查询失败，请稍后重试')
  const data = (await res.json()) as {
    status?: number
    product?: {
      product_name?: string
      product_name_zh?: string
      brands?: string
      nutriments?: { 'energy-kcal_100g'?: number; energy_kcal_100g?: number }
      serving_quantity?: string | number
      image_front_small_url?: string
    }
  }

  if (data.status !== 1 || !data.product) {
    throw new Error('未找到该条码，可改用拍照或手动记录')
  }

  const p = data.product
  const kcal =
    p.nutriments?.['energy-kcal_100g'] ?? p.nutriments?.energy_kcal_100g ?? null
  const serving = p.serving_quantity != null ? Number(p.serving_quantity) : null

  return {
    barcode: code,
    name: p.product_name_zh || p.product_name || `条码 ${code}`,
    brand: p.brands,
    kcalPer100g: kcal != null && !Number.isNaN(kcal) ? Number(kcal) : null,
    servingGrams: serving != null && !Number.isNaN(serving) ? serving : 100,
    imageUrl: p.image_front_small_url,
  }
}

/** Build a confirmable draft from barcode product + servings multiplier. */
export function draftFromBarcode(
  product: BarcodeProduct,
  servings: number,
): RecognitionDraft {
  if (product.kcalPer100g == null) {
    throw new Error('该商品缺少热量数据，请手动填写')
  }
  const grams = Math.round((product.servingGrams || 100) * servings)
  const kcal = Math.round((product.kcalPer100g * grams) / 100)
  const spread = Math.max(20, Math.round(kcal * 0.08))
  const question = {
    id: 'servings',
    prompt: '吃了几份？',
    options: [
      { id: 'half', label: '半份', portionScale: 0.5 },
      { id: 'one', label: '1 份', portionScale: 1 },
      { id: 'two', label: '2 份', portionScale: 2 },
    ],
  }
  const selected = servings <= 0.6 ? 'half' : servings >= 1.5 ? 'two' : 'one'
  const mid = kcal
  return {
    id: uid(),
    imageDataUrl: product.imageUrl,
    lines: [
      {
        dbId: `off-${product.barcode}`,
        name: product.name,
        baseGrams: Math.round(product.servingGrams || 100),
        estimatedGrams: grams,
        kcalPer100g: product.kcalPer100g,
        kcalMin: Math.max(0, mid - spread),
        kcalMax: mid + spread,
        confidence: 0.92,
      },
    ],
    displayName: product.brand ? `${product.brand} ${product.name}` : product.name,
    kcalMin: Math.max(0, mid - spread),
    kcalMax: mid + spread,
    kcalMid: mid,
    confidence: 0.92,
    question,
    selectedOptionId: selected,
    portionNote: `${servings} 份 · 条码`,
    isEstimate: true,
  }
}

export function foodFromBarcodeManual(name: string, kcal: number) {
  return createManualFood({ name, kcal, portion: '条码/包装' })
}
