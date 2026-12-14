import {ages,labels,targets,totals,passes,rate,product,endpoint,valid,unit,micro,week,findFoods} from './domain.mjs'

const $=id=>document.getElementById(id)
const day=$('day'), sex=$('sex'), age=$('age'), entry=$('entry')
const dialog=document.querySelector('dialog')
const tell=text=>{ $('notice').textContent=text }
const key=()=> 'hitosara.v1.'+day.value
const read=()=>JSON.parse(localStorage.getItem(key()) || '[]')
const text=(tag,value,parent,cls='')=>{
  const el=document.createElement(tag)
  el.textContent=value
  el.className=cls
  parent.append(el)
  return el
}
const now=new Date()
day.value=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
ages.forEach((a,i)=>age.add(new Option(a+'歳',i)))
const inputs=labels.map((label,i)=>{
  const el=text('input','',text('label',label+' ('+unit(i)+')',$('fields')))
  el.inputMode='decimal'
  el.maxLength=10
  return el
})
function save(rows){
  if(!day.value) throw Error('記録日を指定してください')
  localStorage.setItem(key(),JSON.stringify(rows))
  render()
}
const fmt=x=>x===null?'不明':String(x/100000)
function render(){
  if(!day.value) day.value=day.defaultValue
  const rows=read(), amounts=totals(rows)
  drawWeek()
  $('micro').replaceChildren()
  const limits=micro[sex.value]?.[age.value]
  for(let i=6;i<labels.length;i++){
    const goal=limits?.[i-6], x=amounts[i]
    const row=text('div','',$('micro'),'row')
    text('span',labels[i],row)
    text('b',rows.length?fmt(x):'—',row)
    if(goal){
      const ok=passes(x!==null,false,x,Math.round(goal*100000))
      text('small',goal+'以上 '+(x===null?'':ok?'到達':'未達'),row)
    }
  }
  const goals=targets[sex.value]?.[age.value]
  $('profile').textContent=goals?sex.selectedOptions[0].text+' '+ages[age.value]+'歳':'未設定'
  $('count').textContent=rows.length+' 件'
  $('energy').textContent=rows.length?fmt(amounts[0]):'—'
  text('small',' kcal',$('energy'))
  $('metrics').replaceChildren()
  for(let i=1;i<=3;i++){
    const x=amounts[i], goal=goals?.[i-1], upper=i===3
    const row=text('div','',$('metrics'),'row')
    text('span',labels[i],row)
    text('span',rows.length?fmt(x)+(x===null?'':' g'):'—',row)
    if(goal){
      const ok=passes(x!==null,upper,x,goal*100000)
      const verdict=!rows.length||x===null?'':ok?(upper?'範囲内':'到達'):(upper?'目標外':'未達')
      text('small',goal+' g'+(upper?'未満 ':'以上 ')+verdict,row,upper&&!ok?'warn':'')
      if(x!==null){
        const bar=text('progress','',$('metrics'))
        bar.max=goal*100000
        bar.value=x
        bar.setAttribute('aria-label',labels[i])
      }
    }
  }
  $('macros').textContent=[4,5].map(i=>labels[i]+' '+(!rows.length?'—':amounts[i]===null?'不明':fmt(amounts[i])+' g')).join('　')
  $('list').textContent=rows.length?'':'まだ記録がありません'
  for(const r of rows){
    const row=text('div','',$('list'),'row')
    text('span',r.name+' · '+r.grams+' g',row)
    text('button','削除',row).onclick=()=>{
      if(confirm(r.name+' を削除しますか？')){
        try {save(read().filter(m=>m.id!==r.id))}
        catch {tell('削除できませんでした')}
      }
    }
  }
}
for(const el of [sex,age,day]) el.onchange=render
day.defaultValue=day.value
labels.forEach((label,i)=>$('nutrient').add(new Option(label,i)))
$('nutrient').onchange=drawWeek
try{render()}catch{tell('ブラウザの保存設定を確認してください')}
function edit(item){
  entry.reset()
  $('food').value=item?.name||''
  inputs.forEach((input,i)=>input.value=item?.values[i]!=null?item.values[i]/1000:'')
  entry.hidden=false
  entry.scrollIntoView({block:'nearest'})
}
$('cancel').onclick=()=>{entry.hidden=true;tell('')}
$('manual').onclick=()=>{tell('');edit()}
entry.onsubmit=e=>{
  e.preventDefault()
  try{
    const values=inputs.map((el,i)=>rate(el.value.trim(),i))
    const name=$('food').value.trim(),grams=Number($('grams').value)
    if(!name||values.every(v=>v===null)) throw Error('食品名と栄養成分を1つ以上入力してください')
    const rows=read()
    if(rows.length>=1000) throw Error('1日の登録上限です')
    save([...rows,{id:crypto.randomUUID(),name,grams,values}])
    entry.hidden=true
    tell('記録しました')
    window.scrollTo(0,0)
  }catch(error){tell(error instanceof DOMException?'保存できません。容量と設定を確認してください':error.message)}
}
async function search(){
  const code=$('code').value.trim()
  if(!valid(code)) return tell('番号を確認してください（8・12・13桁）')
  entry.hidden=true
  const controls=['search','manual','scan','code','query'].map($)
  controls.forEach(el=>el.disabled=true)
  tell('食品を検索中…')
  try{
    const res=await fetch(endpoint(code),{credentials:'omit',signal:AbortSignal.timeout(12000)})
    if(!res.ok) throw Error(res.status===404?'未登録です。包装から入力できます':'検索できません。手入力できます')
    const item=product(await res.json(),code)
    tell('Open Food Facts の登録値です。単位・商品名・数値を確認してください')
    edit(item)
  }catch(e){
    tell(e.constructor===Error?e.message:'通信できません。手入力できます')
    edit()
  }finally{controls.forEach(el=>el.disabled=false)}
}
$('search').onclick=search
let reader, stream, running=false
function stop(){
  running=false
  stream?.getTracks().forEach(t=>t.stop())
  stream=null
  document.querySelector('video').srcObject=null
  dialog.close()
}
$('stop').onclick=stop
dialog.oncancel=stop
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
$('scan').onclick=async()=>{
  $('scan').disabled=true
  running=true
  tell('カメラを準備中…')
  try{
    if(!reader){
      if(!window.ZXingBrowser) await new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src='https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js'
        script.integrity='sha384-ylLhng89kD62+PVK1cjm4rAYg69zDlGrbbSfAE2Eb8Xqf8RoAQCMcRoUXZh7pAPC'
        script.crossOrigin='anonymous'
        script.onload=resolve
        script.onerror=reject
        document.head.append(script)
      })
      reader=new window.ZXingBrowser.BrowserMultiFormatOneDReader()
    }
    if(!running)return
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}})
    if(!running)return
    const video=document.querySelector('video')
    video.srcObject=stream
    dialog.showModal()
    await video.play()
    tell('')
    while(running){
      let code
      try{code=reader.decode(video).getText()}catch{/* No readable code in this frame. */}
      if(code && valid(code)){
        stop()
        $('code').value=code
        await search()
        break
      }
      await new Promise(resolve=>setTimeout(resolve,240))
    }
  }catch{tell('カメラを使用できません。HTTPS接続・カメラ権限を確認するか番号を入力してください')}
  finally{stop();$('scan').disabled=false}
}

