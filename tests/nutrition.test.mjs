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
    [53900000,630000,0,10700,3090000,5750000])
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
