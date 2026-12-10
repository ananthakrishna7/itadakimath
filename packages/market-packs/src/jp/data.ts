import type { MarketPack, PackIngredient } from "../types.js";

/**
 * Prototype seed for the JP market pack.
 * Nutrition values are rounded approximations based on the Standard Tables of Food Composition
 * in Japan (MEXT, 2020, 8th ed.). They have NOT been individually verified against the source;
 * verify before relying on them. Prices are rough illustrative supermarket prices (JPY).
 */
const n = (caloriesKcal: number, proteinG: number, carbsG: number, fatG: number, fiberG: number, saltEquivG: number) =>
  ({ caloriesKcal, proteinG, carbsG, fatG, fiberG, saltEquivG });

const ing = (
  key: string, en: string, ja: string, category: string, aliases: string[],
  per100g: ReturnType<typeof n>, unitWeightG: number, typicalPricePer100g: number,
  defaultStorage: PackIngredient["defaultStorage"], densityGPerMl?: number,
): PackIngredient => ({
  ref: `jp.ing.${key}`, canonicalName: key, category, names: { en, ja }, aliases, per100g,
  unitWeightG, typicalPricePer100g, defaultStorage, ...(densityGPerMl ? { densityGPerMl } : {}),
});

export const ingredients: PackIngredient[] = [
  ing("rice_cooked", "Cooked rice", "ごはん", "grain", ["ご飯", "めし", "白米", "rice"], n(156, 2.5, 37.1, 0.3, 1.5, 0), 150, 40, "pantry"),
  ing("rice_raw", "Rice (uncooked)", "米", "grain", ["精白米", "こめ", "お米", "コメ"], n(342, 6.1, 77.6, 0.9, 0.5, 0), 5000, 80, "pantry"),
  ing("egg", "Egg", "卵", "egg", ["たまご", "玉子", "鶏卵", "egg", "eggs"], n(142, 12.2, 0.4, 10.2, 0, 0.4), 50, 50, "fridge"),
  ing("chicken_breast", "Chicken breast", "鶏むね肉", "meat", ["鶏むね", "むね肉", "鶏胸", "とりむね", "chicken breast"], n(105, 23.3, 0.1, 1.9, 0, 0.1), 300, 80, "fridge"),
  ing("chicken_thigh", "Chicken thigh", "鶏もも肉", "meat", ["鶏もも", "もも肉", "とりもも", "chicken thigh"], n(190, 16.6, 0, 14.2, 0, 0.2), 300, 130, "fridge"),
  ing("pork_loin", "Pork loin (sliced)", "豚ロース", "meat", ["豚ロース", "ロース", "豚肉", "pork"], n(248, 19.3, 0.2, 19.2, 0, 0.1), 250, 200, "fridge"),
  ing("pork_minced", "Minced pork", "豚ひき肉", "meat", ["豚挽肉", "豚ひき", "ひき肉", "挽肉", "minced pork"], n(209, 17.7, 0.1, 17.2, 0, 0.1), 250, 150, "fridge"),
  ing("salmon", "Salmon fillet", "鮭", "fish", ["さけ", "しゃけ", "サーモン", "生鮭", "salmon"], n(124, 22.3, 0.1, 4.1, 0, 0.2), 80, 250, "fridge"),
  ing("tofu", "Tofu (firm)", "木綿豆腐", "tofu", ["豆腐", "とうふ", "もめん", "tofu"], n(73, 7.0, 1.5, 4.9, 1.1, 0), 300, 30, "fridge"),
  ing("natto", "Natto", "納豆", "natto", ["なっとう", "natto"], n(190, 16.5, 12.1, 10.0, 6.7, 0), 45, 60, "fridge"),
  ing("cabbage", "Cabbage", "キャベツ", "vegetable", ["きゃべつ", "cabbage"], n(21, 1.3, 5.2, 0.2, 1.8, 0), 1200, 15, "fridge"),
  ing("onion", "Onion", "玉ねぎ", "vegetable", ["たまねぎ", "玉葱", "タマネギ", "onion"], n(33, 1.0, 8.4, 0.1, 1.5, 0), 200, 20, "pantry"),
  ing("carrot", "Carrot", "にんじん", "vegetable", ["人参", "ニンジン", "carrot"], n(35, 0.7, 9.3, 0.2, 2.8, 0.1), 150, 30, "fridge"),
  ing("potato", "Potato", "じゃがいも", "vegetable", ["ジャガイモ", "馬鈴薯", "ばれいしょ", "potato"], n(59, 1.8, 17.3, 0.1, 1.3, 0), 150, 30, "pantry"),
  ing("spinach", "Spinach", "ほうれん草", "leafy", ["ほうれんそう", "ホウレン草", "spinach"], n(18, 2.2, 3.1, 0.4, 2.8, 0), 200, 75, "fridge"),
  ing("green_onion", "Green onion", "長ねぎ", "vegetable", ["ねぎ", "ネギ", "長ネギ", "白ねぎ", "葱", "green onion", "leek"], n(35, 1.4, 8.3, 0.1, 2.5, 0), 100, 60, "fridge"),
  ing("bean_sprouts", "Bean sprouts", "もやし", "leafy", ["モヤシ", "bean sprouts"], n(15, 1.7, 2.6, 0.1, 1.3, 0), 200, 15, "fridge"),
  ing("eggplant", "Eggplant", "なす", "vegetable", ["ナス", "茄子", "eggplant", "brinjal", "aubergine"], n(18, 1.1, 5.1, 0.1, 2.2, 0), 80, 50, "fridge"),
  ing("tomato", "Tomato", "トマト", "vegetable", ["とまと", "tomato"], n(20, 0.7, 4.7, 0.1, 1.0, 0), 150, 60, "fridge"),
  ing("cucumber", "Cucumber", "きゅうり", "vegetable", ["キュウリ", "胡瓜", "cucumber"], n(13, 1.0, 3.0, 0.1, 1.1, 0), 100, 40, "fridge"),
  ing("daikon", "Daikon", "大根", "vegetable", ["だいこん", "ダイコン", "daikon"], n(15, 0.5, 4.1, 0.1, 1.4, 0), 1000, 15, "fridge"),
  ing("shiitake", "Shiitake", "しいたけ", "vegetable", ["椎茸", "シイタケ", "shiitake"], n(25, 3.1, 6.4, 0.3, 4.9, 0), 100, 150, "fridge"),
  ing("banana", "Banana", "バナナ", "fruit", ["ばなな", "banana"], n(93, 1.1, 22.5, 0.2, 1.1, 0), 100, 25, "pantry"),
  ing("milk", "Milk", "牛乳", "dairy", ["ぎゅうにゅう", "ミルク", "milk"], n(61, 3.3, 4.8, 3.8, 0, 0.1), 1000, 25, "fridge", 1.03),
  ing("yogurt", "Plain yogurt", "ヨーグルト", "dairy", ["よーぐると", "yogurt"], n(56, 3.6, 4.9, 3.0, 0, 0.1), 400, 40, "fridge"),
  ing("udon", "Udon (boiled)", "ゆでうどん", "noodle", ["うどん", "udon"], n(95, 2.6, 21.6, 0.4, 1.3, 0.3), 200, 25, "fridge"),
  ing("bread", "White bread", "食パン", "bread", ["しょくぱん", "パン", "bread"], n(248, 8.9, 46.4, 4.1, 4.2, 1.2), 360, 50, "pantry"),
  ing("miso", "Miso", "みそ", "condiment", ["味噌", "ミソ", "miso"], n(182, 12.5, 21.9, 6.0, 4.9, 12.4), 750, 80, "fridge"),
  ing("soy_sauce", "Soy sauce", "しょうゆ", "condiment", ["醤油", "しょう油", "ショウユ", "soy sauce"], n(77, 7.7, 7.9, 0, 0, 14.5), 1000, 30, "pantry", 1.18),
  ing("curry_roux", "Curry roux", "カレールウ", "condiment", ["カレールー", "カレー", "curry roux"], n(474, 6.5, 44.7, 34.1, 6.4, 10.6), 200, 120, "pantry"),
  ing("sugar", "Sugar", "砂糖", "condiment", ["さとう", "上白糖", "sugar"], n(391, 0, 99.3, 0, 0, 0), 1000, 25, "pantry"),
  ing("vegetable_oil", "Vegetable oil", "サラダ油", "condiment", ["油", "サラダオイル", "oil"], n(887, 0, 0, 100, 0, 0), 1000, 40, "pantry", 0.91),
  ing("salt", "Salt", "塩", "condiment", ["しお", "食塩", "salt"], n(0, 0, 0, 0, 0, 99.5), 500, 20, "pantry"),
];

