/* Métis, couche de mouvement : défilement fluide (Lenis), animations (GSAP + ScrollTrigger)
   et quelques effets d'interface écrits à la main. Si une bibliothèque manque ou si l'appareil
   demande moins de mouvement, rien ne change : le site reste celui d'avant. */
(function(){
"use strict";
if(!window.gsap||!window.ScrollTrigger)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var view=document.getElementById("view");
if(!view)return;
gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.add("mo");

/* ---------- Défilement fluide (Lenis) ---------- */
var lenis=null;
if(window.Lenis){
  try{
    lenis=new Lenis({
      lerp:.11,
      smoothWheel:true,
      /* le tactile reste natif : plus fluide et sans risque sur téléphone */
      prevent:function(n){return !!(n&&n.closest&&n.closest(".ov,#intro,#tabs,select,textarea"))}
    });
    lenis.on("scroll",ScrollTrigger.update);
    gsap.ticker.add(function(t){lenis.raf(t*1000)});
    gsap.ticker.lagSmoothing(0);
    /* les boutons « Choisir un prompt » / « Voir les familles » gardent leur défilement doux */
    var native=Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView=function(o){
      if(o&&o.behavior==="smooth"){lenis.scrollTo(this,{offset:-84,duration:1.1});return}
      return native.apply(this,arguments);
    };
    /* intro plein écran : on fige le défilement le temps qu'elle est là */
    new MutationObserver(function(){
      var on=!!document.getElementById("intro");
      if(on&&!lenis.isStopped)lenis.stop();
      else if(!on&&lenis.isStopped&&document.body.style.overflow!=="hidden")lenis.start();
    }).observe(document.body,{childList:true});
  }catch(e){lenis=null}
}

/* ---------- Barre de progression ---------- */
var bar=document.createElement("div");bar.id="sp";bar.setAttribute("aria-hidden","true");document.body.appendChild(bar);
var setBar=gsap.quickSetter(bar,"scaleX");
function progress(){var h=document.documentElement.scrollHeight-innerHeight;setBar(h>0?Math.min(1,Math.max(0,scrollY/h)):0)}
if(lenis)lenis.on("scroll",progress);else addEventListener("scroll",progress,{passive:true});
progress();

/* ---------- Lumière sur les cartes (souris) ---------- */
if(matchMedia("(hover:hover) and (pointer:fine)").matches){
  var cur=null,raf=0,px=0,py=0;
  view.addEventListener("pointermove",function(e){
    var c=e.target.closest&&e.target.closest(".pc,.goal,.card,.method");
    if(cur&&cur!==c){cur.style.removeProperty("--mx");cur.style.removeProperty("--my")}
    cur=c;if(!c)return;px=e.clientX;py=e.clientY;
    if(!raf)raf=requestAnimationFrame(function(){raf=0;if(!cur)return;var r=cur.getBoundingClientRect();cur.style.setProperty("--mx",(px-r.left)+"px");cur.style.setProperty("--my",(py-r.top)+"px")});
  },{passive:true});
  view.addEventListener("pointerleave",function(){if(cur){cur.style.removeProperty("--mx");cur.style.removeProperty("--my");cur=null}});
}

/* ---------- Animations propres à chaque affichage ---------- */
var live=[];
/* l'écran d'entrée « Entrer » passe d'abord : la mise en scène démarre quand il disparaît */
function afterIntro(cb){
  if(!document.getElementById("intro")){cb();return}
  var mo=new MutationObserver(function(){if(!document.getElementById("intro")){mo.disconnect();cb()}});
  mo.observe(document.body,{childList:true});
}
function clean(){live.forEach(function(a){a&&a.kill&&a.kill()});live=[]}

function splitWords(h1){
  var tn=h1.firstChild;
  if(!tn||tn.nodeType!==3)return [];
  var frag=document.createDocumentFragment(),out=[];
  tn.nodeValue.split(/(\s+)/).forEach(function(w){
    if(!w)return;
    if(/^\s+$/.test(w)){frag.appendChild(document.createTextNode(" "));return}
    var m=document.createElement("span"),i=document.createElement("span");
    m.className="mw";i.className="mi";i.textContent=w;m.appendChild(i);frag.appendChild(m);out.push(i);
  });
  h1.replaceChild(frag,tn);
  return out;
}

function heroIn(hero){
  var h1=hero.querySelector("h1"),words=h1?splitWords(h1):[];
  var roll=h1&&h1.querySelector(".rollline");
  var rest=hero.querySelectorAll("p,.stats,.cta");
  var tl=gsap.timeline({paused:true,defaults:{ease:"power4.out"}});
  if(words.length)tl.from(words,{yPercent:115,duration:1,stagger:.08},0);
  if(roll)tl.from(roll,{yPercent:60,opacity:0,duration:.9},.25);
  if(rest.length)tl.from(rest,{y:26,opacity:0,duration:.85,stagger:.1,clearProps:"transform,opacity"},.35);
  live.push(tl);afterIntro(function(){tl.play()});
  /* chiffres qui comptent */
  hero.querySelectorAll(".stats b").forEach(function(b){
    var end=parseInt(b.textContent,10);
    if(!/^\d+$/.test(b.textContent.trim())||!end)return;
    var o={v:0};b.textContent="0";
    var ct=gsap.to(o,{v:end,duration:1.7,delay:.5,paused:true,ease:"power2.out",onUpdate:function(){b.textContent=Math.round(o.v)},onComplete:function(){b.textContent=end}});
    live.push(ct);afterIntro(function(){ct.play()});
  });
  /* taches de couleur : léger décalage pendant la descente */
  hero.querySelectorAll(".blob").forEach(function(b,i){
    live.push(gsap.to(b,{y:i?-70:90,ease:"none",scrollTrigger:{trigger:hero,start:"top top",end:"bottom top",scrub:.6}}));
  });
}

var timer=0;
function enhance(){
  cancelAnimationFrame(timer);
  timer=requestAnimationFrame(function(){
    clean();
    var hero=view.querySelector(".hero");
    if(hero&&!hero.dataset.mo){hero.dataset.mo="1";heroIn(hero)}
    ScrollTrigger.refresh();
  });
}
/* chaque changement d'onglet ou de filtre reconstruit la vue : on rejoue la mise en scène */
new MutationObserver(function(){
  var hero=view.querySelector(".hero");
  if(hero&&!hero.dataset.mo){
    /* masquer tout de suite pour éviter un éclair avant l'animation */
    hero.dataset.mo="1";clean();heroIn(hero);cancelAnimationFrame(timer);
    timer=requestAnimationFrame(function(){ScrollTrigger.refresh()});
  }else if(!hero){clean();enhance()}
}).observe(view,{childList:true});
/* premier affichage : la vue existe déjà quand ce script se charge */
(function(){var hero=view.querySelector(".hero");if(hero&&!hero.dataset.mo){hero.dataset.mo="1";heroIn(hero)}})();
addEventListener("load",function(){ScrollTrigger.refresh()});
document.fonts&&document.fonts.ready&&document.fonts.ready.then(function(){ScrollTrigger.refresh()});
})();
