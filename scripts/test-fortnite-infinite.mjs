// Vérification sans navigateur ni données réelles : remplace One Piece et préserve les roues des visiteurs.
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {loadWheelLibrary,isOfficialWheel,imageKey,MAX_WHEELS} from '../dist/wheel-library.mjs';

const manifest=JSON.parse(readFileSync('dist/assets/fortnite-infinite/manifest.json','utf8'));
assert.equal(manifest.map,'Barrier Bay');
assert.equal(manifest.choices.length,14);
const photoManifest=JSON.parse(readFileSync('dist/assets/fortnite-infinite/photos/mapping.json','utf8'));
assert.equal(photoManifest.images.length,13);
const photoIndexes=[1,2,3,4,5,6,7,8,9,10,11,12,14];
for(const index of photoIndexes){
  const filename='poi-'+String(index).padStart(2,'0')+'.webp';
  assert.ok(existsSync('dist/assets/fortnite-infinite/photos/'+filename),'photo réelle manquante : '+filename);
  assert.equal(manifest.choices[index-1].image,'assets/fortnite-infinite/photos/'+filename);
}
assert.deepEqual(photoManifest.missing.map(x=>({index:x.index,english:x.english,french:x.french})),[
  {index:13,english:"Pitcher's Pit",french:'Contrée esseulée'}
]);
assert.equal(manifest.choices[12].image,'assets/fortnite-infinite/poi-13.webp');
const base=manifest.choices.map(x=>({id:x.id,name:x.name,originalImage:x.image}));
for (const name of ['map-preview.webp','map-full.webp',...Array.from({length:14},(_,i)=>'poi-'+String(i+1).padStart(2,'0')+'.webp')]) {
  assert.ok(existsSync('dist/assets/fortnite-infinite/'+name),'image manquante : '+name);
}
assert.ok(isOfficialWheel('fortnite'));
const appSource=readFileSync('dist/app.js','utf8');
assert.match(appSource,/function applyWheelImages\(\)\{\s*\/\/ Le modèle officiel doit toujours afficher ses visuels publiés\.\s*if\(isOfficialWheel\(currentWheelId\)\)return;/);
assert.match(appSource,/if\(imageStoreReady&&!isOfficialWheel\(src\.id\)\)\{/);
assert.match(appSource,/const blob=isOfficialWheel\(cfg\.id\)\?null:imageBlobs\.get\(imageKey\(cfg\.id,c\.id\)\);/);
const old={active:'fortnite',wheels:[
  {id:'fortnite',name:'Fortnite · One Piece · Modèle',choices:[
    {id:'01',name:'Ancien lieu One Piece',originalImage:'assets/01.webp'}],
   selected:['01'],history:['01'],duration:'12'},
  {id:'user-copy',name:'Ma roue perso',choices:[
    {id:'custom01',name:'Lieu choisi',originalImage:'assets/01.webp'}],
   selected:['custom01'],history:[],duration:'8'}
]};
const store={'ma-jestik-wheel-library-v2':JSON.stringify(old)};
globalThis.localStorage={getItem:key=>store[key]||null,setItem:(key,value)=>{store[key]=value;}};
const migrated=loadWheelLibrary(base,{selected:['01'],history:['01'],duration:'12'}, {});
const fortnite=migrated.wheels.find(w=>w.id==='fortnite');
assert.equal(fortnite.name,'Fortnite · Infinité · Saison 1');
assert.deepEqual(fortnite.choices.map(c=>c.name),manifest.choices.map(c=>c.name));
assert.deepEqual(fortnite.choices.map(c=>c.originalImage),manifest.choices.map(c=>c.image));
assert.equal(fortnite.selected.length,14);
assert.deepEqual(fortnite.history,[]);
assert.equal(fortnite.duration,'12');
assert.equal(migrated.active,'fortnite');
assert.deepEqual(migrated.wheels.find(w=>w.id==='user-copy'),old.wheels[1]);
assert.equal(imageKey('fortnite','inf01'),'fortnite:inf01');
assert.equal(imageKey('fortnite','01'),'01');
localStorage.setItem('ma-jestik-wheel-library-v2',JSON.stringify(migrated));
const twice=loadWheelLibrary(base,{},{});
assert.equal(twice.wheels.find(w=>w.id==='fortnite').choices.length,14);
assert.equal(twice.wheels.find(w=>w.id==='user-copy').choices.length,1);
assert.ok(twice.wheels.length<=MAX_WHEELS);

// Ancien visiteur ayant renommé la roue Fortnite avant son verrouillage :
// conserver ses choix et les clés d'images IndexedDB dans une roue personnelle.
store['ma-jestik-wheel-library-v2']=JSON.stringify({active:'fortnite',wheels:[
  {id:'fortnite',name:'Roue Fortnite personnelle',choices:[
    {id:'02',name:'Lieu choisi jadis',originalImage:'assets/02.webp'}],
   selected:['02'],history:['02'],duration:'12'}
]});
const personalMigrated=loadWheelLibrary(base,{},{});
const oldPersonal=personalMigrated.wheels.find(w=>w.id==='wlegacyfortnite');
assert.ok(oldPersonal,'la roue personnelle historique est conservée');
assert.equal(oldPersonal.name,'Roue Fortnite personnelle');
assert.deepEqual(oldPersonal.selected,['02']);
assert.deepEqual(oldPersonal.history,['02']);
assert.equal(imageKey(oldPersonal.id,'02'),'02');
assert.equal(personalMigrated.wheels.find(w=>w.id==='fortnite').choices.length,14);

console.log('Fortnite Infinite : 14 lieux, 13 photos réelles + 1 visuel conservé, modèle protégé, migration et copies préservées.');
