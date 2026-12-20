const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname,'../apps-script/Code.gs'),'utf8');

function harness(id = 'test-spreadsheet') {
  const rows = [];
  let locked = false;
  let opened = 0;
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: row => {assert.ok(locked); rows.push(Array.from(row));},
    getRange: (start, column, count) => ({
      getDisplayValues: () => rows.slice(start - 1, start - 1 + count)
        .map(row => [row[column - 1].replace(/^'/, '')]),
    }),
  };
  const box = {
    ContentService: { MimeType: {JSON:'json'}, createTextOutput: body => ({
      setMimeType: mime => {assert.equal(mime,'json'); return JSON.parse(body);},
    }) },
    LockService: {getScriptLock:()=>({
      waitLock:()=>{assert.equal(locked,false); locked=true;},
      releaseLock:()=>{assert.equal(locked,true); locked=false;},
    })},
    SpreadsheetApp: {
      openById: given => {assert.equal(given,id); opened++; return {
        getSheetByName:()=>rows.length ? sheet : null,
        insertSheet: name=>{assert.equal(name,'signups'); return sheet;},
      };},
      flush:()=>assert.equal(locked,true),
    },
    PropertiesService: {getScriptProperties:()=>({getProperty: key=>{
      assert.equal(key,'SHEET_ID'); return id;
    }})},
  };
  vm.createContext(box);
  vm.runInContext(src,box);
  return {rows, get:box.doGet, post:parameter=>box.doPost({parameter}),
    opened:()=>opened, locked:()=>locked};
}

test('health check and early rejection do not touch spreadsheet', () => {
  const app = harness();
  assert.deepEqual(app.get(), {ok:true,service:'casefold-waitlist'});
  assert.deepEqual(app.post({website:'bot'}), {ok:true,ignored:true});
  assert.deepEqual(app.post({email:'not an email'}), {ok:false,error:'invalid_email'});
  assert.deepEqual(app.post({email:'x'.repeat(250)+'@host.test'}), {ok:false,error:'invalid_email'});
  assert.equal(app.opened(),0);
});
test('POST writes schema, normalized value and attribution; second POST is a duplicate', () => {
  const app = harness();
  assert.deepEqual(app.post({email:'  +Tester@Example.org  ',page:'caregiver',path:'/c/',beta:'on',
    utm_source:" \t=SUM(1)",utm_campaign:'x'.repeat(220),utm_content:'H2-B',ttclid:'ttClick',
    referrer:'https://example.com/sensitive?email=private@example.org'}), {ok:true});
  assert.deepEqual(app.rows[0], ['created_at','email','beta','page','path','utm_source','utm_medium','utm_campaign','utm_content','utm_term','ttclid','referrer']);
  assert.equal(new Date(app.rows[1][0]).toISOString(),app.rows[1][0]);
  assert.deepEqual(app.rows[1].slice(1), ["'+tester@example.org",true,'caregiver','/c/',"' \t=SUM(1)",'','x'.repeat(200),'H2-B','','ttClick','https://example.com']);
  assert.deepEqual(app.post({email:'+TESTER@example.org'}),{ok:true,duplicate:true});
  assert.equal(app.rows.length,2);
  assert.equal(app.locked(),false);
});
test('missing configuration fails closed and releases lock', () => {
  const app = harness('');
  assert.deepEqual(app.post({email:'test@example.org'}),{ok:false,error:'server'});
  assert.equal(app.rows.length,0);
  assert.equal(app.locked(),false);
});
