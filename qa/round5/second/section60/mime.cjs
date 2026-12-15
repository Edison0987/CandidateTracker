const fs=require('fs'),path=require('path'),assert=require('assert');
for(let [name,ok,forbidden] of [['newfile',/Bob/,/\bAda\b|Driver/],['pairjob',/Driver/,/\bTech\b|Dana Wu|Also applied/]]){
let src=fs.readFileSync(path.join(__dirname,name+'.eml'),'utf8'),parts=[...src.matchAll(/Encoding: base64[^]*?\r?\n\r?\n([\s\S]*?)\r?\n--/gi)].map(m=>Buffer.from(m[1],'base64'));assert.equal(parts.length,4);let [plain,html,png,pdf]=parts;
assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert(pdf.toString('latin1').startsWith('%PDF'));let words=[...pdf.toString('latin1').matchAll(/ Td \((.*)\) Tj/g)].map(x=>x[1]).join(' ');
for(let item of [plain.toString(),words])assert.match(item,ok);for(let item of [plain.toString(),html.toString(),words])assert.doesNotMatch(item,forbidden);
console.log(name,'PASS plain text, HTML exclusion and PDF text. Extracted PNG',png.length);fs.writeFileSync(path.join(__dirname,name+'.png'),png)}
