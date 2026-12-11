const test=require('node:test');
const assert=require('node:assert/strict');
const {username,validPassword,passwordHash,verifyPassword}=require('../accounts');
test('usernames normalize case and reject personal email addresses and unsafe characters',()=>{assert.equal(username(' Demo_123 '),'demo_123');assert.equal(username('x'),null);assert.equal(username('test@example.com'),null);assert.equal(username('a<script>'),null)});
test('password length enforced',()=>{assert.equal(validPassword('short'),false);assert.equal(validPassword('a'.repeat(129)),false);assert.equal(validPassword('fictional-test-pass'),true)});
test('password hashing uses unique salts and checks credentials',async()=>{const p='fictional-test-pass',a=await passwordHash(p),b=await passwordHash(p);assert.notEqual(a,b);assert.ok(!a.includes(p));assert.equal(await verifyPassword(p,a),true);assert.equal(await verifyPassword('wrong-password',a),false);assert.equal(await verifyPassword(p,'invalid'),false)});

test('chosen usernames accept Russian, Latin and other names without a tester prefix',()=>{assert.equal(username('Alex'),'alex');assert.equal(username('Анна'),'анна');assert.equal(username('Маша Ли'),'маша ли');assert.equal(username('Jean-Luc'),'jean-luc');assert.equal(username('Émile'),'émile');assert.equal(username('tester_123'),'tester_123');assert.equal(username('---'),null);assert.equal(username('a\nbc'),null);assert.equal(username('a'.repeat(25)),null)});
