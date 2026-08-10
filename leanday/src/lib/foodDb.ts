export interface ClarifyingQuestionTemplate {
  id: string
  prompt: string
  options: { id: string; label: string; portionScale: number }[]
}

export interface FoodDbEntry {
  id: string
  name: string
  aliases?: string[]
  /** kcal per 100g */
  kcalPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  defaultGrams: number
  typicalQuestion: ClarifyingQuestionTemplate
}

const Q = {
  plate: {
    id: 'plate',
    prompt: '这盘菜大约吃了多少？',
    options: [
      { id: 'half', label: '大约一半', portionScale: 0.5 },
      { id: 'most', label: '大半盘', portionScale: 0.75 },
      { id: 'all', label: '全部', portionScale: 1 },
    ],
  },
  rice: {
    id: 'rice_bowl',
    prompt: '米饭是半碗还是一碗？',
    options: [
      { id: 'half', label: '半碗', portionScale: 0.5 },
      { id: 'one', label: '一碗', portionScale: 1 },
      { id: 'one_half', label: '一碗半', portionScale: 1.5 },
    ],
  },
  oil: {
    id: 'oil',
    prompt: '看起来油多还是偏清淡？',
    options: [
      { id: 'light', label: '偏清淡', portionScale: 0.9 },
      { id: 'normal', label: '正常家常', portionScale: 1 },
      { id: 'oily', label: '油比较多', portionScale: 1.2 },
    ],
  },
  soup: {
    id: 'soup',
    prompt: '汤喝了吗？',
    options: [
      { id: 'no', label: '几乎没喝', portionScale: 0.85 },
      { id: 'some', label: '喝了一部分', portionScale: 1 },
      { id: 'all', label: '汤也喝完了', portionScale: 1.15 },
    ],
  },
  noodle: {
    id: 'noodle',
    prompt: '主食（粉/面）多吗？',
    options: [
      { id: 'less', label: '少主食', portionScale: 0.8 },
      { id: 'normal', label: '正常', portionScale: 1 },
      { id: 'more', label: '主食很多', portionScale: 1.25 },
    ],
  },
  drink: {
    id: 'drink',
    prompt: '大概喝了多少？',
    options: [
      { id: 'half', label: '一半', portionScale: 0.5 },
      { id: 'one', label: '整杯/整瓶', portionScale: 1 },
      { id: 'large', label: '大杯', portionScale: 1.3 },
    ],
  },
  snack: {
    id: 'snack',
    prompt: '吃了大概多少？',
    options: [
      { id: 'few', label: '几口/小包', portionScale: 0.5 },
      { id: 'serving', label: '一份', portionScale: 1 },
      { id: 'more', label: '比较多', portionScale: 1.4 },
    ],
  },
  bowl: {
    id: 'bowl',
    prompt: '这碗大概多大？',
    options: [
      { id: 'small', label: '小碗', portionScale: 0.75 },
      { id: 'normal', label: '正常', portionScale: 1 },
      { id: 'large', label: '大碗', portionScale: 1.35 },
    ],
  },
} satisfies Record<string, ClarifyingQuestionTemplate>

function item(
  id: string,
  name: string,
  kcal: number,
  p: number,
  c: number,
  f: number,
  grams: number,
  q: ClarifyingQuestionTemplate,
  aliases: string[] = [],
): FoodDbEntry {
  return {
    id,
    name,
    aliases,
    kcalPer100g: kcal,
    proteinPer100g: p,
    carbsPer100g: c,
    fatPer100g: f,
    defaultGrams: grams,
    typicalQuestion: q,
  }
}

