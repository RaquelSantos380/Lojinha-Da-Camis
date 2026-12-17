/* Painel administrativo da Lojinha da Camis */
const SUPABASE_URL="https://vcmpxujybffopcomgyca.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const root=document.querySelector(".admin-page");
const money=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notice(msg,bad=false){let el=document.getElementById("admin-feedback");if(!el){el=document.createElement("div");el.id="admin-feedback";root.prepend(el)}el.textContent=msg;el.style.cssText="padding:12px 15px;margin:15px 0;border-radius:12px;background:"+(bad?"#fff0ed":"#edf8ef")+";color:"+(bad?"#9d2630":"#28633a")+";font-size:13px"}
function loginView(){root.innerHTML=`<div class="admin-title"><span class="eyebrow">ÁREA DA VENDEDORA</span><h1>Painel da Camis ♡</h1><p>Entre para gerenciar o inventário da sua lojinha.</p></div><form id="login-form" class="pet-form-preview" style="margin-top:24px"><label>E-mail<input id="login-email" type="email" autocomplete="username" required></label><label>Senha<input id="login-password" type="password" autocomplete="current-password" required></label><button class="primary-button" type="submit">Entrar no painel</button></form>`;$("login-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;const {error}=await db.auth.signInWithPassword({email:$("login-email").value,password:$("login-password").value});b.disabled=false;if(error)notice("Não foi possível entrar. Confira e-mail e senha.",true);else renderAdmin()})}
function $(id){return document.getElementById(id)}
async function renderAdmin(){
 const {data:{user}}=await db.auth.getUser();if(!user){loginView();return}
 const {data:isAdmin,error:adminError}=await db.rpc("is_camis_admin");if(adminError||!isAdmin){await db.auth.signOut();loginView();notice("Esta conta não tem permissão de administradora.",true);return}
 root.innerHTML=`<div class="admin-title"><span class="eyebrow">ÁREA DA VENDEDORA</span><h1>Painel da Camis ♡</h1><p>Gerencie os pets e acompanhe as reservas da sua lojinha.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin:20px 0"><button class="primary-button" id="logout">Sair da conta</button></div><nav class="admin-tabs"><button class="admin-tab active" data-tab="pets">Meus pets</button><button class="admin-tab" data-tab="reservas">Reservas</button></nav><section class="admin-panel active" id="pets"><div class="panel-heading"><div><h2>Inventário de pets</h2><p>Adicione e edite os pets disponíveis na loja.</p></div></div><form id="pet-form" class="pet-form-preview"><input type="hidden" id="pet-id"><label>Nome do pet<input id="pet-name" required placeholder="Ex.: Frost Fury"></label><div class="form-row"><label>Variação<select id="pet-variation"><option>Normal</option><option>Neon</option><option>Mega Neon</option><option>Fly</option><option>Ride</option><option>Fly Ride</option></select></label><label>Preço (R$)<input id="pet-price" type="number" min="0" step="0.01" required placeholder="0,00"></label></div><label>Foto do pet<input id="pet-image" type="file" accept="image/jpeg,image/png,image/webp"></label><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary-button" type="submit">Salvar pet</button><button class="primary-button" type="button" id="cancel-edit" style="background:#927b7b">Limpar</button></div></form><details class="batch-box" open><summary><b>📸 Adicionar vários pets sem recortar</b><small>Selecione várias fotos individuais. Cada foto será cadastrada como um pet separado.</small></summary><div class="batch-content"><label class="batch-upload">Escolher várias fotos<input id="multi-files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><p class="batch-help">Cada foto terá seu próprio nome, variação e preço. As imagens não serão cortadas.</p><div id="multi-grid" class="batch-grid"><div class="batch-empty">Selecione várias fotos para começar ♡</div></div><div class="batch-actions"><span id="multi-status">Nenhuma foto selecionada.</span><button class="primary-button" id="save-multi" type="button" disabled>Cadastrar todos os pets</button></div></div></details><details class="batch-box"><summary><b>✂️ Adicionar vários pets recortando uma imagem</b><small>Envie uma montagem com vários pets. Ela será dividida em 12 recortes para cadastrar vários de uma vez.</small></summary><div class="batch-content"><label class="batch-upload">Imagem com os pets<input id="batch-image" type="file" accept="image/jpeg,image/png,image/webp"></label><p class="batch-help">A imagem será dividida em 3 colunas × 4 linhas. Preencha os dados de cada pet que deseja cadastrar.</p><div id="batch-grid" class="batch-grid"><div class="batch-empty">Escolha uma imagem para começar ♡</div></div><div class="batch-actions"><span id="batch-status">Nenhum pet preparado.</span><button class="primary-button" id="save-batch" type="button" disabled>Salvar pets preenchidos</button></div></div></details><div id="pet-list" style="display:grid;gap:10px;margin-top:22px"></div></section><section class="admin-panel" id="reservas"><div class="panel-heading"><div><h2>Reservas ativas</h2><p>Reservas expiram automaticamente após 10 minutos.</p></div><button class="primary-button" id="refresh-reservations">Atualizar</button></div><div id="reservation-list"></div></section><footer class="footer">Feito com carinho ♡ <strong>Lojinha da Camis</strong></footer>`;
 document.querySelectorAll(".admin-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".admin-panel").forEach(x=>x.classList.toggle("active",x.id===b.dataset.tab));if(b.dataset.tab==="reservas")loadReservations()}));
 $("logout").onclick=async()=>{await db.auth.signOut();loginView()};
 $("pet-form").onsubmit=savePet;$("cancel-edit").onclick=clearForm;$("refresh-reservations").onclick=loadReservations;$("batch-image").addEventListener("change",prepareBatch);$("save-batch").addEventListener("click",saveBatch);$("multi-files").addEventListener("change",prepareMulti);$("save-multi").addEventListener("click",saveMulti);
 await loadPets();await loadReservations();
}
function clearForm(){$("pet-form").reset();$("pet-id").value=""}
async function savePet(e){
 e.preventDefault();const btn=e.submitter;btn.disabled=true;
 try{
  const id=$("pet-id").value;let image_path=null;const file=$("pet-image").files[0];
  if(file){if(file.size>5*1024*1024)throw new Error("A imagem deve ter no máximo 5 MB.");const ext=file.name.split(".").pop().toLowerCase();const path=crypto.randomUUID()+"."+ext;const {error:upErr}=await db.storage.from("camis-pet-images").upload(path,file,{upsert:false,contentType:file.type});if(upErr)throw upErr;image_path=path}
  const row={name:$("pet-name").value.trim(),variation:$("pet-variation").value,price:Number($("pet-price").value),...(image_path?{image_path}:{})};
  const result=id?await db.from("camis_pets").update(row).eq("id",id):await db.from("camis_pets").insert(row);
  if(result.error)throw result.error;notice("Pet salvo com sucesso! ♡");clearForm();await loadPets();
 }catch(err){notice(err.message||"Erro ao salvar pet.",true)}finally{btn.disabled=false}
}


let multiItems=[];
function prepareMulti(e){
 const files=Array.from(e.target.files||[]);
 multiItems=files.filter(f=>["image/jpeg","image/png","image/webp"].includes(f.type)).map(file=>({file,preview:URL.createObjectURL(file),name:"",variation:"Normal",price:""}));
 renderMulti();
 if(files.length!==multiItems.length)notice("Alguns arquivos foram ignorados. Use JPG, PNG ou WEBP.",true);
}
function renderMulti(){
 const box=$("multi-grid");
 if(!multiItems.length){box.innerHTML='<div class="batch-empty">Selecione várias fotos para começar ♡</div>';$("multi-status").textContent="Nenhuma foto selecionada.";$("save-multi").disabled=true;return}
 box.innerHTML=multiItems.map((p,i)=>'<article class="batch-card"><img src="'+p.preview+'" alt="Foto do pet '+(i+1)+'"><div class="batch-fields"><strong>Pet '+String(i+1).padStart(2,"0")+'</strong><label>Nome<input data-mi="'+i+'" data-field="name" placeholder="Nome do pet"></label><div class="batch-two"><label>Variação<select data-mi="'+i+'" data-field="variation">'+["Normal","Neon","Mega Neon","Fly","Ride","Fly Ride"].map(v=>'<option>'+v+'</option>').join("")+'</select></label><label>Preço (R$)<input data-mi="'+i+'" data-field="price" type="number" min="0" step="0.01" placeholder="0,00"></label></div></div></article>').join("");
 box.querySelectorAll("[data-mi]").forEach(el=>el.addEventListener("input",()=>{multiItems[Number(el.dataset.mi)][el.dataset.field]=el.value;updateMultiStatus()}));
 updateMultiStatus();
}
function updateMultiStatus(){
 const n=multiItems.filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0).length;
 $("multi-status").textContent=n+" de "+multiItems.length+" pets preenchidos.";
 $("save-multi").disabled=n===0;
}
async function saveMulti(){
 const ready=multiItems.map((p,i)=>({...p,index:i})).filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0);
 if(!ready.length)return;
 const btn=$("save-multi");btn.disabled=true;let saved=0,failed=[],savedIndexes=[];
 for(const p of ready){
  btn.textContent="Salvando "+(saved+failed.length+1)+"/"+ready.length+"...";
  try{
   if(p.file.size>5*1024*1024)throw new Error("A foto deve ter no máximo 5 MB.");
   const ext=p.file.type==="image/png"?"png":p.file.type==="image/webp"?"webp":"jpg";
   const path=crypto.randomUUID()+"."+ext;
   const up=await db.storage.from("camis-pet-images").upload(path,p.file,{upsert:false,contentType:p.file.type});if(up.error)throw up.error;
   const ins=await db.from("camis_pets").insert({name:p.name.trim(),variation:p.variation,price:Number(p.price),image_path:path});if(ins.error)throw ins.error;
   saved++;savedIndexes.push(p.index);
  }catch(err){failed.push("Foto "+(p.index+1)+": "+(err.message||"erro"))}
 }
 btn.textContent="Cadastrar todos os pets";btn.disabled=false;
 if(saved){notice(saved+" pet(s) cadastrado(s) com sucesso! ♡");await loadPets();multiItems=multiItems.filter((p,i)=>!savedIndexes.includes(i));renderMulti()}
 if(failed.length)notice(failed.join(" | "),true);
}

let batchItems=[];
async function prepareBatch(e){
 const file=e.target.files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)){notice("Escolha uma imagem JPG, PNG ou WEBP.",true);return}
 $("batch-grid").innerHTML='<div class="batch-empty">Preparando os 12 recortes...</div>';
 try{
  const img=new Image(),url=URL.createObjectURL(file);
  await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});
  const cw=img.naturalWidth/3,ch=img.naturalHeight/4;batchItems=[];
  for(let i=0;i<12;i++){
   const col=i%3,row=Math.floor(i/3),canvas=document.createElement("canvas");
   canvas.width=420;canvas.height=420;
   const ctx=canvas.getContext("2d");
   // Fundo branco e encaixe proporcional: preserva o pet inteiro, sem cortar cabeça, patas ou cauda.
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,420,420);
   const pad=24,scale=Math.min((420-pad*2)/cw,(420-pad*2)/ch);
   const dw=cw*scale,dh=ch*scale;
   ctx.drawImage(img,col*cw,row*ch,cw,ch,(420-dw)/2,(420-dh)/2,dw,dh);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.9));
   batchItems.push({blob,preview:canvas.toDataURL("image/webp",.8),name:"",variation:"Normal",price:""});
  }
  URL.revokeObjectURL(url);renderBatch();
 }catch(err){console.error(err);notice("Não foi possível separar essa imagem. Tente outra.",true)}
}
function renderBatch(){
 $("batch-grid").innerHTML=batchItems.map((p,i)=>'<article class="batch-card"><img src="'+p.preview+'" alt="Recorte '+(i+1)+'"><div class="batch-fields"><strong>Pet '+String(i+1).padStart(2,"0")+'</strong><label>Nome<input data-bi="'+i+'" data-field="name" placeholder="Nome do pet"></label><div class="batch-two"><label>Variação<select data-bi="'+i+'" data-field="variation">'+["Normal","Neon","Mega Neon","Fly","Ride","Fly Ride"].map(v=>'<option>'+v+'</option>').join("")+'</select></label><label>Preço (R$)<input data-bi="'+i+'" data-field="price" type="number" min="0" step="0.01" placeholder="0,00"></label></div></div></article>').join("");
 $("batch-grid").querySelectorAll("[data-bi]").forEach(el=>el.addEventListener("input",()=>{batchItems[Number(el.dataset.bi)][el.dataset.field]=el.value;updateBatchStatus()}));
 updateBatchStatus();
}
function updateBatchStatus(){
 const n=batchItems.filter(p=>p.name.trim()!==""&&p.price!==""&&Number(p.price)>=0).length;
 $("batch-status").textContent=n+" de 12 pets preenchidos.";
 $("save-batch").disabled=n===0;
}
async function saveBatch(){
 const ready=batchItems.map((p,i)=>({...p,index:i})).filter(p=>p.name.trim()&&p.price!==""&&Number(p.price)>=0);if(!ready.length)return;
 const btn=$("save-batch");btn.disabled=true;let saved=0,failed=[];
 for(const p of ready){
  btn.textContent="Salvando "+(saved+failed.length+1)+"/"+ready.length+"...";
  try{
   const file=new File([p.blob],"pet-"+(p.index+1)+".webp",{type:"image/webp"}),path=crypto.randomUUID()+".webp";
   const up=await db.storage.from("camis-pet-images").upload(path,file,{upsert:false,contentType:"image/webp"});if(up.error)throw up.error;
   const ins=await db.from("camis_pets").insert({name:p.name.trim(),variation:p.variation,price:Number(p.price),image_path:path});if(ins.error)throw ins.error;
   saved++;
  }catch(err){failed.push("Recorte "+(p.index+1)+": "+(err.message||"erro"))}
 }
 btn.textContent="Salvar pets preenchidos";btn.disabled=false;
 if(saved){notice(saved+" pet(s) cadastrado(s) com sucesso! ♡");await loadPets()}
 if(failed.length)notice(failed.join(" | "),true);
 if(saved===ready.length){batchItems=[];$("batch-image").value="";$("batch-grid").innerHTML='<div class="batch-empty">Lote cadastrado! Escolha outra imagem para adicionar mais pets ♡</div>';$("batch-status").textContent="Lote concluído."}
 updateBatchStatus();
}

