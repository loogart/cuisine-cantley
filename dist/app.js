const language=document.documentElement.lang==='en'?'en':'fr';
const assetBase=document.body.dataset.assetBase||'assets/';
const menu=document.querySelector('.menu'),nav=document.querySelector('nav');
menu.addEventListener('click',()=>{const expanded=menu.getAttribute('aria-expanded')!=='true'; menu.setAttribute('aria-expanded',String(expanded));nav.classList.toggle('open',expanded)});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}});
const items=[...document.querySelectorAll('.gallery-item')];
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});
 const filter=button.dataset.filter;items.forEach(item=>item.hidden=filter!=='all'&&!item.dataset.category.split(' ').includes(filter));
 document.querySelector('.gallery').classList.toggle('filtered',filter!=='all');
}));
const dialog=document.querySelector('#lightbox');
if(dialog){
items.forEach(item=>item.addEventListener('click',()=>{const image=dialog.querySelector('img');image.src=`${assetBase}${item.dataset.image}`;image.alt=item.querySelector('img').alt;document.querySelector('#lightbox-title').textContent=language==='fr'?item.dataset.title:item.dataset.titleEn;dialog.showModal();document.body.style.overflow='hidden'}));
function closeDialog(){dialog.close();document.body.style.overflow=''}
dialog.querySelector('.close').addEventListener('click',closeDialog);
dialog.addEventListener('close',()=>document.body.style.overflow='');
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog()}});
document.querySelector('#inspired').addEventListener('click',closeDialog);
}
document.querySelector('#year').textContent=new Date().getFullYear();

function updateComparison(range){
 const value=Number(range.value),parent=range.closest('.comparison');
 parent.style.setProperty('--reveal',value+'%');
 range.setAttribute('aria-valuetext',language==='fr'?`${value} % avant, ${100-value} % après`:`${value}% before, ${100-value}% after`);
 parent.querySelector('.compare-label.before').style.opacity=value<12?'0':'1';
 parent.querySelector('.compare-label.after').style.opacity=value>88?'0':'1';
}
document.querySelectorAll('.compare-range').forEach(range=>{updateComparison(range);range.addEventListener('input',()=>updateComparison(range))});
