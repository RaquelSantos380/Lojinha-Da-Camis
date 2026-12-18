/* Painel de encomendas personalizadas da Camis. */
(function(){
 const db=window.camisSupabase || window.supabase.createClient("https://vcmpxujybffopcomgyca.supabase.co","sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9");
 const $=id=>document.getElementById(id);
 const money=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
 const labels={pending:"Aguardando avaliação",countered:"Contraproposta enviada · aguardando cliente",accepted:"Proposta aceita pela Camis",declined:"Proposta recusada",counter_accepted:"Cliente aceitou a contraproposta",counter_rejected:"Cliente recusou a contraproposta",completed:"Encomenda concluída",cancelled:"Encomenda cancelada"};
 let initializedPanel=null,adminUser=null,loading=false;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 function init(){
  const panel=$("pet-requests-admin"),orders=$("pedidos");
  if(!panel||panel===initializedPanel)return;
  initializedPanel=panel;
  panel.innerHTML='<div class="panel-heading"><div><h2>Encomendas personalizadas ♡</h2><p>Propostas de pets que não estão no estoque.</p></div><button class="primary-button" id="refresh-pet-requests">Atualizar</button></div><div class="request-admin-note" id="request-admin-status">Carregando encomendas...</div><div id="request-admin-list"></div>';
  $("refresh-pet-requests").onclick=()=>load(false);
  if(orders){
   const section=node("section","request-orders-section");
   section.innerHTML='<div class="panel-heading"><div><h2>Encomendas incluídas nos pedidos</h2><p>Solicitações que você escolheu mostrar também nesta área.</p></div><button class="primary-button" id="refresh-included-requests">Atualizar</button></div><div class="request-admin-note" id="included-request-status"></div><div id="included-request-list"></div>';
   orders.append(section);
   $("refresh-included-requests").onclick=()=>renderIncluded();
  }
  load(false);
 }
 async function load(includedOnly){
  init();
  const target=includedOnly?$("included-request-list"):$("request-admin-list");
  const status=includedOnly?$("included-request-status"):$("request-admin-status");
  if(!target||!status)return;
  if(loading&&!includedOnly)return;
  loading=true;status.textContent="Carregando encomendas...";target.replaceChildren();
  try {
  const {data:{user},error:userError}=await db.auth.getUser();if(userError)throw userError;adminUser=user;
  const q=db.from("camis_pet_requests").select("*").order("created_at",{ascending:false});
  const {data,error}=await (includedOnly?q.eq("show_in_orders",true):q);
  if(error)throw error;
  if(!data?.length){status.textContent=includedOnly?"Nenhuma encomenda foi incluída nesta área.":"Nenhuma proposta de encomenda recebida ainda.";return;}
  status.textContent=data.length+" encomenda(s) encontrada(s).";
  for(const req of data){
   const card=node("article","order-card request-admin-card");
   const head=node("div","order-card-head");head.append(node("strong","","Encomenda #"+req.request_code),node("span","",new Date(req.created_at).toLocaleString("pt-BR")));const remove=node("button","history-delete","×");remove.type="button";remove.title="Excluir encomenda definitivamente";remove.setAttribute("aria-label","Excluir encomenda definitivamente");remove.onclick=async()=>{if(!confirm("Excluir DEFINITIVAMENTE a encomenda #"+req.request_code+"? Ela será removida do painel, do histórico e do Meus pedidos da cliente. Essa ação não pode ser desfeita."))return;remove.disabled=true;remove.textContent="…";try{const child=await db.from("camis_pet_request_messages").delete().eq("request_id",req.id);if(child.error)throw child.error;const parent=await db.from("camis_pet_requests").delete().eq("id",req.id);if(parent.error)throw parent.error;if(req.image_path){const file=await db.storage.from("camis-request-images").remove([req.image_path]);if(file.error)console.warn("Encomenda excluída, mas a imagem não foi removida:",file.error.message);}await load(false);await renderIncluded();}catch(err){alert("Não foi possível excluir a encomenda: "+(err.message||"erro inesperado"));remove.disabled=false;remove.textContent="×";}};head.append(remove);card.append(head);
   const customer=node("div","order-customer");customer.append(node("b","",req.customer_name),node("small","","Roblox: "+req.roblox_username+" · "+req.customer_email));card.append(customer);
   const {data:image}=await db.storage.from("camis-request-images").createSignedUrl(req.image_path,3600);
   if(image?.signedUrl){const img=node("img","request-admin-image");img.src=image.signedUrl;img.alt="Pet solicitado pela cliente";card.append(img);}
   card.append(node("p","request-offer","Oferta da cliente: "+money(req.offered_price)));
   if(req.counter_price)card.append(node("p","request-offer","Contraproposta da Camis: "+money(req.counter_price)+(req.seller_message?" · "+req.seller_message:"")));
   card.append(node("p","request-admin-status","Status: "+(labels[req.status]||req.status)));
   if(req.cancel_reason)card.append(node("p","request-admin-note","Motivo do cancelamento: "+req.cancel_reason));
   const toggleLabel=node("label","request-show-toggle"),toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=!!req.show_in_orders;toggleLabel.append(toggle,document.createTextNode(" Mostrar também na área de Pedidos"));card.append(toggleLabel);
   toggle.onchange=async()=>{toggle.disabled=true;const {error}=await db.from("camis_pet_requests").update({show_in_orders:toggle.checked,updated_at:new Date().toISOString()}).eq("id",req.id);if(error){toggle.checked=!toggle.checked;status.textContent="Não foi possível alterar: "+error.message;}toggle.disabled=false;await renderIncluded();};
   if(!["completed","cancelled"].includes(req.status)){
    const actions=node("div","request-admin-actions");
    if(req.status==="pending"){
     const accept=node("button","primary-button","Aceitar proposta");
     const counter=node("button","primary-button secondary-action","Fazer contraproposta");
     const decline=node("button","primary-button secondary-action","Recusar");
     accept.onclick=()=>update(req,{status:"accepted",responded_at:new Date().toISOString()},accept);
     counter.onclick=()=>counterOffer(req,counter);
     decline.onclick=async()=>{if(confirm("Recusar esta encomenda?"))await update(req,{status:"declined",responded_at:new Date().toISOString()},decline);};
     actions.append(accept,counter,decline);
    }
    const cancel=node("button","primary-button cancel-request","Cancelar encomenda");
    cancel.onclick=async()=>{const reason=prompt("Informe o motivo do cancelamento (obrigatório):");if(reason===null)return;if(reason.trim().length<3){alert("Escreva um motivo com pelo menos 3 caracteres.");return;}cancel.disabled=true;const {error}=await db.rpc("camis_cancel_pet_request",{p_request_id:req.id,p_reason:reason.trim()});if(error){alert(error.message);cancel.disabled=false;return;}await load(false);};
    actions.append(cancel);card.append(actions);
   }
   if(["accepted","counter_accepted","completed"].includes(req.status)){
    const chat=node("details","request-admin-chat");const summary=node("summary","","Conversa com "+req.customer_name);chat.append(summary);
    const {data:messages}=await db.from("camis_pet_request_messages").select("*").eq("request_id",req.id).order("created_at",{ascending:true});
    const msgList=node("div","request-admin-messages");
    for(const m of messages||[])msgList.append(node("p","", (m.sender_role==="seller"?"Camis":"Cliente")+": "+m.message));
    if(!(messages||[]).length)msgList.append(node("p","","Ainda não há mensagens."));
    chat.append(msgList);
    if(req.status!=="completed"){
     const form=document.createElement("form");form.className="request-admin-chat-form";
     const input=document.createElement("textarea");input.required=true;input.maxLength=2000;input.placeholder="Escreva uma mensagem para a cliente...";
     const send=node("button","primary-button","Enviar");send.type="submit";form.append(input,send);
     form.onsubmit=async e=>{e.preventDefault();send.disabled=true;const {error}=await db.from("camis_pet_request_messages").insert({request_id:req.id,sender_id:adminUser.id,sender_role:"seller",message:input.value.trim()});if(error){alert(error.message);send.disabled=false;return;}await load(false);};
     chat.append(form);
    }
    card.append(chat);
    if(req.status!=="completed"){
     const done=node("button","primary-button request-complete","Marcar encomenda como concluída");
     done.onclick=async()=>{if(!confirm("Confirmar que a Camis encontrou e entregou o pet?"))return;await update(req,{status:"completed",completed_at:new Date().toISOString(),updated_at:new Date().toISOString()},done);};
     card.append(done);
    }
   }
   target.append(card);
  }
  } catch(err) {
   console.error("Erro ao carregar encomendas da Camis:",err);
   status.textContent="Erro ao carregar encomendas: "+(err?.message||String(err))+". Toque em Atualizar para tentar novamente.";
  } finally { loading=false; }
 }
 async function update(req,values,button){
  if(button)button.disabled=true;
  const {error}=await db.from("camis_pet_requests").update({...values,updated_at:new Date().toISOString()}).eq("id",req.id);
  if(error){alert("Não foi possível atualizar: "+error.message);if(button)button.disabled=false;return;}
  await load(false);
 }
 async function counterOffer(req,button){
  const raw=prompt("Qual valor a Camis propõe? (R$)");
  if(raw===null)return;
  const value=Number(raw.replace(",","."));if(!Number.isFinite(value)||value<=0){alert("Informe um valor válido.");return;}
  const message=prompt("Mensagem para a cliente (opcional):")||"";
  button.disabled=true;
  const {error}=await db.from("camis_pet_requests").update({status:"countered",counter_price:value,seller_message:message.trim()||null,responded_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",req.id);
  if(error){alert(error.message);button.disabled=false;return;}await load(false);
 }
 async function renderIncluded(){await load(true);}
 window.initCamisPetRequests=init;
 window.loadCamisPetRequests=load;
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else setTimeout(init,0);
})();
