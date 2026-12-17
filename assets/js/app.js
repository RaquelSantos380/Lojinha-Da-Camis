/* Lojinha da Camis — camada visual inicial.
   As reservas reais de 10 minutos serão conectadas ao Supabase após a criação do projeto. */
const SUPABASE_URL = "https://vcmpxujybffopcomgyca.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ARyNaEdP81vu9nAEFVhX0A_lYHpKeK9"; // chave pública do projeto
const WHATSAPP_NUMBER = "556191403333"; // número informado pela Camis: +55 61 9140-3333
const DEMO_PETS = []; // catálogo será carregado do Supabase
const state = { cart: [], filter: "todos", search: "" };
const $ = (id) => document.getElementById(id);
const money = (n) => Number(n || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)}
function renderCatalog(){
 const grid=$("catalog-grid");
 const pets=DEMO_PETS.filter(p=>(state.filter==="todos"||p.tags?.includes(state.filter))&&p.name.toLowerCase().includes(state.search));
 if(!pets.length){grid.innerHTML='<div class="empty-state"><span>🎀</span><h3>O inventário está sendo preparado!</h3><p>Em breve os pets da Camis estarão aqui.</p></div>';return}
 grid.innerHTML=pets.map(p=>'<article class="pet-card"><div class="pet-photo">'+(p.emoji||"🐾")+'</div><div class="pet-info"><div class="pet-name">'+p.name+'</div><div class="pet-meta">'+(p.variation||"Normal")+'</div><div class="pet-price">'+money(p.price)+'</div><button class="add-button" data-add="'+p.id+'">Adicionar ao carrinho ♡</button></div></article>').join("");
 grid.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addToCart(b.dataset.add)));
}
function addToCart(id){const pet=DEMO_PETS.find(p=>p.id===id);if(!pet)return; if(state.cart.some(x=>x.id===id)){toast("Esse pet já está no carrinho.");return}state.cart.push(pet);renderCart();toast("Pet adicionado ao carrinho ♡")}
function renderCart(){
 $("cart-count").textContent=state.cart.length;
 $("cart-total").textContent=money(state.cart.reduce((s,p)=>s+Number(p.price||0),0));
 $("checkout").disabled=state.cart.length===0;
 $("cart-items").innerHTML=state.cart.length?state.cart.map(p=>'<div class="cart-row"><div class="cart-emoji">'+(p.emoji||"🐾")+'</div><div class="cart-row-main"><strong>'+p.name+'</strong><small>'+money(p.price)+'</small></div><button class="remove-item" data-remove="'+p.id+'" aria-label="Remover">×</button></div>').join(""):'<div class="cart-empty">Seu carrinho está vazio ♡</div>';
 $("cart-items").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{state.cart=state.cart.filter(p=>p.id!==b.dataset.remove);renderCart()}));
}
function openCart() {document.body.classList.add("drawer-open");$("cart-drawer").setAttribute("aria-hidden","false")}
function closeCart(){document.body.classList.remove("drawer-open");$("cart-drawer").setAttribute("aria-hidden","true")}
$("open-cart").addEventListener("click",openCart);$("close-cart").addEventListener("click",closeCart);$("drawer-backdrop").addEventListener("click",closeCart);
$("search").addEventListener("input",e=>{state.search=e.target.value.trim().toLocaleLowerCase("pt-BR");renderCatalog()});
$("filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;state.filter=b.dataset.filter;$("filters").querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderCatalog()});
$("checkout").addEventListener("click",()=>{if(!state.cart.length)return;if(!WHATSAPP_NUMBER){toast("O WhatsApp da Camis será configurado na próxima etapa.");return}const lines=state.cart.map(p=>"• "+p.name+" — "+money(p.price)).join("\n");const total=money(state.cart.reduce((s,p)=>s+Number(p.price||0),0));const msg="Olá, Camis! Quero finalizar estes pets:\n"+lines+"\nTotal: "+total;window.open("https://wa.me/"+WHATSAPP_NUMBER+"?text="+encodeURIComponent(msg),"_blank","noopener")});
renderCatalog();renderCart();