export const pack: MarketPack = {
  manifest: {
    code: "JP",
    name: { en: "Japan", ja: "日本" },
    currency: "JPY",
    defaultLocale: "ja",
    version: "0.1.0-prototype",
    dataNotes:
      "Prototype seed. Nutrition values are rounded approximations based on the MEXT Standard Tables of Food Composition in Japan (2020, 8th ed.) and are not individually verified. Convenience-store items are generic illustrations, not real products. Prices are illustrative.",
    dataLicenses: [{ source: "MEXT Standard Tables of Food Composition in Japan (2020)", license: "Attribution (Government of Japan terms of use)", url: "https://www.mext.go.jp/a_menu/syokuhinseibun/" }],
  },
  ingredients,
  foodItems: [
    { ref: "jp.food.onigiri_salmon", name: { en: "Salmon onigiri", ja: "鮭おにぎり" }, category: "konbini", servingSizeG: 110, serving: n(180, 4.5, 38, 1.5, 0.6, 1.2), typicalPrice: 160 },
    { ref: "jp.food.salad_chicken", name: { en: "Salad chicken", ja: "サラダチキン" }, category: "konbini", servingSizeG: 110, serving: n(110, 24, 0.5, 1.5, 0, 1.3), typicalPrice: 298 },
    { ref: "jp.food.boiled_egg", name: { en: "Boiled egg", ja: "ゆで卵" }, category: "konbini", servingSizeG: 55, serving: n(75, 6.5, 0.3, 5.5, 0, 0.6), typicalPrice: 100 },
    { ref: "jp.food.makunouchi", name: { en: "Makunouchi bento", ja: "幕の内弁当" }, category: "konbini", servingSizeG: 420, serving: n(650, 22, 95, 18, 4, 3.5), typicalPrice: 598 },
    { ref: "jp.food.green_salad", name: { en: "Green salad", ja: "野菜サラダ" }, category: "konbini", servingSizeG: 120, serving: n(40, 1.5, 6, 1, 2, 0.4), typicalPrice: 258 },
    { ref: "jp.food.soba_cold", name: { en: "Cold soba", ja: "ざるそば" }, category: "konbini", servingSizeG: 300, serving: n(400, 15, 78, 3, 5, 3.0), typicalPrice: 420 },
    { ref: "jp.food.teishoku", name: { en: "Grilled-fish set meal", ja: "焼き魚定食" }, category: "restaurant", servingSizeG: 500, serving: n(700, 32, 95, 18, 5, 4.5), typicalPrice: 900 },
  ],
  recipes: [
    { ref: "jp.recipe.oyakodon", title: { en: "Oyakodon (chicken & egg bowl)", ja: "親子丼" }, cuisine: "japanese", servings: 1, minutes: 20,
      ingredients: [{ ref: "jp.ing.rice_cooked", grams: 200 }, { ref: "jp.ing.chicken_thigh", grams: 80 }, { ref: "jp.ing.egg", grams: 100 }, { ref: "jp.ing.onion", grams: 50 }, { ref: "jp.ing.soy_sauce", grams: 18 }, { ref: "jp.ing.sugar", grams: 5 }],
      steps: { en: ["Simmer sliced onion and chicken in soy sauce, sugar and a little water.", "Pour over beaten eggs, cover until just set.", "Slide onto rice."], ja: ["玉ねぎと鶏肉をしょうゆ・砂糖・水で煮る。", "溶き卵を回し入れ、ふたをして半熟にする。", "ごはんにのせる。"] } },
    { ref: "jp.recipe.yasai_itame", title: { en: "Stir-fried vegetables with pork", ja: "肉野菜炒め" }, cuisine: "japanese", servings: 1, minutes: 15,
      ingredients: [{ ref: "jp.ing.cabbage", grams: 150 }, { ref: "jp.ing.bean_sprouts", grams: 100 }, { ref: "jp.ing.carrot", grams: 30 }, { ref: "jp.ing.pork_loin", grams: 60 }, { ref: "jp.ing.vegetable_oil", grams: 8 }, { ref: "jp.ing.soy_sauce", grams: 6 }, { ref: "jp.ing.salt", grams: 1 }, { ref: "jp.ing.rice_cooked", grams: 150 }],
      steps: { en: ["Fry the pork, then add carrot, cabbage and sprouts on high heat.", "Season with salt and soy sauce. Serve with rice."], ja: ["豚肉を炒め、にんじん・キャベツ・もやしを強火で炒める。", "塩としょうゆで味をととのえ、ごはんと一緒に。"] } },
    { ref: "jp.recipe.miso_soup", title: { en: "Tofu miso soup", ja: "豆腐の味噌汁" }, cuisine: "japanese", servings: 1, minutes: 10,
      ingredients: [{ ref: "jp.ing.tofu", grams: 50 }, { ref: "jp.ing.green_onion", grams: 10 }, { ref: "jp.ing.miso", grams: 15 }],
      steps: { en: ["Heat 200 ml water (with dashi if you have it), add cubed tofu.", "Turn off heat, dissolve miso, add green onion."], ja: ["水200ml（あればだし）を温め、さいの目の豆腐を入れる。", "火を止めて味噌を溶き、ねぎを加える。"] } },
    { ref: "jp.recipe.salmon_set", title: { en: "Salted salmon set with spinach", ja: "鮭の塩焼き定食" }, cuisine: "japanese", servings: 1, minutes: 15,
      ingredients: [{ ref: "jp.ing.salmon", grams: 80 }, { ref: "jp.ing.salt", grams: 1 }, { ref: "jp.ing.spinach", grams: 70 }, { ref: "jp.ing.soy_sauce", grams: 5 }, { ref: "jp.ing.rice_cooked", grams: 150 }],
      steps: { en: ["Salt and grill the salmon.", "Blanch spinach, squeeze, dress with soy sauce.", "Serve with rice."], ja: ["鮭に塩をふって焼く。", "ほうれん草をゆでて絞り、しょうゆをかける。", "ごはんと一緒に。"] } },
    { ref: "jp.recipe.shogayaki", title: { en: "Ginger pork", ja: "豚の生姜焼き" }, cuisine: "japanese", servings: 1, minutes: 20,
      ingredients: [{ ref: "jp.ing.pork_loin", grams: 100 }, { ref: "jp.ing.onion", grams: 50 }, { ref: "jp.ing.soy_sauce", grams: 18 }, { ref: "jp.ing.sugar", grams: 5 }, { ref: "jp.ing.vegetable_oil", grams: 5 }, { ref: "jp.ing.cabbage", grams: 50 }, { ref: "jp.ing.rice_cooked", grams: 150 }],
      steps: { en: ["Fry pork and onion, glaze with soy sauce, sugar (and grated ginger).", "Serve with shredded cabbage and rice."], ja: ["豚肉と玉ねぎを炒め、しょうゆ・砂糖（あればしょうが）でからめる。", "千切りキャベツとごはんを添える。"] } },
    { ref: "jp.recipe.natto_gohan", title: { en: "Natto rice", ja: "納豆ごはん" }, cuisine: "japanese", servings: 1, minutes: 3,
      ingredients: [{ ref: "jp.ing.rice_cooked", grams: 150 }, { ref: "jp.ing.natto", grams: 45 }, { ref: "jp.ing.green_onion", grams: 5, optional: true }, { ref: "jp.ing.soy_sauce", grams: 3 }],
      steps: { en: ["Stir natto with soy sauce, put on rice, top with green onion."], ja: ["納豆にしょうゆを混ぜ、ごはんにのせてねぎを散らす。"] } },
    { ref: "jp.recipe.mabo_tofu", title: { en: "Mapo tofu (mild)", ja: "麻婆豆腐" }, cuisine: "japanese_chinese", servings: 1, minutes: 20,
      ingredients: [{ ref: "jp.ing.tofu", grams: 150 }, { ref: "jp.ing.pork_minced", grams: 50 }, { ref: "jp.ing.green_onion", grams: 10 }, { ref: "jp.ing.miso", grams: 10 }, { ref: "jp.ing.soy_sauce", grams: 6 }, { ref: "jp.ing.vegetable_oil", grams: 5 }, { ref: "jp.ing.rice_cooked", grams: 150 }],
      steps: { en: ["Fry minced pork, add miso, soy sauce and a little water.", "Add cubed tofu, simmer, finish with green onion. Serve with rice."], ja: ["ひき肉を炒め、味噌・しょうゆ・水少々を加える。", "豆腐を入れて煮て、ねぎを散らす。ごはんと一緒に。"] } },
    { ref: "jp.recipe.curry", title: { en: "Japanese curry rice", ja: "カレーライス" }, cuisine: "japanese", servings: 1, minutes: 35,
      ingredients: [{ ref: "jp.ing.rice_cooked", grams: 200 }, { ref: "jp.ing.chicken_thigh", grams: 60 }, { ref: "jp.ing.potato", grams: 60 }, { ref: "jp.ing.carrot", grams: 30 }, { ref: "jp.ing.onion", grams: 50 }, { ref: "jp.ing.curry_roux", grams: 20 }, { ref: "jp.ing.vegetable_oil", grams: 4 }],
      steps: { en: ["Fry chicken and vegetables, add water and simmer until soft.", "Turn off heat, melt in the roux, simmer briefly. Serve over rice."], ja: ["鶏肉と野菜を炒め、水を加えてやわらかくなるまで煮る。", "火を止めてルウを溶かし、少し煮る。ごはんにかける。"] } },
  ],
  expiryDefaults: [
    { category: "leafy", storage: "fridge", shelfLifeDays: 4 },
    { category: "vegetable", storage: "fridge", shelfLifeDays: 7 },
    { category: "vegetable", storage: "pantry", shelfLifeDays: 14 },
    { category: "fruit", storage: "pantry", shelfLifeDays: 5 },
    { category: "meat", storage: "fridge", shelfLifeDays: 3 },
    { category: "meat", storage: "freezer", shelfLifeDays: 30 },
    { category: "fish", storage: "fridge", shelfLifeDays: 2 },
    { category: "fish", storage: "freezer", shelfLifeDays: 30 },
    { category: "tofu", storage: "fridge", shelfLifeDays: 5 },
    { category: "natto", storage: "fridge", shelfLifeDays: 7 },
    { category: "egg", storage: "fridge", shelfLifeDays: 14 },
    { category: "dairy", storage: "fridge", shelfLifeDays: 7 },
    { category: "noodle", storage: "fridge", shelfLifeDays: 5 },
    { category: "bread", storage: "pantry", shelfLifeDays: 4 },
    { category: "grain", storage: "pantry", shelfLifeDays: 180 },
    { category: "condiment", storage: "pantry", shelfLifeDays: 180 },
    { category: "condiment", storage: "fridge", shelfLifeDays: 90 },
  ],
  unitsToGrams: { "合": 150 },
  equivalents: [{ target: "jp.ing.rice_cooked", source: "jp.ing.rice_raw", factor: 1 / 2.2 }],
};
