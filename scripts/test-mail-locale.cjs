const test = require('node:test');
const assert = require('node:assert/strict');
const {requestLang,recipientLang,remember} = require('../api/_lib/mail-locale');
const {localized,messages} = require('../api/_lib/mail-copy');
const {config} = require('./auth-mail.cjs');

test('manual setting wins, otherwise use weighted browser preferences',()=>{
  for (const [header,cookie,expected] of [
    ['en-US','foo=a; gpaway_lang=zh-Hant','zh-Hant'],['zh-HK','gpaway_lang=zh','zh'],
    ['zh-CN','gpaway_lang=en','en'],['en;q=0.2, zh-TW;q=0.8','','zh-Hant'],
    ['zh-MO','','zh-Hant'],['zh-Hant-HK','','zh-Hant'],['zh-SG','','zh'],
    ['zh-Hans-CN','','zh'],['zh;q=0,en-GB','gpaway_lang=bad','en'],['fr','','en'],['','','zh']
  ]) assert.equal(requestLang({headers:{cookie,'accept-language':header}}),expected);
});
test('background lookup is keyed to recipient without storing clear email',async t=>{
  const env={url:'https://example.invalid'};
  let row;
  t.mock.method(global,'fetch',async(url,opts)=>{
    if(opts.method==='POST'){
      row=JSON.parse(opts.body);
      assert.equal(row.user_id,'synthetic');
      assert.ok(!opts.body.includes('@'));
      return Response.json([]);
    }
    assert.ok(!url.href.includes('example.org'));
    return Response.json(url.searchParams.get('recipient_hash')==='eq.'+row.recipient_hash?[row]:[]);
  });
  assert.ok(await remember(env,{id:'synthetic',email:'Example@example.org'},'en'));
  assert.equal(await recipientLang(env,'example@example.org'),'en');
  assert.equal(await recipientLang(env,'other@example.org'),'zh');
});
test('all business subjects, bodies, codes and untrusted fields',()=>{
  assert.equal(Object.keys(messages).length,18);
  for(const kind of Object.keys(messages)){
    assert.deepEqual(localized(kind,'zh'),{});
    for(const locale of ['zh-Hant','en']){
      const {subject,html}=localized(kind,locale,{email:'<script>',code:kind.endsWith('Code')?'654321':'',ai_reason:'原因',risk:'ai_input_risk'});
      assert.ok(html.includes('lang="'+locale+'"'));
      assert.ok(html.includes('&lt;script&gt;'));
      assert.doesNotMatch(html,/<script>|\{\{/);
      if(kind.endsWith('Code')) assert.match(html,/654321/);
      if(locale==='en') assert.doesNotMatch(subject+html,/[一-龥]/);
      else assert.match(html,/團隊/);
    }
  }
});
test('auth subject and body templates use the same locale selector',()=>{
  assert.equal(Object.keys(config).length,10);
  for(const [key,value] of Object.entries(config)){
    for(const lang of ['zh','zh-Hant','en']) assert.ok(value.includes('/app?lang='+lang));
    assert.ok(value.includes('.Data.gpaway_lang'));
    if(key.includes('templates')) assert.equal(value.split('{{ .Token }}').length,2);
  }
});
