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
 root.innerHTML=`<div class="admin-title"><span class="eyebrow">ÁREA DA VENDEDORA</span><h1>Painel da Camis ♡</h1><p>Gerencie os pets e acompanhe as reservas da sua lojinha.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin:20px 0"><button class="primary-button" id="logout">Sair da conta</button></div><nav class="admin-tabs"><button class="admin-tab active" data-tab="pets">Meus pets</button><button class="admin-tab" data-tab="reservas">Reservas</button></nav><section class="admin-panel active" id="pets"><div class="panel-heading"><div><h2>Inventário de pets</h2><p>Adicione e edite os pets disponíveis na loja.</p></div></div><form id="pet-form" class="pet-form-preview"><input type="hidden" id="pet-id"><label>Nome do pet<input id="pet-name" required placeholder="Ex.: Frost Fury"></label><div class="form-row"><label>Variação<select id="pet-variation"><option>Normal</option><option>Neon</option><option>Mega Neon</option><option>Fly</option><option>Ride</option><option>Fly Ride</option></select></label><label>Preço (R$)<input id="pet-price" type="number" min="0" step="0.01" required placeholder="0,00"></label></div><label>Foto do pet<input id="pet-image" type="file" accept="image/jpeg,image/png,image/webp"></label><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary-button" type="submit">Salvar pet</button><button class="primary-button" type="button" id="cancel-edit" style="background:#927b7b">Limpar</button></div></form><div id="pet-list" style="display:grid;gap:10px;margin-top:22px"></div></section><section class="admin-panel" id="reservas"><div class="panel-heading"><div><h2>Reservas ativas</h2><p>Reservas expiram automaticamente após 10 minutos.</p></div><button class="primary-button" id="refresh-reservations">Atualizar</button></div><div id="reservation-list"></div></section><footer class="footer">Feito com carinho ♡ <strong>Lojinha da Camis</strong></footer>`;
 document.querySelectorAll(".admin-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".admin-panel").forEach(x=>x.classList.toggle("active",x.id===b.dataset.tab));if(b.dataset.tab==="reservas")loadReservations()}));
 $("logout").onclick=async()=>{await db.auth.signOut();loginView()};
 $("pet-form").onsubmit=savePet;$("cancel-edit").onclick=clearForm;$("refresh-reservations").onclick=loadReservations;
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
