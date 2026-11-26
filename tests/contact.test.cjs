const {test}=require('node:test');const assert=require('node:assert/strict');const {validEndpoint,send}=require('../dist/contact.js');
test('only the intended HTTPS form service is accepted',()=>{
 assert.equal(validEndpoint('https://formspree.io/f/testform'),true);
 for(const url of ['', 'http://formspree.io/f/abc','https://formspree.io.evil.test/f/abc','https://formspree.io@evil.test/f/abc','https://formspree.io/f/abc?recipient=x','https://formspree.io/f/abc#x','https://user:password@formspree.io/f/abc','javascript:alert(1)'])assert.equal(validEndpoint(url),false,url);
});
test('all named project fields reach the service without cookies or credentials',async()=>{
 const data=new FormData();for(const [k,v] of Object.entries({name:'Test visitor',email:'test@example.invalid',phone:'819 000 0000',city:'Cantley',project:'Cuisine',message:'Test request only',consent:'acknowledged'}))data.set(k,v);
 let request;await send(data,'https://formspree.io/f/testform',async(url,options)=>{request={url,...options};return{ok:true,status:200,json:async()=>({ok:true})}});
 assert.equal(request.method,'POST');assert.equal(request.credentials,'omit');assert.equal(request.body.get('phone'),'819 000 0000');assert.equal(request.body.get('message'),'Test request only');assert.equal(request.body.get('consent'),'acknowledged');assert.equal(request.headers.Authorization,undefined);
});
test('an unconfigured or invalid endpoint never sends a request',async()=>{
 let sent=false;await assert.rejects(send(new FormData(),'',async()=>{sent=true}),/configuration/);assert.equal(sent,false);
});
test('server rejection, malformed success and rate limiting are not reported as success',async()=>{
 for(const response of [{ok:false,status:400,json:async()=>({errors:[]})},{ok:true,status:200,json:async()=>({})},{ok:false,status:429,json:async()=>({})},{ok:true,status:200,json:async()=>{throw Error('not JSON')}}])await assert.rejects(send(new FormData(),'https://formspree.io/f/testform',async()=>response));
});
test('network failures remain failures',async()=>{
 await assert.rejects(send(new FormData(),'https://formspree.io/f/testform',async()=>{throw Error('offline')}),/offline/);
});
test('custom JavaScript endpoint receives JSON and still requires confirmed success',async()=>{
 assert.equal(validEndpoint('https://contact.example.com/api/contact'),true);
 for(const value of ['http://contact.example.com/api/contact','https://contact.example.com/api/contact?to=other','https://contact.example.com/api/contact#fragment','https://user:pass@contact.example.com/api/contact'])assert.equal(validEndpoint(value),false);
 const data=new FormData();data.set('name','Test visitor');data.set('consent','acknowledged');let request;
 await send(data,'https://contact.example.com/api/contact',async(url,options)=>{request={url,...options};return{ok:true,status:200,json:async()=>({ok:true})}});
 assert.equal(request.headers['Content-Type'],'application/json');assert.equal(JSON.parse(request.body).name,'Test visitor');assert.equal(request.credentials,'omit');
});
