import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {portion,passes,product,totals,rate,valid,endpoint,targets} from '../web/domain.mjs'

test('Lean ↔ daily decisions and portion scaling',()=>{
  const rows=readFileSync('formal/nutrition.csv','utf8').trim().split(/\r?\n/)
  assert.equal(rows.length,76)
  for(const row of rows){
    const [k,l,a,g,p]=row.split(',')
    if(g===undefined) assert.equal(portion(+k,+l),+a)
    else assert.equal(passes(k==='true',l==='true',+a,+g),p==='true')
  }
})

const code='3017620422003'
test('Open Food Facts snapshot / 15g + 85g',()=>{
  const p=product({product:{code,product_name:'Nutella',nutriments:{
    'energy-kcal_100g':539,proteins_100g:6.3,salt_100g:0.107,fiber_100g:0,
    carbohydrates_100g:57.5,fat_100g:30.9}}},code)
  assert.deepEqual(totals([15,85].map(grams=>({...p,grams}))),
    [53900000,630000,0,10700,3090000,5750000,null,null,null,null,null,null])
  assert.equal(totals([{...p,grams:15},{values:[],grams:1}])[1],null)
  assert.equal(totals([])[1],null)
})
test('untrusted data and reference table',()=>{
  assert.ok(valid(code))
  assert.throws(()=>endpoint('3017620422004'))
  assert.throws(()=>product({},code))
  assert.throws(()=>product({product:{code,quantity:'250ml',product_name:'x'}},code))
  for(const x of [-1,NaN,Infinity,101,'1.0001']) assert.throws(()=>rate(x,1))
  assert.deepEqual(targets.female[4],[50,17,6.5])
  assert.deepEqual(targets.male[1],[65,22,7.5])
})
test('live product', {skip: !process.env.LIVE_OFF},async()=>{
  const res=await fetch(endpoint(code),{headers:{'User-Agent':'MealLedger/1.0 (github.com/kkacha624-netizen/food-management-app)'},signal:AbortSignal.timeout(15000)})
  assert.ok(res.ok)
  const item=product(await res.json(),code)
  assert.ok(item.name && item.values[0]>0 && item.values[1]>0)
  console.log(item)
})

import {week,findFoods,micro} from '../web/domain.mjs'
test('calendar window and mg inputs match Lean',()=>{
  const dates=week('2026-03-03')
  assert.deepEqual(dates,['2026-02-25','2026-02-26','2026-02-27','2026-02-28','2026-03-01','2026-03-02','2026-03-03'])
  for(const row of readFileSync('formal/week.csv','utf8').trim().split(/\r?\n/)){
    const [kind,value,expected]=row.split(',')
    if(kind==='mg') assert.equal(rate(value,6),+expected)
    else assert.equal(week('2026-01-09').includes('2026-01-'+String(+value+1).padStart(2,'0')),expected==='true')
  }
  assert.equal(week('2024-03-01')[5],'2024-02-29')
})
test('domestic foods, nutrients and legacy records',()=>{
  const foods=JSON.parse(readFileSync('web/foods.json','utf8'))
  assert.equal(new Set(foods.map(f=>f.code)).size,2538)
  for(const item of foods){
    assert.equal(item.values.length,12)
    item.values.forEach((v,i)=>{if(v!==null)assert.equal(rate(v/1000,i),v)})
  }
  const rice=findFoods(foods,'ご飯 うるち米').find(f=>f.code==='01088')
  assert.deepEqual(rice.values.slice(6),[0,3000,29000,20,10,7000])
  assert.equal(totals([{...rice,grams:150}])[7],450000)
  assert.equal(totals([{values:[100,0,0,0,0,0],grams:20}])[6],null)
  assert.ok(findFoods(foods,'ばなな').length)
  assert.deepEqual(micro.female[4],[100,600,2600,0.7,1.1,270])
  const p=product({product:{code,product_name:'sample',nutriments:{calcium_100g:0.12,'vitamin-b1_100g':0.00002}}},code)
  assert.equal(p.values[7],120000)
  assert.equal(p.values[9],20)
})
