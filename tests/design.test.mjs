import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The design rules: the system San Francisco stack in Regular and Semibold, five sizes with their own tracking,
// no CSS motion, no borders in palette colours, no em dashes, and no line art in the markup.
// The exceptions are the footer's mission canvas, which moves only while on screen, and the card-image dissolve,
// which runs only on hover or focus. Neither moves for reduced motion.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const SHEETS=['out/styles.css','out/blog/blog.css'];
const PAGES=['index.html','projects/index.html','projects/hawkeye/index.html','now/index.html','about/index.html','resume/index.html','contact/index.html','404.html'];
const declarations=(css,property)=>[...css.matchAll(new RegExp(`(?:^|[;{])\\s*${property}:([^;}]+)`,'g'))].map(m=>m[1].trim());

test('nothing animates in CSS',async()=>{
 for(const sheet of SHEETS){
  const css=await read(sheet);
  assert.doesNotMatch(css,/animation|transition|@keyframes|view-transition/,sheet);
 }
});

test('the footer canvas and the card-image dissolve are the only motion, and both honour reduced motion',async()=>{
 const orbit=await read('src/client/orbit.js');
 assert.match(orbit,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
 assert.match(orbit,/IntersectionObserver/,'the scene must stop when off screen');
 assert.match(orbit,/visibilitychange/,'the scene must stop in hidden tabs');
 const art=await read('src/client/art.js');
 assert.match(art,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
 assert.match(art,/frame = moving \? requestAnimationFrame\(tick\) : 0/,'the dissolve stops once every card settles');
 for(const dir of ['src/client/main.js','src/client/menu.js','src/client/database.js','src/client/actions.js'])assert.doesNotMatch(await read(dir),/requestAnimationFrame/,dir);
});

test('one type stack, Regular and Semibold only, at five sizes',async()=>{
 const base=await read('out/styles.css');
 assert.deepEqual([...base.matchAll(/--text-(\d):/g)].map(m=>m[1]),['0','1','2','3','4']);
 assert.deepEqual([...base.matchAll(/--track-(\d):/g)].map(m=>m[1]),['0','1','2','3','4']);
 assert.match(base,/--font:-apple-system,BlinkMacSystemFont,/);
 assert.doesNotMatch(base,/@font-face/,'the type stack downloads nothing');
 for(const sheet of SHEETS){
  const css=await read(sheet);
  assert.doesNotMatch(css,/monospace|\bInter\b|Geist|Instrument|Newsreader|font-style:italic/i,sheet);
 }
 assert.match(base,/code,kbd,pre,samp\{font-family:var\(--font\)\}/,'browser default monospace is not overridden');
 for(const sheet of SHEETS){
  const css=await read(sheet);
  for(const weight of declarations(css,'font-weight'))assert.match(weight,/^(400|600)$/,`${sheet} font-weight:${weight}`);
  for(const size of declarations(css,'font-size'))assert.match(size,/^var\(--text-[0-4]\)$/,`${sheet} font-size:${size}`);
  for(const font of declarations(css,'font'))assert.match(font,/^(inherit|(400|600) var\(--text-[0-4]\)\/([\d.]+|var\(--leading\)) var\(--font\))$/,`${sheet} font:${font}`);
  for(const family of declarations(css,'font-family'))assert.match(family,/^var\(--font\)$/,`${sheet} font-family:${family}`);
  for(const spacing of declarations(css,'letter-spacing'))assert.match(spacing,/^(var\(--track-[0-4]\)|-3px)$/,`${sheet} letter-spacing:${spacing}`);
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
