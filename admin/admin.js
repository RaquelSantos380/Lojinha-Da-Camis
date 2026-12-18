/* Painel administrativo da Lojinha da Camis */
const SUPABASE_URL="https://vcmpxujybffopcomgyca.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
window.camisSupabase = db;
const root=document.querySelector(".admin-page");
const money=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notice(msg,bad=false){let el=document.getElementById("admin-feedback");if(!el){el=document.createElement("div");el.id="admin-feedback";root.prepend(el)}el.textContent=msg;el.style.cssText="padding:12px 15px;margin:15px 0;border-radius:12px;background:"+(bad?"#fff0ed":"#edf8ef")+";color:"+(bad?"#9d2630":"#28633a")+";font-size:13px"}
window.addEventListener("error",event=>{if(root)notice("O painel encontrou um erro ao abrir: "+(event.message||"erro de JavaScript")+". Atualize a página; se continuar, envie esta mensagem.",true)});
window.addEventListener("unhandledrejection",event=>{if(root)notice("Não foi possível concluir uma operação do painel: "+(event.reason?.message||String(event.reason||"erro inesperado")),true)});
function loginView(){root.innerHTML=`<div class="admin-title"><span class="eyebrow">ÁREA DA VENDEDORA</span><h1>Painel da Camis ♡</h1><p>Entre com o e-mail e a senha cadastrados para a Camis.</p></div><form class="google-login-wrap" id="admin-login-form"><label for="admin-email">E-mail</label><input id="admin-email" type="email" autocomplete="username" required placeholder="E-mail da Camis"><label for="admin-password">Senha</label><input id="admin-password" type="password" autocomplete="current-password" required placeholder="Sua senha"><button class="primary-button" id="admin-login" type="submit">Entrar no painel</button><p class="login-hint">Acesso exclusivo da administradora.</p></form>`;$("admin-login-form")?.addEventListener("submit",async e=>{e.preventDefault();const b=$("admin-login");b.disabled=true;b.textContent="Entrando...";const {error}=await db.auth.signInWithPassword({email:$("admin-email").value.trim(),password:$("admin-password").value});if(error){b.disabled=false;b.textContent="Entrar no painel";notice("Não foi possível entrar: confira o e-mail e a senha.",true)}})}
function $(id){return document.getElementById(id)}
async function renderAdmin(){
 const {data:{user}}=await db.auth.getUser();if(!user){loginView();return}
 const {data:isAdmin,error:adminError}=await db.rpc("is_camis_admin");if(adminError||!isAdmin){await db.auth.signOut();loginView();notice("Esta conta não tem permissão de administradora.",true);return}
 root.innerHTML=`<div class="admin-title"><span class="eyebrow">ÁREA DA VENDEDORA</span><h1>Painel da Camis ♡</h1><p>Gerencie os pets e acompanhe as reservas da sua lojinha.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin:20px 0"><button class="primary-button" id="logout">Sair da conta</button></div><nav class="admin-tabs"><button class="admin-tab active" data-tab="pets">Inventário</button><button class="admin-tab" data-tab="pedidos">Pedidos</button><button class="admin-tab" data-tab="encomendas">Encomendas</button><button class="admin-tab admin-tab-history" data-tab="historico">Histórico</button></nav><section class="admin-panel active" id="pets"><div class="panel-heading"><div><h2>Meus pets</h2><p>Escolha como deseja adicionar ao inventário.</p></div></div><form id="pet-form" class="pet-form-preview" style="display:none"><input type="hidden" id="pet-id"><label>Categoria<select id="pet-category"><option value="pets">Pets</option><option value="toys">Brinquedos</option><option value="vehicles">Veículos</option><option value="stickers">Figurinhas</option><option value="other">Outros</option></select></label><label>Nome do pet/item<input id="pet-name" required placeholder="Ex.: Frost Fury"></label><div class="form-row"><label>Variação<input id="pet-variation" type="text" placeholder="Ex.: N, R, FR, MFR (vazio = Normal)"></label><label>Preço (R$)<input id="pet-price" type="number" min="0" step="0.01" required placeholder="0,00"></label></div><div class="form-row"><label>Quantidade no estoque<input id="pet-quantity" type="number" min="0" step="1" value="1" required></label><label>Foto do pet<input id="pet-image" type="file" accept="image/jpeg,image/png,image/webp"></label></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary-button" type="submit">Salvar pet</button><button class="primary-button" type="button" id="cancel-edit" style="background:#927b7b">Limpar</button></div></form><details class="batch-box"><summary><b>Adicionar pets</b><small>Enviar várias fotos, sem recortar.</small></summary><div class="batch-content"><label class="batch-upload">Escolher várias fotos<input id="multi-files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><label>Categoria dos itens<select id="multi-category"><option value="pets">Pets</option><option value="toys">Brinquedos</option><option value="vehicles">Veículos</option><option value="stickers">Figurinhas</option><option value="other">Outros</option></select></label><p class="batch-help">Cada foto será um item. Preencha nome, variação e preço.</p><div id="multi-grid" class="batch-grid"><div class="batch-empty">Selecione as fotos dos pets.</div></div><div class="batch-actions"><span id="multi-status">Nenhuma foto selecionada.</span><button class="primary-button" id="save-multi" type="button" disabled>Cadastrar todos os pets</button></div></div></details><details class="batch-box"><summary><b>Recortar em lote</b><small>Enviar uma montagem e separar os pets em recortes.</small></summary><div class="batch-content"><label class="batch-upload">Capturas da mochila (pode selecionar várias)<input id="batch-image" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><button class="primary-button" id="crop-batch-now" type="button" disabled>✂️ Recortar automaticamente</button><button class="button-secondary" id="batch-presets" type="button">⚙️ Configurar padrões de categoria</button><label>Categoria dos recortes<select id="batch-category"><option value="pets">Pets</option><option value="toys">Brinquedos</option><option value="vehicles">Veículos</option><option value="stickers">Figurinhas</option><option value="other">Outros</option></select></label><p class="batch-help">O sistema recorta somente a grade de pets da mochila (4 colunas × 3 linhas por captura), calcula a quantidade automaticamente e ignora o restante da tela.</p><div id="batch-grid" class="batch-grid"><div class="batch-empty">Escolha a montagem dos pets.</div></div><div class="batch-actions"><span id="batch-status">Nenhuma captura selecionada.</span><button class="primary-button" id="save-batch" type="button" disabled>Salvar pets preenchidos</button></div></div></details><div id="pet-list" style="display:grid;gap:10px;margin-top:22px"></div></section><section class="admin-panel" id="pedidos"><div class="panel-heading"><div><h2>Pedidos recebidos</h2><p>Marque como entregue quando finalizar a entrega no jogo.</p></div><button class="primary-button" id="refresh-orders">Atualizar</button></div><div id="orders-list"></div></section><section class="admin-panel" id="historico"><div class="panel-heading history-heading"><div><h2>Histórico</h2><p>Entregues e cancelados.</p></div><button class="primary-button" id="refresh-history">Atualizar</button></div><div id="history-list"></div></section><section class="admin-panel" id="encomendas"><div id="pet-requests-admin"></div></section><footer class="footer">Feito com carinho ♡ <strong>Lojinha da Camis</strong></footer>`;
 document.querySelectorAll(".admin-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".admin-panel").forEach(x=>x.classList.toggle("active",x.id===b.dataset.tab));if(b.dataset.tab==="pedidos")loadOrders(false);if(b.dataset.tab==="historico")loadOrders(true);if(b.dataset.tab==="encomendas")window.loadCamisPetRequests?.();if(b.dataset.tab==="pedidos")window.loadCamisPetRequests?.(true)}));
  window.initCamisPetRequests?.();
 $("logout").onclick=async()=>{await db.auth.signOut();loginView()};
 $("pet-form").onsubmit=savePet;$("cancel-edit").onclick=clearForm;$("refresh-orders").onclick=()=>loadOrders(false);$("refresh-history").onclick=()=>loadOrders(true);let selectedBatchFiles=[];$("batch-image")?.addEventListener("change",event=>{selectedBatchFiles=Array.from(event.target.files||[]).filter(file=>["image/jpeg","image/png","image/webp"].includes(file.type));$("crop-batch-now").disabled=!selectedBatchFiles.length;$("batch-status").textContent=selectedBatchFiles.length+" captura(s) selecionada(s). Toque em Recortar automaticamente.";$("batch-grid").innerHTML="";});$("crop-batch-now")?.addEventListener("click",()=>prepareBatch(selectedBatchFiles));$("batch-presets")?.addEventListener("click",configureBatchPresets);$("save-batch")?.addEventListener("click",saveBatch);$("multi-files")?.addEventListener("change",prepareMulti);$("save-multi")?.addEventListener("click",saveMulti);
 $("multi-category")?.addEventListener("change",()=>{const p=presetFor($("multi-category").value);multiItems.forEach(item=>{item.variation=p.variation;item.price=p.price});renderMulti()});
 $("batch-category")?.addEventListener("change",()=>{const p=presetFor($("batch-category").value);batchItems.forEach(item=>{item.variation=p.variation;item.price=p.price});renderBatch()});
 await loadPets();
}
function clearForm(){$("pet-form").reset();$("pet-id").value="";$("pet-form").style.display="none"}
async function savePet(e){
 e.preventDefault();const btn=e.submitter;btn.disabled=true;
 try{
  const id=$("pet-id").value;let image_path=null;const file=$("pet-image").files[0];
  if(file){if(file.size>5*1024*1024)throw new Error("A imagem deve ter no máximo 5 MB.");const ext=file.name.split(".").pop().toLowerCase();const path=crypto.randomUUID()+"."+ext;const {error:upErr}=await db.storage.from("camis-pet-images").upload(path,file,{upsert:false,contentType:file.type});if(upErr)throw upErr;image_path=path}
  const quantity=Number($("pet-quantity").value);if(!Number.isInteger(quantity)||quantity<0)throw new Error("Informe uma quantidade inteira igual ou maior que zero.");const row={name:$("pet-name").value.trim(),category:$("pet-category").value,variation:$("pet-variation").value,price:Number($("pet-price").value),quantity,...(image_path?{image_path}:{})};
  const result=id?await db.from("camis_pets").update(row).eq("id",id):await db.from("camis_pets").insert(row);
  if(result.error)throw result.error;notice("Pet salvo com sucesso! ♡");clearForm();await loadPets();
 }catch(err){notice(err.message||"Erro ao salvar pet.",true)}finally{btn.disabled=false}
}


const DEFAULT_CATEGORY_PRESETS={pets:{variation:"",price:""},toys:{variation:"B",price:"0.49"},vehicles:{variation:"V",price:"0.49"},stickers:{variation:"G",price:"0.03"},other:{variation:"",price:""}};
let CATEGORY_PRESETS={...DEFAULT_CATEGORY_PRESETS};
try{const saved=JSON.parse(localStorage.getItem("camis-category-presets")||"{}");for(const key of Object.keys(DEFAULT_CATEGORY_PRESETS))if(saved[key])CATEGORY_PRESETS[key]={...DEFAULT_CATEGORY_PRESETS[key],...saved[key]}}catch{}
function configureBatchPresets(){const keys=["pets","toys","vehicles","stickers","other"],names=["Pets","Brinquedos","Veículos","Figurinhas","Outros"];const n=prompt("Categoria: 1 Pets, 2 Brinquedos, 3 Veículos, 4 Figurinhas, 5 Outros","2");const i=Number(n)-1;if(!Number.isInteger(i)||i<0||i>4)return;const key=keys[i],v=prompt("Variação padrão para "+names[i]+" (vazio se não tiver)",CATEGORY_PRESETS[key].variation);if(v===null)return;const p=prompt("Preço padrão em R$ para "+names[i],String(CATEGORY_PRESETS[key].price));if(p===null||p.trim()===""||!Number.isFinite(Number(p.replace(",","."))))return;CATEGORY_PRESETS[key]={variation:v.trim(),price:p.replace(",",".")};localStorage.setItem("camis-category-presets",JSON.stringify(CATEGORY_PRESETS));if($("batch-category")?.value===key){batchItems.forEach(x=>{x.variation=CATEGORY_PRESETS[key].variation;x.price=CATEGORY_PRESETS[key].price});renderBatch()}notice("Padrão de "+names[i]+" salvo neste aparelho.");}
function presetFor(category){return CATEGORY_PRESETS[category]||CATEGORY_PRESETS.pets}
function batchTools(items,render){const wrap=document.createElement("div");wrap.className="batch-tools";wrap.innerHTML='<label>Variação para todos<input data-bulk-variation placeholder="Ex.: NFR, MR, R (vazio = Normal)"></label><button type="button" class="primary-button" data-apply-variation>Aplicar variação</button><label>Valor em lote (R$)<input type="number" min="0" step="0.01" data-bulk-price placeholder="Ex.: 0,49"></label><button type="button" class="primary-button" data-apply-price>Aplicar valor a todos</button><small data-bulk-hint>Depois você ainda pode ajustar cada item.</small>';wrap.querySelector("[data-apply-variation]").onclick=()=>{const v=wrap.querySelector("[data-bulk-variation]").value.trim();items.forEach(p=>p.variation=v);render()};wrap.querySelector("[data-apply-price]").onclick=()=>{const v=wrap.querySelector("[data-bulk-price]").value.trim().replace(",",".");if(v===""||!Number.isFinite(Number(v))||Number(v)<0){wrap.querySelector("[data-bulk-hint]").textContent="Digite um valor válido.";return}items.forEach(p=>p.price=v);render()};return wrap}
function attachBatchTools(box,items,render){const old=box.previousElementSibling;if(old?.classList.contains("batch-tools"))old.remove();box.before(batchTools(items,render))}
let multiItems=[];
function prepareMulti(e){
 const files=Array.from(e.target.files||[]);
 multiItems=files.filter(f=>["image/jpeg","image/png","image/webp"].includes(f.type)).map(file=>({file,preview:URL.createObjectURL(file),name:"",variation:presetFor($("multi-category").value).variation,price:presetFor($("multi-category").value).price,quantity:1}));
 renderMulti();
 if(files.length!==multiItems.length)notice("Alguns arquivos foram ignorados. Use JPG, PNG ou WEBP.",true);
}
function renderMulti(){
 const box=$("multi-grid");
 if(!multiItems.length){box.innerHTML='<div class="batch-empty">Selecione várias fotos para começar ♡</div>';$("multi-status").textContent="Nenhuma foto selecionada.";$("save-multi").disabled=true;return}
 box.innerHTML=multiItems.map((p,i)=>'<article class="batch-card"><img src="'+p.preview+'" alt="Foto do pet '+(i+1)+'"><div class="batch-fields"><strong>Pet '+String(i+1).padStart(2,"0")+'</strong><label>Nome<input data-mi="'+i+'" data-field="name" placeholder="Nome do pet"></label><div class="batch-two"><label>Variação<input data-mi="'+i+'" data-field="variation" type="text" placeholder="Ex.: N, R, FR, MFR"></label><label>Preço (R$)<input data-mi="'+i+'" data-field="price" type="number" min="0" step="0.01" placeholder="0,00"></label></div><label>Quantidade no estoque<input data-mi="'+i+'" data-field="quantity" type="number" min="0" step="1" value="'+(p.quantity??1)+'"></label><button type="button" class="primary-button save-one-pet" data-save-mi="'+i+'">Salvar este pet</button></div></article>').join("");
 box.querySelectorAll("[data-mi]").forEach(el=>el.addEventListener("input",()=>{multiItems[Number(el.dataset.mi)][el.dataset.field]=el.value;updateMultiStatus()}));
 box.querySelectorAll("[data-save-mi]").forEach(btn=>btn.addEventListener("click",()=>saveOneMulti(Number(btn.dataset.saveMi),btn)));
 attachBatchTools(box,multiItems,renderMulti);updateMultiStatus();
}
function updateMultiStatus(){
 const n=multiItems.filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0&&Number.isInteger(Number(p.quantity))&&Number(p.quantity)>=0).length;
 $("multi-status").textContent=n+" de "+multiItems.length+" pets preenchidos.";
 $("save-multi").disabled=n===0;
}
async function insertMultiPet(p){
 if(p.file.size>5*1024*1024)throw new Error("A foto deve ter no máximo 5 MB.");
 const ext=p.file.type==="image/png"?"png":p.file.type==="image/webp"?"webp":"jpg",path=crypto.randomUUID()+"."+ext;
 const up=await db.storage.from("camis-pet-images").upload(path,p.file,{upsert:false,contentType:p.file.type});if(up.error)throw up.error;
 const ins=await db.from("camis_pets").insert({name:p.name.trim(),variation:p.variation,category:$("multi-category").value,price:Number(p.price),quantity:Number(p.quantity??1),image_path:path});if(ins.error)throw ins.error;
}
async function saveOneMulti(index,button){
 const p=multiItems[index];if(!p||!p.name.trim()||p.price===""||Number(p.price)<0||!Number.isInteger(Number(p.quantity))||Number(p.quantity)<0){notice("Preencha nome, preço e uma quantidade inteira válida para este pet.",true);return}
 button.disabled=true;button.textContent="Salvando...";
 try{await insertMultiPet(p);multiItems.splice(index,1);notice("Pet salvo separadamente! ♡");await loadPets();renderMulti()}
 catch(err){notice(err.message||"Não foi possível salvar este pet.",true);button.disabled=false;button.textContent="Salvar este pet"}
}
async function saveMulti(){
 const ready=multiItems.map((p,i)=>({...p,index:i})).filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0&&Number.isInteger(Number(p.quantity))&&Number(p.quantity)>=0);
 if(!ready.length)return;
 const btn=$("save-multi");btn.disabled=true;let saved=0,failed=[],savedIndexes=[];
 for(const p of ready){
  btn.textContent="Salvando "+(saved+failed.length+1)+"/"+ready.length+"...";
  try{await insertMultiPet(p);saved++;savedIndexes.push(p.index)}
  catch(err){failed.push("Foto "+(p.index+1)+": "+(err.message||"erro"))}
 }
 btn.textContent="Cadastrar todos os pets";btn.disabled=false;
 if(saved){notice(saved+" pet(s) cadastrado(s) com sucesso! ♡");await loadPets();multiItems=multiItems.filter((p,i)=>!savedIndexes.includes(i));renderMulti()}
 if(failed.length)notice(failed.join(" | "),true);
}

