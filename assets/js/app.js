/* Lojinha da Camis — catálogo público e reservas reais no Supabase. */
const SUPABASE_URL = "https://vcmpxujybffopcomgyca.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9";
const WHATSAPP_NUMBER = "556191403333";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const state = { cart: [], pets: [], filter: "todos", search: "", reservationTokens: [] };
const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3000)}
function imageUrl(path){if(!path)return "";return db.storage.from("camis-pet-images").getPublicUrl(path).data.publicUrl}
async function loadCatalog(){
 const grid=$("catalog-grid"); grid.innerHTML='<div class="empty-state"><span>♡</span><h3>Carregando inventário...</h3></div>';
 const {data,error}=await db.rpc("camis_list_available_pets");
 if(error){grid.innerHTML='<div class="empty-state"><span>♡</span><h3>Não foi possível carregar os pets.</h3><p>Tente atualizar a página em instantes.</p></div>';console.error(error);return}
 state.pets=(data||[]).map(p=>({...p,emoji:"🐾",tags:[String(p.variation||"Normal").toLowerCase().includes("mega")?"mega":String(p.variation||"Normal").toLowerCase().includes("neon")?"neon":"normal",String(p.variation||"").toLowerCase().includes("fly")?"fly":"",String(p.variation||"").toLowerCase().includes("ride")?"ride":""]}));
 renderCatalog();
}
function renderCatalog(){
 const grid=$("catalog-grid");
 const pets=state.pets.filter(p=>(state.filter==="todos"||p.tags.includes(state.filter))&&p.name.toLocaleLowerCase("pt-BR").includes(state.search));
 if(!pets.length){grid.innerHTML='<div class="empty-state"><span>🎀</span><h3>Nenhum pet encontrado.</h3><p>Experimente outra pesquisa ou volte mais tarde.</p></div>';return}
 grid.innerHTML=pets.map(p=>'<article class="pet-card"><div class="pet-photo">'+(p.image_path?'<img src="'+imageUrl(p.image_path)+'" alt="'+escapeHtml(p.name)+'" loading="lazy">':"🐾")+'</div><div class="pet-info"><div class="pet-name">'+escapeHtml(p.name)+'</div><div class="pet-meta">'+escapeHtml(p.variation||"Normal")+'</div><div class="pet-price">'+money(p.price)+'</div><button class="add-button" data-add="'+p.id+'">Adicionar ao carrinho ♡</button></div></article>').join("");
 grid.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addToCart(b.dataset.add)));
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addToCart(id){const pet=state.pets.find(p=>p.id===id);if(!pet)return;if(state.cart.some(x=>x.id===id)){toast("Esse pet já está no carrinho.");return}state.cart.push(pet);renderCart();toast("Pet adicionado ao carrinho ♡")}
function renderCart(){
 $("cart-count").textContent=state.cart.length;$("cart-total").textContent=money(state.cart.reduce((s,p)=>s+Number(p.price||0),0));$("checkout").disabled=!state.cart.length;
 $("cart-items").innerHTML=state.cart.length?state.cart.map(p=>'<div class="cart-row"><div class="cart-emoji">🐾</div><div class="cart-row-main"><strong>'+escapeHtml(p.name)+'</strong><small>'+money(p.price)+'</small></div><button class="remove-item" data-remove="'+p.id+'" aria-label="Remover">×</button></div>').join(""):'<div class="cart-empty">Seu carrinho está vazio ♡</div>';
 $("cart-items").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{state.cart=state.cart.filter(p=>p.id!==b.dataset.remove);renderCart()}));
}
function openCart(){document.body.classList.add("drawer-open");$("cart-drawer").setAttribute("aria-hidden","false")}
function closeCart(){document.body.classList.remove("drawer-open");$("cart-drawer").setAttribute("aria-hidden","true")}
$("open-cart").addEventListener("click",openCart);$("close-cart").addEventListener("click",closeCart);$("drawer-backdrop").addEventListener("click",closeCart);
$("search").addEventListener("input",e=>{state.search=e.target.value.trim().toLocaleLowerCase("pt-BR");renderCatalog()});
$("filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;state.filter=b.dataset.filter;$("filters").querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderCatalog()});
$("checkout").addEventListener("click",async()=>{
 if(!state.cart.length)return;
 const button=$("checkout");button.disabled=true;button.textContent="Reservando seus pets...";
 const waWindow=window.open("about:blank","_blank");
 try{
  const {data,error}=await db.rpc("camis_reserve_pets",{p_pet_ids:state.cart.map(p=>p.id)});
  if(error)throw error;
  const reservations=data?.reservations||[];state.reservationTokens=reservations.map(r=>r.reservation_token);
  if(!reservations.length)throw new Error("Não foi possível confirmar a reserva.");
  const lines=state.cart.map(p=>"• "+p.name+" — "+money(p.price)).join("\n");
  const total=money(state.cart.reduce((s,p)=>s+Number(p.price||0),0));
  const msg="Olá, Camis! Quero finalizar estes pets:\n"+lines+"\nTotal: "+total+"\n\nMeus pets foram reservados por 10 minutos. Vou confirmar com você agora!";
  if(waWindow){waWindow.location.href="https://wa.me/"+WHATSAPP_NUMBER+"?text="+encodeURIComponent(msg)}else{toast("A reserva foi feita, mas o navegador bloqueou a janela. Abra o WhatsApp da Camis manualmente: "+WHATSAPP_NUMBER)}
  state.cart=[];renderCart();closeCart();toast("Pets reservados por 10 minutos! ♡");setTimeout(loadCatalog,1200);
 }catch(err){if(waWindow)waWindow.close();console.error(err);toast(err.message||"Não foi possível reservar. Atualize a loja.");}
 finally{button.disabled=!state.cart.length;button.textContent="Finalizar no WhatsApp ↗"}
});
loadCatalog();renderCart();
