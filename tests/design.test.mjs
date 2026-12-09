import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The design rules: one typeface in Regular and Bold, four sizes, no motion, no borders in palette colours,
// no em dashes, and no line art.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const SHEETS=['out/styles.css','out/blog/blog.css'];
const PAGES=['index.html','projects/index.html','projects/hawkeye/index.html','now/index.html','about/index.html','resume/index.html','contact/index.html','404.html'];
const declarations=(css,property)=>[...css.matchAll(new RegExp(`(?:^|[;{])\\s*${property}:([^;}]+)`,'g'))].map(m=>m[1].trim());

test('nothing animates',async()=>{
 for(const sheet of SHEETS){
  const css=await read(sheet);
  assert.doesNotMatch(css,/animation|transition|@keyframes|view-transition/,sheet);
 }
});

test('one typeface, Regular and Bold only, at four sizes',async()=>{
 const base=await read('out/styles.css');
 assert.deepEqual([...base.matchAll(/--text-(\d):/g)].map(m=>m[1]),['1','2','3','4']);
 for(const sheet of SHEETS){
  const css=await read(sheet);
  assert.doesNotMatch(css,/monospace|\bInter\b|Geist|Instrument|font-style:italic/i,sheet);
 }
 assert.match(base,/code,kbd,pre,samp\{font-family:var\(--font\)\}/,'browser default monospace is not overridden');
 for(const sheet of SHEETS){
  const css=await read(sheet);
  for(const weight of declarations(css,'font-weight'))assert.match(weight,/^(400|700|400 700)$/,`${sheet} font-weight:${weight}`);
  for(const size of declarations(css,'font-size'))assert.match(size,/^var\(--text-[1-4]\)$/,`${sheet} font-size:${size}`);
  for(const font of declarations(css,'font'))assert.match(font,/^(inherit|(400|700) var\(--text-[1-4]\)\/([\d.]+|var\(--leading\)) var\(--font\))$/,`${sheet} font:${font}`);
  for(const family of declarations(css,'font-family'))assert.match(family,/^("Newsreader"|var\(--font\))$/,`${sheet} font-family:${family}`);
 }
});

test('borders never draw lines in palette colours',async()=>{
 for(const sheet of SHEETS){
  const css=await read(sheet);
  assert.doesNotMatch(css,/border(?!-radius)(?:-[a-z]+)*:[^;}]*var\(--/,sheet);
  assert.doesNotMatch(css,/dashed|dotted/,sheet);
 }
});

test('pages carry no em dashes, line art, pills, or dividers',async()=>{
 for(const page of PAGES){
  const html=await read('out/'+page);
  assert.equal(html.includes('—'),false,page+' has an em dash');
  assert.doesNotMatch(html,/<animate|class="art |class="pill|<hr/,page);
 }
});