async function loadPets(){
 const box=$("pet-list");if(!box)return;box.innerHTML="Carregando...";
 const {data,error}=await db.from("camis_pets").select("*").order("created_at",{ascending:false});if(error){box.textContent="Não foi possível carregar o inventário.";return}
 if(!data.length){box.innerHTML='<div class="admin-empty"><span>🐾</span><strong>Nenhum pet cadastrado ainda</strong></div>';return}
 box.innerHTML=data.map(p=>'<div style="display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:12px;padding:12px;flex-wrap:wrap"><div style="flex:1;min-width:130px"><strong>'+esc(p.name)+'</strong><div style="font-size:12px;color:var(--muted)">'+esc(p.variation)+' · '+money(p.price)+' · '+(p.available?"Disponível":"Indisponível")+'</div></div><button class="primary-button" data-edit="'+p.id+'">Editar</button><button class="primary-button" data-toggle="'+p.id+'" style="background:#927b7b">'+(p.available?"Ocultar":"Disponibilizar")+'</button><button class="primary-button" data-delete="'+p.id+'" style="background:#9d2630">Excluir</button></div>').join("");
 box.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const p=data.find(x=>x.id===b.dataset.edit);$("pet-id").value=p.id;$("pet-name").value=p.name;$("pet-variation").value=p.variation;$("pet-price").value=p.price;window.scrollTo({top:0,behavior:"smooth"})});
 box.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=async()=>{const p=data.find(x=>x.id===b.dataset.toggle);const {error}=await db.from("camis_pets").update({available:!p.available}).eq("id",p.id);if(error)notice(error.message,true);else loadPets()});
 box.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Excluir este pet do inventário?"))return;const {error}=await db.from("camis_pets").delete().eq("id",b.dataset.delete);if(error)notice(error.message,true);else{notice("Pet excluído.");loadPets()}});
}
async function loadReservations(){
 const box=$("reservation-list");if(!box)return;box.textContent="Carregando...";
 const {data,error}=await db.from("camis_pet_reservations").select("pet_id,expires_at,created_at,camis_pets(name,variation,price)").gt("expires_at",new Date().toISOString()).order("expires_at");
 if(error){box.textContent="Não foi possível carregar as reservas.";return}
 box.innerHTML=data.length?data.map(r=>'<div style="padding:12px;border:1px solid var(--line);border-radius:12px;margin:8px 0"><strong>'+esc(r.camis_pets?.name||"Pet")+'</strong><div style="font-size:12px;color:var(--muted)">'+esc(r.camis_pets?.variation||"")+' · '+money(r.camis_pets?.price)+' · expira '+new Date(r.expires_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+'</div></div>').join(""):'<div class="admin-empty"><span>◷</span><strong>Nenhuma reserva ativa</strong></div>';
}
db.auth.onAuthStateChange(()=>{setTimeout(renderAdmin,0)});
renderAdmin();