let batchItems=[];
function loadBatchImage(file){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  const timer=setTimeout(()=>{URL.revokeObjectURL(url);reject(new Error("A imagem demorou demais para abrir. Tente uma captura menor."))},12000);
  img.onload=()=>{clearTimeout(timer);URL.revokeObjectURL(url);resolve(img)};
  img.onerror=()=>{clearTimeout(timer);URL.revokeObjectURL(url);reject(new Error("Não foi possível abrir a imagem selecionada."))};
  img.src=url;
 });
}
function canvasBlob(canvas){
 return new Promise((resolve,reject)=>{
  if(!canvas.toBlob){try{const data=canvas.toDataURL("image/png"),parts=data.split(","),raw=atob(parts[1]),arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);resolve(new Blob([arr],{type:"image/png"}))}catch(e){reject(e)}return}
  const timer=setTimeout(()=>reject(new Error("O navegador demorou para preparar as imagens. Tente uma captura menor.")),10000);
  canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(new Error("O navegador não conseguiu gerar um recorte."))},"image/png");
 });
}
async function prepareBatch(e){
 const files=Array.from(Array.isArray(e)?e:(e?.target?.files||[])).filter(file=>["image/jpeg","image/png","image/webp"].includes(file.type));
 const gridBox=$("batch-grid"),status=$("batch-status"),btn=$("save-batch");
 if(!files.length){notice("Escolha uma ou mais capturas JPG, PNG ou WEBP.",true);return}
 batchItems=[];btn.disabled=true;btn.textContent="Preparando...";
 gridBox.innerHTML="";status.textContent="Abrindo captura 1 de "+files.length+"...";
 const crop={x:0.420,y:0.520,width:0.260,height:0.276},columns=4,rows=3;
 try{
  for(let photoIndex=0;photoIndex<files.length;photoIndex++){
   status.textContent="Abrindo captura "+(photoIndex+1)+" de "+files.length+"...";
   const img=await loadBatchImage(files[photoIndex]);
   if(!img.naturalWidth||!img.naturalHeight)throw new Error("A captura está vazia ou inválida.");
   const sx=Math.round(crop.x*img.naturalWidth),sy=Math.round(crop.y*img.naturalHeight);
   const sw=Math.round(crop.width*img.naturalWidth),sh=Math.round(crop.height*img.naturalHeight);
   for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const canvas=document.createElement("canvas");canvas.width=220;canvas.height=220;
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Seu navegador não liberou o recorte de imagem.");
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="medium";
    ctx.drawImage(img,sx+col*sw/columns,sy+row*sh/rows,sw/columns,sh/rows,0,0,220,220);
    const blob=await canvasBlob(canvas),preview=canvas.toDataURL("image/jpeg",0.82);
    const preset=presetFor($("batch-category").value);
    batchItems.push({blob,preview,name:"",variation:preset.variation,price:preset.price,quantity:1,source:photoIndex+1,cell:row*columns+col+1});
    status.textContent="Recortando pet "+batchItems.length+" de "+(files.length*12)+"...";
   }
  }
  renderBatch();
  status.textContent=batchItems.length+" espaços prontos · "+files.length+" captura(s).";
 }catch(err){
  console.error(err);batchItems=[];gridBox.innerHTML='<div class="batch-empty">Não foi possível preparar os recortes.</div>';
  status.textContent="Falha ao preparar as imagens.";notice(err.message||"Não foi possível separar os pets.",true);
 }finally{
  btn.textContent="Salvar pets preenchidos";btn.disabled=!batchItems.length;
 }
}
function renderBatch(){
 const box=$("batch-grid");
 if(!batchItems.length){box.innerHTML='<div class="batch-empty">Escolha uma ou mais capturas da mochila.</div>';updateBatchStatus();return}
 box.innerHTML=batchItems.map((p,i)=>'<article class="batch-card"><img src="'+p.preview+'" alt="Pet recortado '+(i+1)+'"><div class="batch-fields"><strong>Pet '+String(i+1).padStart(2,"0")+'</strong><label>Nome<input data-bi="'+i+'" data-field="name" placeholder="Nome do pet"></label><div class="batch-two"><label>Variação<input data-bi="'+i+'" data-field="variation" type="text" placeholder="Ex.: N, R, FR, MFR"></label><label>Preço (R$)<input data-bi="'+i+'" data-field="price" type="number" min="0" step="0.01" placeholder="0,00"></label></div><label>Quantidade no estoque<input data-bi="'+i+'" data-field="quantity" type="number" min="0" step="1" value="'+(p.quantity??1)+'"></label></div></article>').join("");
 box.querySelectorAll("[data-bi]").forEach(el=>el.addEventListener("input",()=>{batchItems[Number(el.dataset.bi)][el.dataset.field]=el.value;updateBatchStatus()}));
 attachBatchTools(box,batchItems,renderBatch);updateBatchStatus();
}
function updateBatchStatus(){
 const n=batchItems.filter(p=>p.name.trim()!==""&&p.price!==""&&Number(p.price)>=0&&Number.isInteger(Number(p.quantity))&&Number(p.quantity)>=0).length;
 $("batch-status").textContent=batchItems.length?n+" de "+batchItems.length+" pets preenchidos. Total detectado: "+batchItems.length+".":"Nenhum pet preparado.";
 $("save-batch").disabled=n===0;
}
async function saveBatch(){
 const ready=batchItems.map((p,i)=>({...p,index:i})).filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0&&Number.isInteger(Number(p.quantity))&&Number(p.quantity)>=0);if(!ready.length)return;
 const btn=$("save-batch");btn.disabled=true;let saved=0,failed=[];
 for(const p of ready){
  btn.textContent="Salvando "+(saved+failed.length+1)+"/"+ready.length+"...";
  try{
   const file=new File([p.blob],"pet-"+(p.index+1)+".png",{type:"image/png"}),path=crypto.randomUUID()+".png";
   const up=await db.storage.from("camis-pet-images").upload(path,file,{upsert:false,contentType:"image/png"});if(up.error)throw up.error;
   const ins=await db.from("camis_pets").insert({name:p.name.trim(),variation:p.variation,category:$("batch-category").value,price:Number(p.price),quantity:Number(p.quantity??1),image_path:path});if(ins.error)throw ins.error;
   saved++;
  }catch(err){failed.push("Pet "+(p.index+1)+": "+(err.message||"erro"))}
 }
 btn.textContent="Salvar pets preenchidos";btn.disabled=false;
 if(saved){notice(saved+" pet(s) cadastrado(s) com sucesso! ♡");await loadPets();const savedSet=new Set(ready.filter(p=>!failed.some(f=>f.startsWith("Pet "+(p.index+1)+":"))).map(p=>p.index));batchItems=batchItems.filter((p,i)=>!savedSet.has(i));renderBatch()}
 if(failed.length)notice(failed.join(" | "),true);
 if(!batchItems.length){$("batch-image").value="";$("batch-grid").innerHTML='<div class="batch-empty">Lote concluído! Escolha outra captura para adicionar mais pets ♡</div>';$("batch-status").textContent="Lote concluído."}
 updateBatchStatus();
}
async function loadPets(){
 const box=$("pet-list");if(!box)return;box.innerHTML="Carregando...";
 const {data,error}=await db.from("camis_pets").select("*").order("created_at",{ascending:false});if(error){box.textContent="Não foi possível carregar o inventário.";return}
 if(!data.length){box.innerHTML='<div class="admin-empty"><span>🐾</span><strong>Nenhum pet cadastrado ainda</strong></div>';return}
 box.innerHTML='<div class="inventory-grid">'+data.map(p=>'<article class="inventory-card"><div class="inventory-thumb">'+(p.image_path?'<img src="'+db.storage.from("camis-pet-images").getPublicUrl(p.image_path).data.publicUrl+'" alt="'+esc(p.name)+'" loading="lazy">':'<span>🐾</span>')+'</div><div class="inventory-info"><strong>'+esc(p.name)+'</strong><small>'+esc(p.variation||"Normal")+' · '+money(p.price)+'</small><small>Estoque: <b>'+Number(p.quantity??1)+'</b> unidade(s)</small><small class="inventory-status">'+(p.available?"Disponível":"Indisponível")+'</small><div class="inventory-actions"><button class="primary-button" data-edit="'+p.id+'">Editar</button><button class="primary-button secondary-action" data-toggle="'+p.id+'">'+(p.available?"Ocultar":"Disponibilizar")+'</button><button class="primary-button delete-action" data-delete="'+p.id+'">Excluir</button></div></div></article>').join("")+'</div>';
 box.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const p=data.find(x=>x.id===b.dataset.edit);$("pet-id").value=p.id;$("pet-category").value=p.category||"pets";$("pet-name").value=p.name;$("pet-variation").value=p.variation;$("pet-price").value=p.price;$("pet-quantity").value=p.quantity??1;$("pet-form").style.display="grid";window.scrollTo({top:0,behavior:"smooth"})});
 box.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=async()=>{const p=data.find(x=>x.id===b.dataset.toggle);const {error}=await db.from("camis_pets").update({available:!p.available}).eq("id",p.id);if(error)notice(error.message,true);else loadPets()});
 box.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Excluir este pet do inventário?"))return;const {error}=await db.from("camis_pets").delete().eq("id",b.dataset.delete);if(error)notice(error.message,true);else{notice("Pet excluído.");loadPets()}});
}
async function loadOrders(history=false){
 const box=$(history?"history-list":"orders-list");if(!box)return;box.innerHTML='<div class="admin-empty">Carregando pedidos...</div>';
 const {error:expiryError}=await db.rpc("camis_expire_reservations");
 if(expiryError){box.innerHTML='<div class="admin-empty">Execute a atualização de reservas no Supabase para ativar o prazo de 10 minutos.</div>';notice(expiryError.message,true);return}
 let query=db.from("camis_orders").select("*,camis_order_items(*)").order("created_at",{ascending:false});
 query=history?query.in("status",["delivered","cancelled"]):query.eq("status","received");
 const {data,error}=await query;
 if(error){box.innerHTML='<div class="admin-empty">Não foi possível carregar os pedidos: '+esc(error.message)+'</div>';return}
 if(!data?.length){box.innerHTML='<div class="admin-empty"><span>♡</span><strong>'+(history?"Nenhum pedido entregue ou cancelado ainda":"Nenhum pedido aguardando entrega")+'</strong></div>';return}
 const card=o=>'<article class="order-card"><div class="order-card-head"><strong>Pedido #'+esc(o.order_code)+'</strong><span>'+new Date(o.created_at).toLocaleString("pt-BR")+'</span></div><div class="order-customer"><b>'+esc(o.customer_name)+'</b><small>Roblox: '+esc(o.roblox_username)+'</small></div><div class="order-items">'+(o.camis_order_items||[]).map(it=>'<div>'+esc(it.pet_name)+' · '+esc(it.pet_variation)+' — '+money(it.unit_price)+'</div>').join("")+'</div><div class="order-card-foot"><strong>'+money(o.total)+'</strong>'+(o.status==="delivered"?'<span class="delivered-label">Pedido entregue ✓</span>':o.status==="cancelled"?'<span class="delivered-label">Pedido cancelado</span>':'<button class="primary-button" data-deliver="'+o.id+'">Marcar como entregue</button>')+(history?'<button class="history-delete" type="button" title="Excluir do histórico" aria-label="Excluir pedido do histórico" data-history-delete="'+o.id+'">×</button>':'')+'</div></article>';
 if(history){
  const delivered=data.filter(o=>o.status==="delivered"),cancelled=data.filter(o=>o.status==="cancelled");
  box.innerHTML='<section class="history-group"><h3>Pedidos entregues ('+delivered.length+')</h3>'+(delivered.length?delivered.map(card).join(""):'<div class="admin-empty">Nenhum pedido entregue.</div>')+'</section><section class="history-group"><h3>Pedidos cancelados ('+cancelled.length+')</h3>'+(cancelled.length?cancelled.map(card).join(""):'<div class="admin-empty">Nenhum pedido cancelado.</div>')+'</section>';
 }else box.innerHTML=data.map(card).join("");
 box.querySelectorAll("[data-history-delete]").forEach(btn=>btn.addEventListener("click",async()=>{const order=data.find(x=>x.id===btn.dataset.historyDelete);if(!confirm("Excluir o pedido #"+order.order_code+" do histórico? Esta ação não pode ser desfeita."))return;btn.disabled=true;btn.textContent="…";try{const child=await db.from("camis_order_items").delete().eq("order_id",order.id);if(child.error)throw child.error;const parent=await db.from("camis_orders").delete().eq("id",order.id);if(parent.error)throw parent.error;notice("Pedido removido do histórico.");await loadOrders(true)}catch(err){notice("Não foi possível excluir: "+(err.message||"erro inesperado"),true);btn.disabled=false;btn.textContent="×"}}));
 box.querySelectorAll("[data-deliver]").forEach(btn=>btn.addEventListener("click",async()=>{const order=data.find(x=>x.id===btn.dataset.deliver);if(!confirm("Confirmar que o pedido #"+order.order_code+" foi entregue?"))return;btn.disabled=true;btn.textContent="Salvando...";const {error}=await db.rpc("camis_complete_order_delivery",{p_order_id:btn.dataset.deliver});if(error){notice(error.message,true);btn.disabled=false;btn.textContent="Marcar como entregue";return}notice("Pedido marcado como entregue e enviado ao histórico! ♡");await loadOrders(false)}));
}

db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>{if(session?.user)renderAdmin().catch(err=>notice("Erro ao abrir o painel: "+(err?.message||String(err)),true));else loginView()},0)});
renderAdmin().catch(err=>{root.innerHTML='<div class="admin-title"><h1>Não foi possível abrir o painel</h1><p>'+esc(err?.message||String(err))+"</p><button class=\"primary-button\" onclick=\"location.reload()\">Tentar novamente</button></div>";});
