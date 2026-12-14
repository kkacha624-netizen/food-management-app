export const fields = ['energy-kcal','proteins','fiber','salt','fat','carbohydrates']
export const labels = ['エネルギー','たんぱく質','食物繊維','食塩相当量','脂質','炭水化物']
export const ages = ['18〜29','30〜49','50〜64','65〜74','75以上']

// MHLW 2025, tables 2, 6, 34. Rows are in age order.
export const targets = {
  male: [[65,20,7.5],[65,22,7.5],[65,22,7.5],[60,21,7.5],[60,20,7.5]],
  female: [[50,18,6.5],[50,18,6.5],[50,18,6.5],[50,18,6.5],[50,17,6.5]]
}
export const portion = (rate, grams) => rate * grams
export const passes = (known, limit, amount, goal) =>
  known && (limit ? amount < goal : amount >= goal)

export function totals(rows) {
  return fields.map((_,i) => {
    if (!rows.length || rows.some(r => r.values[i] == null)) return null
    return rows.reduce((sum,r) => sum + portion(r.values[i], r.grams), 0)
  })
}

export function rate(x,i) {
  if (x === '' || x == null) return null
  if (!/^\d+(\.\d{1,3})?$/.test(x) || Number(x) > (i ? 100 : 1000))
    throw Error('100g当たりの数値を小数3桁以内で確認してください')
  return Math.round(Number(x)*1000)
}

export function valid(code) {
  if (!/^(?:\d{8}|\d{12}|\d{13})$/.test(code)) return false
  return [...code].reverse().reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10===0
}

export function product(data,code) {
  const p=data.product
  if (!p || p.code !== code || typeof p.product_name !== 'string')
    throw Error('未登録です。包装から入力してください')
  if (/\b(?:ml|cl|dl|l|litres?|liters?)\b/i.test(String(p.quantity).replace(/\d/g,' ')) ||
      /^(ml|cl|dl|l)$/i.test(p.product_quantity_unit))
    throw Error('容量表示の商品です。100g換算できる場合のみ手入力してください')
  const values=fields.map((key,i)=>{
    const x=p.nutriments?.[key+'_100g']
    if (typeof x !== 'number') return null
    try { return rate(x,i) } catch { return null }
  })
  return {name:p.product_name.slice(0,80),values}
}

export function endpoint(code) {
  if (!valid(code)) throw Error('バーコードの桁数・数字を確認してください')
  return 'https://world.openfoodfacts.org/api/v2/product/'+code+
    '.json?fields=code,product_name,nutriments,quantity,product_quantity_unit'
}
