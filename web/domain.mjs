export const fields = ['energy-kcal','proteins','fiber','salt','fat','carbohydrates','vitamin-c','calcium','potassium','vitamin-b1','vitamin-b2','magnesium']
export const labels = ['エネルギー','たんぱく質','食物繊維','食塩相当量','脂質','炭水化物','ビタミンC','カルシウム','カリウム','ビタミンB1','ビタミンB2','マグネシウム']
export const ages = ['18〜29','30〜49','50〜64','65〜74','75以上']

// MHLW 2025, tables 2, 6, 34. Rows are in age order.
export const targets = {
  male: [[65,20,7.5],[65,22,7.5],[65,22,7.5],[60,21,7.5],[60,20,7.5]],
  female: [[50,18,6.5],[50,18,6.5],[50,18,6.5],[50,18,6.5],[50,17,6.5]]
}
// MHLW 2025 tables 19, 21, 20, 11, 12, 22. All in mg.
export const micro = {
  male: [[100,800,3000,1.1,1.6,340],[100,750,3000,1.2,1.7,380],
    [100,750,3000,1.1,1.6,370],[100,750,3000,1,1.4,350],[100,750,3000,1,1.4,330]],
  female: [[100,650,2600,0.8,1.2,280],[100,650,2600,0.9,1.2,290],
    [100,650,2600,0.8,1.2,290],[100,650,2600,0.8,1.1,280],[100,600,2600,0.7,1.1,270]]
}
export const unit=i=>i>=6?'mg':i?'g':'kcal'
export function week(last){
  const end=Date.parse(last+'T00:00:00Z')
  if(!Number.isFinite(end)) return []
  return Array.from({length:7},(_,i)=>new Date(end-(6-i)*86400000).toISOString().slice(0,10))
}

const normalize=s=>s.normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
export function findFoods(foods,query){
  const terms=normalize(query).trim().replace(/ご飯|ごはん|白米飯/g,'水稲めし 精白米')
    .split(/\s+/)
  if(!terms[0]) return []
  return foods.filter(f=>{
    const name=normalize(f.code+' '+f.name)
    return terms.every(term=>name.includes(term))
  })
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
  if (!/^\d+(\.\d{1,3})?$/.test(x) || Number(x) > (i >= 6 ? 100000 : i ? 100 : 1000))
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
    // OFF stores normalized mineral and vitamin values in grams.
    if(i>=6 && x>=0 && x<=100) return Math.round(x*1000000)
    try { return rate(x,i) } catch { return null }
  })
  return {name:p.product_name.slice(0,80),values}
}

export function endpoint(code) {
  if (!valid(code)) throw Error('バーコードの桁数・数字を確認してください')
  return 'https://world.openfoodfacts.org/api/v2/product/'+code+
    '.json?fields=code,product_name,nutriments,quantity,product_quantity_unit'
}
