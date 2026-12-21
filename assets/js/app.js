/* Lojinha da Camis — catálogo público e reservas reais no Supabase. */
const SUPABASE_URL = "https://vcmpxujybffopcomgyca.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9";
const WHATSAPP_NUMBER = "556191403333";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
window.camisSupabase = db;
const state = { cart: [], pets: [], filter: "todos", category: "all", sort: "price-desc", search: "", reservationTokens: [] };
const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3000)}
function imageUrl(path){if(!path)return "";return db.storage.from("camis-pet-images").getPublicUrl(path).data.publicUrl}
async function loadCatalog(){
 const grid=$("catalog-grid"); grid.innerHTML='<div class="empty-state"><span>♡</span><h3>Carregando inventário...</h3></div>';
 const {data,error}=await db.rpc("camis_list_available_pets");
 if(error){grid.innerHTML='<div class="empty-state"><span>♡</span><h3>Não foi possível carregar os pets.</h3><p>Tente atualizar a página em instantes.</p></div>';console.error(error);return}
 state.pets=(data||[]).map(p=>{
   const variation=String(p.variation||"").trim().toUpperCase();
   const compact=variation.replace(/[^A-Z]/g,"");
   const isMega=/MEGA/.test(variation)||/^M(?:FR|R)?$/.test(compact)||compact.startsWith("M");
   const isNeon=!isMega&&(/NEON/.test(variation)||/^N(?:FR|R)?$/.test(compact)||compact.startsWith("N"));
   const tags=(p.category||"pets")==="pets"?[isMega?"mega":isNeon?"neon":"normal",/\bF\b|FLY/.test(variation)?"fly":"",/\bR\b|RIDE/.test(variation)?"ride":""]:[];
   return {...p,emoji:"🐾",tags};
  });
 renderCatalog();
}
function renderCatalog(){
 const grid=$("catalog-grid");
 let pets=state.pets.filter(p=>(state.category==="all"||(p.category||"pets")===state.category)&&(state.filter==="todos"||p.tags.includes(state.filter))&&p.name.toLocaleLowerCase("pt-BR").includes(state.search));
 if(state.sort==="price-desc")pets.sort((a,b)=>Number(b.price)-Number(a.price));
 else if(state.sort==="price-asc")pets.sort((a,b)=>Number(a.price)-Number(b.price));
 else pets.sort((a,b)=>String(a.name).localeCompare(String(b.name),"pt-BR"));
 if(!pets.length){grid.innerHTML='<div class="empty-state"><span>♡</span><h3>Nenhum item encontrado.</h3><p>Experimente outra categoria ou pesquisa.</p></div>';return}
 const categoryNames={pets:"Pet",toys:"Brinquedo",vehicles:"Veículo",stickers:"Figurinha",other:"Outro"};
 grid.innerHTML=pets.map(p=>'<article class="pet-card"><div class="pet-photo">'+(p.image_path?'<img src="'+imageUrl(p.image_path)+'" alt="'+escapeHtml(p.name)+'" loading="lazy">':"🐾")+'</div><div class="pet-info"><div class="pet-name">'+escapeHtml(p.name)+'</div><div class="pet-meta">'+escapeHtml(categoryNames[p.category||"pets"]||"Pet")+' · '+escapeHtml(p.variation||"Normal")+' · '+Number(p.quantity??1)+' disponível(is)</div><div class="pet-price">'+money(p.price)+'</div><button class="add-button" data-add="'+p.id+'">Adicionar ao carrinho ♡</button></div></article>').join("");
 grid.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addToCart(b.dataset.add)));
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addToCart(id){const pet=state.pets.find(p=>p.id===id);if(!pet)return;const existing=state.cart.find(x=>x.id===id);if(existing){if(existing.quantity>=Number(pet.quantity||0)){toast("Você já adicionou todo o estoque disponível desse pet.");return}existing.quantity+=1}else state.cart.push({...pet,quantity:1});renderCart();toast("Pet adicionado ao carrinho ♡")}
function renderCart(){
 const units=state.cart.reduce((s,p)=>s+Number(p.quantity||1),0);
 $("cart-count").textContent=units;$("cart-total").textContent=money(state.cart.reduce((s,p)=>s+Number(p.price||0)*Number(p.quantity||1),0));$("checkout").disabled=!state.cart.length;
 $("cart-items").innerHTML=state.cart.length?state.cart.map(p=>'<div class="cart-row"><div class="cart-emoji">🐾</div><div class="cart-row-main"><strong>'+escapeHtml(p.name)+'</strong><small>'+money(p.price)+' cada</small><div class="cart-quantity"><button type="button" data-minus="'+p.id+'" aria-label="Diminuir" '+(Number(p.quantity||1)<=1?'disabled':'')+'>−</button><b>× '+Number(p.quantity||1)+'</b><button type="button" data-plus="'+p.id+'" aria-label="Aumentar">+</button><small>'+money(Number(p.price||0)*Number(p.quantity||1))+'</small></div></div><button class="remove-item" data-remove="'+p.id+'" aria-label="Remover">Remover</button></div>').join(""):'<div class="cart-empty">Seu carrinho está vazio ♡</div>';
 $("cart-items").querySelectorAll("[data-plus]").forEach(b=>b.addEventListener("click",()=>{const p=state.cart.find(x=>x.id===b.dataset.plus);const stock=state.pets.find(x=>x.id===b.dataset.plus);if(p&&stock&&p.quantity<Number(stock.quantity||0)){p.quantity++;renderCart()}else toast("Não há mais unidades disponíveis desse pet.")}));
 $("cart-items").querySelectorAll("[data-minus]").forEach(b=>b.addEventListener("click",()=>{const p=state.cart.find(x=>x.id===b.dataset.minus);if(!p)return;if(p.quantity>1)p.quantity--;renderCart()}));
 $("cart-items").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{state.cart=state.cart.filter(p=>p.id!==b.dataset.remove);renderCart()}));
}
function openCart(){document.body.classList.add("drawer-open");$("cart-drawer").setAttribute("aria-hidden","false")}
function closeCart(){document.body.classList.remove("drawer-open");$("cart-drawer").setAttribute("aria-hidden","true")}
$("open-cart").addEventListener("click",openCart);$("close-cart").addEventListener("click",closeCart);$("drawer-backdrop").addEventListener("click",closeCart);
$("search").addEventListener("input",e=>{state.search=e.target.value.trim().toLocaleLowerCase("pt-BR");renderCatalog()});
$("filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;state.filter=b.dataset.filter;$("filters").querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderCatalog()});
$("category-filters").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;state.category=b.dataset.category;$("category-filters").querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderCatalog()});
const sortLabels={"price-desc":"Maior preço ↓","price-asc":"Menor preço ↑",name:"Ordem original ↕"};
$("sort-toggle").addEventListener("click",()=>{state.sort=state.sort==="price-desc"?"price-asc":state.sort==="price-asc"?"name":"price-desc";$("sort-toggle").textContent=sortLabels[state.sort];renderCatalog()});
const orderDialog=$("order-dialog");
const customerLogin=$("customer-login");
const myOrdersDialog=$("my-orders-dialog");
const OWNER_EMAIL="camisvendasadoptme@gmail.com";
async function startGoogleLogin(){const {error}=await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://raquelsantos380.github.io/Lojinha-Da-Camis/",queryParams:{prompt:"select_account"}}});if(error)toast("Não foi possível abrir o Google: "+error.message)}
async function updateCustomerButton(){const {data:{user}}=await db.auth.getUser();const button=$("customer-account");button.textContent=!user?"Entrar / Meus pedidos":"Meus pedidos ♡";button.dataset.role="customer";button.hidden=false;}
$("customer-account").addEventListener("click",async()=>{const {data:{user}}=await db.auth.getUser();if(!user){await startGoogleLogin();return}await loadCustomerOrders();myOrdersDialog.showModal()});
$("customer-sign-out").addEventListener("click",async()=>{const {error}=await db.auth.signOut({scope:"local"});if(error){toast("Não foi possível sair: "+error.message);return}myOrdersDialog.close();$("customer-orders-list").innerHTML="";$("customer-pet-requests-list").innerHTML="";toast("Você saiu da sua conta.");await updateCustomerButton()});
$("switch-google-account").addEventListener("click",async()=>{const {error}=await db.auth.signOut({scope:"local"});if(error){toast("Não foi possível trocar de conta: "+error.message);return}myOrdersDialog.close();await startGoogleLogin()});
$("close-my-orders").addEventListener("click",()=>myOrdersDialog.close());
async function loadCustomerOrders(){
 const box=$("customer-orders-list");box.innerHTML='<h3 class="customer-section-title">Compras do estoque</h3><p class="request-help">Carregando...</p>';
 const requestsBox=$("customer-pet-requests-list");
 if(requestsBox)requestsBox.innerHTML='<h3 class="customer-section-title">Encomendas personalizadas</h3><p class="request-help">Carregando suas encomendas...</p>';
 const {data,error}=await db.from("camis_orders").select("*,camis_order_items(*)").order("created_at",{ascending:false});
 if(error){box.innerHTML='<h3 class="customer-section-title">Compras do estoque</h3><p class="request-help">Não foi possível carregar as compras: '+escapeHtml(error.message)+'</p>';}
 else if(!data?.length){box.innerHTML='<h3 class="customer-section-title">Compras do estoque</h3><p class="request-help">Você ainda não fez compras do estoque. ♡</p>';}
 else box.innerHTML='<h3 class="customer-section-title">Compras do estoque</h3>'+data.map(o=>'<article class="customer-order"><strong>Pedido #'+escapeHtml(o.order_code)+'</strong><span class="customer-status '+(o.status==="delivered"?"done":"pending")+'">'+(o.status==="delivered"?"Pedido entregue ✓":o.status==="cancelled"?"Pedido cancelado":"Em andamento")+'</span><small>'+new Date(o.created_at).toLocaleString("pt-BR")+'</small><div>'+(o.camis_order_items||[]).map(it=>escapeHtml(it.pet_name)+" × "+Number(it.quantity||1)+" · "+money(it.unit_price*Number(it.quantity||1))).join("<br>")+'</div><b>'+money(o.total)+'</b></article>').join("");
 if(window.loadCustomerPetRequests)await window.loadCustomerPetRequests();
}
db.auth.onAuthStateChange(()=>{setTimeout(updateCustomerButton,0)});updateCustomerButton();
$("checkout").addEventListener("click",async()=>{if(!state.cart.length)return;const {data:{user}}=await db.auth.getUser();if(!user){toast("Entre com sua conta Google para fazer o pedido.");await startGoogleLogin();return}orderDialog.showModal()});
$("cancel-order").addEventListener("click",()=>orderDialog.close());
$("copy-pix-key").addEventListener("click",async()=>{const key="camisvendasadoptme@gmail.com";try{await navigator.clipboard.writeText(key);toast("Chave Pix copiada! ♡")}catch(_){const field=document.createElement("textarea");field.value=key;document.body.appendChild(field);field.select();const copied=document.execCommand("copy");field.remove();toast(copied?"Chave Pix copiada! ♡":"Copie a chave Pix exibida na tela.")}});
$("order-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!state.cart.length)return;
 const button=$("confirm-order");button.disabled=true;button.textContent="Criando pedido...";
 const waWindow=window.open("about:blank","_blank");let tokens=[];
 try{
  const {data:reservation,error:reserveError}=await db.rpc("camis_reserve_pets",{p_pet_ids:state.cart.flatMap(p=>Array(Number(p.quantity||1)).fill(p.id))});
  if(reserveError)throw reserveError;
  tokens=(reservation?.reservations||[]).map(r=>r.reservation_token);
  if(!tokens.length)throw new Error("Não foi possível reservar os pets. Atualize a loja.");
  const customerName=$("customer-name").value.trim(),robloxName=$("customer-roblox").value.trim();
  const {data:order,error:orderError}=await db.rpc("camis_create_order",{p_reservation_tokens:tokens,p_customer_name:customerName,p_roblox_username:robloxName});
  if(orderError)throw orderError;
  const lines=state.cart.map(p=>"• "+p.name+" ("+p.variation+") × "+p.quantity+" — "+money(p.price* p.quantity)).join("\n");
  const total=money(state.cart.reduce((s,p)=>s+Number(p.price||0)*Number(p.quantity||1),0));
  const pixKey="camisvendasadoptme@gmail.com";
  const msg="Olá, Camis! Fiz o pedido #"+order.order_code+" pela sua lojinha.\n\n"+lines+"\nTotal: "+total+"\n\nPAGAMENTO VIA PIX\nChave: "+pixKey+"\nApós pagar, envio o comprovante por aqui.\n\nNome: "+customerName+"\nNick Roblox: "+robloxName;
  if(waWindow)waWindow.location.href="https://wa.me/"+WHATSAPP_NUMBER+"?text="+encodeURIComponent(msg);
  else toast("Pedido #"+order.order_code+" criado! Abra o WhatsApp da Camis: "+WHATSAPP_NUMBER);
  state.cart=[];renderCart();orderDialog.close();$("order-form").reset();toast("Pedido #"+order.order_code+" registrado! ♡");setTimeout(loadCatalog,1000);
 }catch(err){
  if(waWindow)waWindow.close();
  if(tokens.length)await db.rpc("camis_release_reservations",{p_tokens:tokens});
  console.error(err);toast(err.message||"Não foi possível registrar o pedido.");
 }finally{button.disabled=false;button.textContent="Confirmar pedido e abrir WhatsApp ↗"}
});

loadCatalog();renderCart();
