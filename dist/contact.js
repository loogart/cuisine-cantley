/* No PHP or email credentials. Delivery is handled by the configured form service. */
(function(root){
 'use strict';
 function validEndpoint(value){
  if(typeof value!=='string'||!value)return false;
  try{const u=new URL(value);return u.protocol==='https:'&&u.port===''&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname==='formspree.io'&&/^\/f\/[a-zA-Z0-9]+$/.test(u.pathname))||u.pathname==='/api/contact');}catch{return false;}
 }
 async function send(data,endpoint,fetcher=fetch){
  if(!validEndpoint(endpoint))throw new Error('configuration');
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const custom=new URL(endpoint).pathname==='/api/contact';
   const response=await fetcher(endpoint,{method:'POST',body:custom?JSON.stringify(Object.fromEntries(data)):data,headers:{Accept:'application/json',...(custom?{'Content-Type':'application/json'}:{})},credentials:'omit',signal:controller.signal});
   const result=await response.json().catch(()=>null);
   if(!response.ok||result?.ok!==true)throw new Error(response.status===429?'limit':'delivery');
   return true;
  }finally{clearTimeout(timeout);}
 }
 const api={validEndpoint,send};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(!root.document)return;
 const form=document.querySelector('#project-form');if(!form)return;
 const config=root.CANTLEY_CONFIG||{},en=document.documentElement.lang==='en';
 const button=form.querySelector('button[type="submit"]'),status=form.querySelector('[role="status"]'),note=form.querySelector('.form-note');
 const address=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(config.contactEmail||'')?config.contactEmail:'info@cuisinecantley.ca';
 const configured=validEndpoint(config.formEndpoint);let pending=false;
 const text={send:en?'Send my request':'Envoyer ma demande',draft:en?'Prepare my email':'Préparer mon courriel',sending:en?'Sending…':'Envoi en cours…',success:en?'Thank you. Your request has been received.':'Merci. Votre demande a bien été reçue.',error:en?'Your request could not be confirmed. Your details are still here. Please try again or email us directly.':'L’envoi n’a pas pu être confirmé. Vos renseignements sont conservés dans le formulaire. Réessayez ou écrivez-nous directement.',limit:en?'Too many requests. Please wait before trying again, or email us directly.':'Trop de demandes. Patientez avant de réessayer ou écrivez-nous directement.'};
 button.disabled=false;button.textContent=configured?text.send:text.draft;
 note.textContent=configured?(en?'Your project details will be sent securely to answer your request.':'Vos renseignements seront transmis de façon sécurisée pour répondre à votre demande.'):(en?'This opens your email app with all your project details. Nothing is sent automatically.':'Votre application courriel s’ouvrira avec tous les détails de votre projet. Rien n’est envoyé automatiquement.');
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(pending||!form.reportValidity())return;
  const data=new FormData(form);
  if(String(data.get('_gotcha')||'').trim()){status.textContent=en?'Please contact us by email.':'Veuillez communiquer avec nous par courriel.';return;}
  if(!configured){
   const fields=[['name',en?'Name':'Nom'],['email',en?'Email':'Courriel'],['phone',en?'Phone':'Téléphone'],['city',en?'City':'Ville'],['project',en?'Project':'Projet'],['message',en?'Message':'Message']];
   const body=fields.map(([key,label])=>`${label} : ${data.get(key)||'—'}`).join('\n\n');
   root.location.href=`mailto:${address}?subject=${encodeURIComponent('Cuisine Cantley — '+(en?'Project inquiry':'Demande de projet'))}&body=${encodeURIComponent(body)}`;
   status.textContent=en?'Your email draft is ready. Send it from your email app.':'Votre brouillon est prêt. Envoyez-le depuis votre application courriel.';return;
  }
  pending=true;button.disabled=true;button.textContent=text.sending;form.setAttribute('aria-busy','true');status.textContent='';
  data.set('_subject','Cuisine Cantley — '+(en?'Project inquiry':'Demande de projet'));data.set('language',en?'English':'Français');
  try{await send(data,config.formEndpoint);form.reset();status.textContent=text.success;status.dataset.state='success';}
  catch(error){status.textContent=error.message==='limit'?text.limit:text.error;status.dataset.state='error';}
  finally{pending=false;button.disabled=false;button.textContent=text.send;form.removeAttribute('aria-busy');}
 });
})(typeof window!=='undefined'?window:globalThis);