function drawWeek(){
  const index=Number($('nutrient').value)
  const days=week(day.value).map(date=>{
    const rows=JSON.parse(localStorage.getItem('hitosara.v1.'+date)||'[]')
    return {date, amount:totals(rows)[index], empty:!rows.length}
  })
  const chart=$('chart')
  chart.replaceChildren()
  const max=Math.max(1,...days.map(d=>d.amount??0))
  for(const {date,amount,empty} of days){
    const row=text('div','',chart,'row')
    text('span',date.slice(5).replace('-','/'),row)
    if(amount!==null){
      const bar=text('progress','',row)
      bar.max=max
      bar.value=amount
      bar.setAttribute('aria-label',date+' '+labels[index])
    }
    text('small',empty?'未記録':fmt(amount),row)
  }
  $('caption').textContent='単位 '+unit(index)+' ｜ 選択日までの7日間。最長の棒は期間中の最大値です。'
}

let catalog
$('query').oninput=async()=>{
  const box=$('results')
  box.replaceChildren()
  if(!$('query').value.trim()) return
  try{
    catalog??=fetch('./foods.json').then(res=>res.json())
    const items=await catalog
    const query=$('query').value.trim()
    box.replaceChildren()
    if(!query) return
    const hits=findFoods(items,query)
    text('small',hits.length+' 件'+(hits.length>30?'（先頭30件。空白区切りで絞り込み）':''),box)
    for(const item of hits.slice(0,30)){
      text('button',item.code+' '+item.name,box).onclick=()=>{
        $('query').value=''
        box.replaceChildren()
        tell('文科省の標準値です。可食部の重量を入力してください')
        edit(item)
      }
    }
  }catch{
    catalog=null
    box.textContent='食品表を読み込めません。再検索してください'
  }
}
