import {ages,labels,targets,totals,passes,rate,product,endpoint,valid} from './domain.mjs'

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
  const el=text('input','',text('label',label+(i?' (g)':' (kcal)'),$('fields')))
  el.inputMode='decimal'
  el.maxLength=8
  return el
})
function save(rows){
  if(!day.value) throw Error('記録日を指定してください')
  localStorage.setItem(key(),JSON.stringify(rows))
  render()
}
const fmt=x=>x===null?'不明':String(x/100000)
function render(){
  const rows=read(), amounts=totals(rows)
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
  const controls=['search','manual','scan','code'].map($)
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