/** Chinese / takeout whitelist — model identifies, DB computes calories. */
export const CHINESE_FOOD_DB: FoodDbEntry[] = [
  item('rice', '白米饭', 116, 2.6, 26, 0.3, 200, Q.rice, ['米饭', '白饭', '米饭一碗']),
  item('brown_rice', '糙米饭', 110, 2.5, 23, 0.9, 200, Q.rice),
  item('congee', '白粥', 30, 1, 6, 0.2, 300, Q.bowl, ['粥', '大米粥']),
  item('egg_fried_rice', '蛋炒饭', 170, 5, 22, 6, 300, Q.bowl, ['炒饭']),
  item('yangzhou_fried_rice', '扬州炒饭', 165, 6, 20, 6, 320, Q.bowl),
  item('noodles_plain', '素面', 110, 3, 22, 1, 350, Q.noodle, ['阳春面']),
  item('zhajiang', '炸酱面', 150, 6, 20, 5, 400, Q.noodle),
  item('beef_noodle', '牛肉面', 105, 6, 14, 3, 500, Q.soup, ['红烧牛肉面']),
  item('lamian', '拉面', 120, 5, 18, 3, 450, Q.noodle),
  item('malatang', '麻辣烫', 95, 5, 10, 4, 450, Q.noodle),
  item('malaxiangguo', '麻辣香锅', 150, 6, 10, 9, 400, Q.oil, ['香锅']),
  item('hotpot_base', '火锅菜（估）', 120, 8, 6, 7, 400, Q.oil, ['火锅']),
  item('dumpling_boiled', '水饺', 180, 8, 22, 6, 250, Q.plate, ['饺子']),
  item('dumpling_fried', '煎饺', 210, 8, 22, 10, 220, Q.plate),
  item('baozi_meat', '肉包子', 220, 7, 28, 8, 120, Q.snack, ['包子']),
  item('baozi_veg', '菜包', 180, 5, 30, 4, 120, Q.snack),
  item('youtiao', '油条', 380, 7, 40, 20, 80, Q.snack),
  item('doujiang', '豆浆', 30, 2.5, 2, 1.2, 300, Q.drink),
  item('soy_milk_sweet', '甜豆浆', 45, 2, 6, 1, 300, Q.drink),
  item('mantou', '馒头', 220, 7, 45, 1, 100, Q.snack),
  item('pancake', '手抓饼', 280, 5, 35, 12, 150, Q.snack),
  item('jianbing', '煎饼果子', 250, 7, 30, 10, 200, Q.snack),
  item('tomato_egg', '番茄炒蛋', 110, 7, 5, 7, 250, Q.oil, ['西红柿炒蛋']),
  item('gongbao_chicken', '宫保鸡丁', 180, 14, 10, 10, 250, Q.plate),
  item('fish_fragrant_pork', '鱼香肉丝', 160, 12, 8, 9, 250, Q.oil),
  item('mapo_tofu', '麻婆豆腐', 130, 8, 6, 9, 250, Q.oil),
  item('kungpao_shrimp', '宫保虾球', 140, 15, 8, 6, 220, Q.plate),
  item('sweet_sour_pork', '糖醋里脊', 220, 12, 18, 12, 220, Q.oil),
  item('hongshao_pork', '红烧肉', 280, 12, 6, 24, 150, Q.plate),
  item('kou_shui_ji', '口水鸡', 170, 16, 4, 10, 200, Q.oil),
  item('steamed_fish', '清蒸鱼', 110, 18, 1, 4, 200, Q.plate, ['清蒸鲈鱼', '蒸鱼']),
  item('grilled_fish', '烤鱼', 160, 16, 4, 9, 300, Q.oil),
  item('shrimp_boil', '白灼虾', 95, 19, 1, 1.5, 180, Q.plate),
  item('egg_custard', '蒸蛋羹', 70, 7, 2, 4, 200, Q.bowl, ['鸡蛋羹']),
  item('tea_egg', '茶叶蛋', 140, 12, 2, 9, 60, Q.snack),
  item('boiled_egg', '水煮蛋', 140, 12, 1, 10, 50, Q.snack, ['鸡蛋']),
  item('scrambled_egg', '炒鸡蛋', 170, 12, 2, 13, 100, Q.oil),
  item('chicken_breast', '鸡胸肉（烹）', 130, 25, 1, 3, 150, Q.plate, ['鸡胸']),
  item('chicken_salad', '鸡胸肉沙拉', 95, 12, 5, 3, 350, Q.oil, ['沙拉']),
  item('beef_stir', '青椒牛肉', 150, 14, 5, 8, 220, Q.oil),
  item('tomato_beef', '番茄牛腩', 130, 12, 6, 7, 280, Q.bowl),
  item('spare_ribs', '糖醋排骨', 240, 14, 12, 15, 180, Q.plate),
  item('braised_chicken', '黄焖鸡', 160, 14, 8, 8, 300, Q.bowl),
  item('curry_chicken', '咖喱鸡饭配菜', 150, 12, 8, 8, 250, Q.oil),
  item('broccoli', '白灼西兰花', 35, 3, 5, 0.5, 150, Q.oil, ['西兰花']),
  item('greens', '清炒时蔬', 50, 2, 5, 3, 180, Q.oil, ['青菜', '炒青菜']),
  item('cabbage', '手撕包菜', 70, 2, 6, 4, 180, Q.oil),
  item('potato_silk', '酸辣土豆丝', 90, 2, 14, 3, 180, Q.oil),
  item('eggplant', '鱼香茄子', 120, 2, 10, 8, 200, Q.oil),
  item('tofu_home', '家常豆腐', 140, 9, 6, 9, 220, Q.oil),
  item('cold_tofu', '皮蛋豆腐', 90, 7, 3, 5, 200, Q.plate),
  item('tomato_egg_soup', '番茄蛋汤', 35, 2.5, 3, 1.5, 300, Q.soup),
  item('seaweed_soup', '紫菜蛋花汤', 25, 2, 2, 1, 300, Q.soup),
  item('hot_sour_soup', '酸辣汤', 40, 2, 4, 1.5, 300, Q.soup),
  item('kimchi', '泡菜', 30, 1.5, 5, 0.3, 80, Q.snack),
  item('sushi_salmon', '三文鱼寿司', 160, 8, 20, 5, 180, Q.plate),
  item('bibimbap', '石锅拌饭', 140, 5, 20, 4, 400, Q.bowl),
  item('korean_fried_chicken', '韩式炸鸡', 260, 14, 16, 15, 200, Q.plate),
  item('pizza_slice', '披萨（一块）', 270, 11, 30, 11, 120, Q.snack),
  item('burger', '汉堡', 250, 12, 25, 12, 200, Q.snack),
  item('fries', '薯条', 300, 3, 38, 15, 100, Q.snack),
  item('pasta_tomato', '番茄意面', 140, 5, 22, 3, 350, Q.bowl),
  item('salad_veg', '蔬菜沙拉', 50, 2, 6, 2, 250, Q.oil),
  item('oat_yogurt', '燕麦酸奶碗', 110, 6, 15, 3, 280, Q.bowl, ['酸奶碗']),
  item('yogurt', '原味酸奶', 70, 4, 8, 2.5, 200, Q.snack, ['酸奶']),
  item('greek_yogurt', '希腊酸奶', 90, 9, 5, 3, 170, Q.snack),
  item('milk', '牛奶', 55, 3, 5, 2.5, 250, Q.drink),
  item('latte', '拿铁', 45, 2.5, 4, 2, 300, Q.drink, ['咖啡拿铁']),
  item('americano', '美式咖啡', 3, 0.1, 0.5, 0, 300, Q.drink, ['美式']),
  item('milk_tea', '奶茶', 60, 1, 10, 2, 400, Q.drink, ['珍珠奶茶']),
  item('bubble_tea', '珍珠奶茶', 80, 1, 14, 2.5, 450, Q.drink),
  item('cola', '可乐', 42, 0, 10.6, 0, 330, Q.drink),
  item('juice', '鲜榨果汁', 50, 0.5, 12, 0.1, 300, Q.drink),
  item('apple', '苹果', 52, 0.3, 14, 0.2, 180, Q.snack),
  item('banana', '香蕉', 90, 1, 23, 0.3, 120, Q.snack),
  item('orange', '橙子', 47, 0.9, 12, 0.1, 200, Q.snack),
  item('grape', '葡萄', 70, 0.6, 17, 0.2, 150, Q.snack),
  item('nuts', '坚果混合', 600, 18, 20, 50, 30, Q.snack, ['每日坚果']),
  item('chips', '薯片', 530, 6, 50, 34, 40, Q.snack),
  item('biscuit', '饼干', 480, 6, 65, 22, 40, Q.snack),
  item('chocolate', '巧克力', 550, 6, 55, 35, 30, Q.snack),
  item('bread_toast', '吐司面包', 265, 8, 50, 3.5, 70, Q.snack, ['面包']),
  item('sandwich', '三明治', 220, 10, 25, 8, 180, Q.snack),
  item('porridge_sweet', '八宝粥', 80, 2, 16, 1, 280, Q.bowl),
  item('tofu_pudding', '豆花', 50, 3.5, 5, 1.5, 200, Q.bowl),
  item('rice_noodle', '过桥米线', 100, 4, 16, 2, 450, Q.noodle, ['米线']),
  item('chao_he_fen', '炒河粉', 150, 4, 22, 5, 350, Q.noodle, ['河粉']),
  item('luo_si_fen', '螺蛳粉', 130, 4, 20, 3.5, 400, Q.noodle),
  item('shao_kao', '烧烤拼盘（估）', 220, 14, 6, 16, 200, Q.oil, ['烧烤']),
  item('chuan', '羊肉串', 250, 18, 2, 20, 80, Q.snack, ['烤串']),
  item('kao_lengmian', '烤冷面', 200, 5, 30, 7, 220, Q.snack),
  item('huanggua', '拍黄瓜', 40, 1, 4, 2, 150, Q.oil),
  item('liangpi', '凉皮', 120, 3, 22, 2, 300, Q.noodle),
  item('fuzhu', '干煸肥肠（估）', 280, 12, 4, 24, 150, Q.oil),
  item('suan_cai_yu', '酸菜鱼', 120, 12, 4, 6, 350, Q.soup),
  item('shui_zhu_yu', '水煮鱼', 150, 14, 4, 9, 350, Q.oil),
  item('gan_guo', '干锅花菜', 120, 4, 8, 8, 250, Q.oil),
  item('xi_hong_shi_chao_dan_fan', '盖浇饭（番茄蛋）', 140, 5, 20, 4, 400, Q.bowl, ['盖饭']),
  item('pai_gu_fan', '排骨饭', 160, 8, 20, 5, 420, Q.bowl),
  item('teriyaki_chicken_rice', '照烧鸡排饭', 170, 10, 22, 5, 420, Q.bowl),
  item('salmon_rice', '三文鱼饭', 160, 12, 18, 5, 350, Q.bowl),
  item('corn', '玉米', 90, 3, 19, 1, 180, Q.snack),
  item('sweet_potato', '烤红薯', 90, 1.5, 20, 0.2, 200, Q.snack, ['红薯']),
  item('edamame', '毛豆', 120, 11, 9, 5, 100, Q.snack),
  item('hummus_veg', '蔬菜蘸酱', 100, 3, 10, 5, 150, Q.snack),
]

export function listFoodNames(): string[] {
  return CHINESE_FOOD_DB.map((f) => f.name)
}

export function findFoodByName(name: string): FoodDbEntry | undefined {
  const n = name.trim()
  return (
    CHINESE_FOOD_DB.find((f) => f.name === n) ||
    CHINESE_FOOD_DB.find((f) => f.aliases?.includes(n)) ||
    CHINESE_FOOD_DB.find((f) => n.includes(f.name) || f.name.includes(n)) ||
    CHINESE_FOOD_DB.find((f) => f.aliases?.some((a) => n.includes(a) || a.includes(n)))
  )
}

export function macrosForGrams(entry: FoodDbEntry, grams: number) {
  const factor = grams / 100
  return {
    kcal: Math.round(entry.kcalPer100g * factor),
    proteinG: Math.round(entry.proteinPer100g * factor * 10) / 10,
    carbsG: Math.round(entry.carbsPer100g * factor * 10) / 10,
    fatG: Math.round(entry.fatPer100g * factor * 10) / 10,
  }
}
