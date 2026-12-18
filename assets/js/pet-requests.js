/* Encomendas personalizadas — fluxo inspirado no Raky Pets Manager, adaptado à Lojinha da Camis. */
(function(){
 const URL="https://vcmpxujybffopcomgyca.supabase.co";
 const KEY="sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9";
 const db=window.camisSupabase || window.supabase.createClient(URL,KEY);
 const $=id=>document.getElementById(id);
 const money=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let user=null;
 const labels={pending:"Aguardando avaliação da Camis",countered:"A Camis enviou uma contraproposta",accepted:"Proposta aceita pela Camis",declined:"Proposta recusada",counter_accepted:"Você aceitou a contraproposta",counter_rejected:"Contraproposta recusada",completed:"Encomenda concluída ✓",cancelled:"Encomenda cancelada"};
 function ensureDialog(){
  if($("pet-request-dialog"))return;
  const d=document.createElement("dialog");d.className="order-dialog";d.id="pet-request-dialog";
  d.innerHTML='<form id="pet-request-form"><div class="order-dialog-head"><span class="eyebrow">PEDIDO PERSONALIZADO</span><button type="button" class="icon-button" id="close-pet-request" aria-label="Fechar">×</button></div><h2>Encomendar um pet ♡</h2><p>Peça um pet que não encontrou no catálogo. Envie uma foto de referência e sua proposta.</p><label>Seu nome<input id="request-customer-name" required minlength="2" maxlength="100" placeholder="Como podemos te chamar?"></label><label>Seu nick do Roblox<input id="request-roblox" required minlength="2" maxlength="40" placeholder="Seu usuário no Roblox"></label><label>Foto do pet desejado<input id="request-photo" type="file" accept="image/jpeg,image/png,image/webp" required></label><img id="request-preview" class="request-preview" alt="Prévia do pet desejado" hidden><small class="request-help">JPG, PNG ou WEBP até 5 MB. A foto original será enviada, sem recorte obrigatório.</small><label>Quanto você gostaria de pagar? (R$)<input id="request-price" type="number" min="0.01" step="0.01" required placeholder="Ex.: 35,00"></label><small class="request-help">A Camis avaliará a proposta. O prazo pode variar conforme a disponibilidade do pet.</small><button class="checkout-button" id="send-pet-request" type="submit">Enviar proposta</button><p id="request-feedback" class="request-feedback" role="status"></p></form>';
  document.body.append(d);
  $("close-pet-request").addEventListener("click",()=>d.close());
  $("request-photo").addEventListener("change",()=>{
   const f=$("request-photo").files?.[0],img=$("request-preview");
   if(!f){img.hidden=true;return;}
   if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024){$("request-feedback").textContent="Use uma imagem JPG, PNG ou WEBP de até 5 MB.";$("request-photo").value="";img.hidden=true;return;}
   img.src=URL.createObjectURL(f);img.hidden=false;$("request-feedback").textContent="";
  });
  $("pet-request-form").addEventListener("submit",submitRequest);
 }
 async function openRequest(){
  ensureDialog();
  const {data}=await db.auth.getUser();user=data.user;
  if(!user || user.email?.toLowerCase()==="camisvendasadoptme@gmail.com"){
   if(user){await db.auth.signOut({scope:"local"});user=null;}
   $("request-feedback").textContent="Escolha sua conta Google de cliente para registrar a encomenda.";
   const {error}=await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://raquelsantos380.github.io/Lojinha-Da-Camis/",queryParams:{prompt:"select_account"}}});
   if(error)$("request-feedback").textContent="Não foi possível abrir o Google: "+error.message;
   return;
  }
  $("request-customer-name").value=user.user_metadata?.full_name||user.user_metadata?.name||"";
  $("request-feedback").textContent="";
  $("pet-request-dialog").showModal();
 }
 async function submitRequest(e){
  e.preventDefault();
  const btn=$("send-pet-request"),file=$("request-photo").files?.[0],price=Number($("request-price").value);
  if(!file||!Number.isFinite(price)||price<=0)return;
  btn.disabled=true;btn.textContent="Enviando proposta...";
  try{
   const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type];
   const path=user.id+"/"+crypto.randomUUID()+"."+ext;
   const up=await db.storage.from("camis-request-images").upload(path,file,{upsert:false,contentType:file.type});
   if(up.error)throw up.error;
   const {data,error}=await db.from("camis_pet_requests").insert({
    customer_user_id:user.id,customer_name:$("request-customer-name").value.trim(),
    customer_email:user.email,roblox_username:$("request-roblox").value.trim(),
    image_path:path,offered_price:price
   }).select("request_code").single();
   if(error){await db.storage.from("camis-request-images").remove([path]);throw error;}
   $("pet-request-form").reset();$("request-preview").hidden=true;$("request-feedback").textContent="Sua proposta #"+data.request_code+" foi enviada! Você poderá acompanhar em Meus pedidos.";
   btn.textContent="Proposta enviada ✓";
   setTimeout(()=>{$("pet-request-dialog").close();btn.disabled=false;btn.textContent="Enviar proposta";},1800);
   await window.loadCustomerPetRequests?.();
   setTimeout(async()=>{
    const requestDialog=$("pet-request-dialog"),ordersDialog=$("my-orders-dialog");
    if(requestDialog?.open)requestDialog.close();
    const ordersBox=$("customer-orders-list");
    if(ordersBox){
     const {data:orders,error:ordersError}=await db.from("camis_orders").select("*,camis_order_items(*)").order("created_at",{ascending:false});
     ordersBox.innerHTML=ordersError?'<h3 class="customer-section-title">Compras do estoque</h3><p class="request-help">Não foi possível carregar as compras agora.</p>':!orders?.length?'<h3 class="customer-section-title">Compras do estoque</h3><p class="request-help">Você ainda não fez compras do estoque. ♡</p>':'<h3 class="customer-section-title">Compras do estoque</h3>'+orders.map(o=>'<article class="customer-order"><strong>Pedido #'+esc(o.order_code)+'</strong><span class="customer-status '+(o.status==="delivered"?"done":"pending")+'">'+(o.status==="delivered"?"Pedido entregue ✓":o.status==="cancelled"?"Pedido cancelado":"Em andamento")+'</span><small>'+new Date(o.created_at).toLocaleString("pt-BR")+'</small><div>'+(o.camis_order_items||[]).map(it=>esc(it.pet_name)+" · "+money(it.unit_price)).join("<br>")+'</div><b>'+money(o.total)+'</b></article>').join("");
    }
    if(ordersDialog&&!ordersDialog.open)ordersDialog.showModal();
    await window.loadCustomerPetRequests?.();
   },700);
  }catch(err){$("request-feedback").textContent="Não foi possível enviar: "+(err.message||"erro inesperado");btn.disabled=false;btn.textContent="Tentar novamente";}
 }
 async function loadCustomerPetRequests(){
  const box=$("customer-pet-requests-list");if(!box)return;
  const {data:auth}=await db.auth.getUser();user=auth.user;
  if(!user){box.innerHTML="";return;}
  box.innerHTML='<p class="request-help">Carregando suas encomendas...</p>';
  const {data,error}=await db.from("camis_pet_requests").select("*").eq("customer_user_id",user.id).order("created_at",{ascending:false});
  if(error){box.textContent="Não foi possível carregar suas encomendas: "+error.message;return;}
  if(!data?.length){box.innerHTML='<p class="request-help">Você ainda não enviou encomendas personalizadas.</p>';return;}
  const cards=[];
  for(const r of data){
   const {data:img}=await db.storage.from("camis-request-images").createSignedUrl(r.image_path,3600);
   let html='<article class="customer-order request-customer-card"><strong>Encomenda #'+esc(r.request_code)+'</strong><span class="customer-status '+(["completed"].includes(r.status)?"done":"pending")+'">'+esc(labels[r.status]||r.status)+'</span><small>'+new Date(r.created_at).toLocaleString("pt-BR")+'</small>';
   if(img?.signedUrl)html+='<img class="request-customer-image" src="'+img.signedUrl+'" alt="Pet solicitado">';
   html+='<b>Sua oferta: '+money(r.offered_price)+'</b>';
   if(r.counter_price)html+='<p>A Camis propôs: <strong>'+money(r.counter_price)+'</strong>'+(r.seller_message?" · "+esc(r.seller_message):"")+'</p>';
   if(r.cancel_reason)html+='<p>Motivo do cancelamento: '+esc(r.cancel_reason)+'</p>';
   if(r.status==="countered")html+='<div class="request-actions"><button type="button" data-accept="'+r.id+'">Aceitar contraproposta</button><button type="button" class="secondary-action" data-reject="'+r.id+'">Recusar</button></div>';
   if(!["completed","cancelled","declined","counter_rejected"].includes(r.status))html+='<button type="button" class="secondary-action" data-raise="'+r.id+'" data-current="'+r.offered_price+'">Aumentar minha oferta</button>';
   if(["accepted","counter_accepted","completed"].includes(r.status)){
    const {data:messages}=await db.from("camis_pet_request_messages").select("*").eq("request_id",r.id).order("created_at",{ascending:true});
    html+='<details class="request-chat"><summary>Conversa com a Camis</summary><div class="request-chat-messages">'+(messages||[]).map(m=>'<p><b>'+(m.sender_role==="seller"?"Camis":"Você")+'</b>: '+esc(m.message)+'</p>').join("")+'</div>';
    if(r.status!=="completed")html+='<form data-chat="'+r.id+'"><textarea required maxlength="2000" placeholder="Escreva uma mensagem..."></textarea><button type="submit">Enviar</button></form>';
    html+='</details>';
   }
   html+='</article>';cards.push(html);
  }
  box.innerHTML=cards.join("");
  box.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>respond(b.dataset.accept,"accept"));
  box.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>respond(b.dataset.reject,"reject"));
  box.querySelectorAll("[data-raise]").forEach(b=>b.onclick=async()=>{const current=Number(b.dataset.current),raw=prompt("Digite um valor maior que "+money(current)+".");if(raw===null)return;const value=Number(raw.replace(",","."));if(!Number.isFinite(value)||value<=current){alert("A nova oferta precisa ser maior que "+money(current)+".");return;}b.disabled=true;const {error}=await db.rpc("camis_raise_pet_request_offer",{p_request_id:b.dataset.raise,p_new_price:value});if(error){alert(error.message);b.disabled=false;return;}await loadCustomerPetRequests();});
  box.querySelectorAll("[data-chat]").forEach(f=>f.onsubmit=async e=>{e.preventDefault();const input=f.querySelector("textarea"),message=input.value.trim();if(!message)return;const {error}=await db.from("camis_pet_request_messages").insert({request_id:f.dataset.chat,sender_id:user.id,sender_role:"customer",message});if(error){alert(error.message);return;}await loadCustomerPetRequests();});
 }
 async function respond(id,response){
  const {error}=await db.rpc("camis_respond_to_pet_request",{p_request_id:id,p_response:response});
  if(error){alert(error.message);return;}await loadCustomerPetRequests();
 }
 document.addEventListener("DOMContentLoaded",()=>{
  const btn=$("request-pet-open");if(btn)btn.addEventListener("click",openRequest);
  const account=$("customer-account");if(account)account.addEventListener("click",()=>setTimeout(loadCustomerPetRequests,700));
  ensureDialog();
 });
 window.loadCustomerPetRequests=loadCustomerPetRequests;
 db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;});
})();
