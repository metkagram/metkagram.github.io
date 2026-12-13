import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAnnotation, renderCanonicalText } from '../src/annotation-schema.mjs';
import { annotationSourceHash, showcaseAnnotationWork, validateGeneratedAnnotation } from '../src/annotation-corpus.mjs';
import { loadContent } from '../src/content.mjs';
import { loadPracticeAnnotationLayer } from '../src/practice-annotations.mjs';

const record = { schema_version:'1.0.0', id:'test', language:'en', text:'😀 She has left.', spans:[{id:'s1',start:7,end:10,type:'helper',label:'Hr'}], emphasis:{version:'test',review:[],groups:[{id:'p1',kind:'predicate',confidence:'supported',segments:[{start:7,end:15,text:'has left'}]}]} };
test('emphasis validates exact UTF-16 segments and rejects malformed or stale spans',()=>{
  assert.deepEqual(validateAnnotation(record),[]);
  for(const segment of [{start:1,end:10,text:'bad'},{start:7,end:15,text:'had left'},{start:7,end:99,text:'has left'}]) {
    const changed=structuredClone(record);changed.emphasis.groups[0].segments=[segment];assert.ok(validateAnnotation(changed).length);
  }
  const duplicate=structuredClone(record);duplicate.emphasis.groups.push(duplicate.emphasis.groups[0]);assert.ok(validateAnnotation(duplicate).length);
});
test('source identity invalidates text, formula and language changes',()=>{
  const s={language:'en',text:'She left.',formula:'Subject + verb'};
  for(const next of [{...s,text:'She stayed.'},{...s,formula:'[X] left'},{...s,language:'de'}]) assert.notEqual(annotationSourceHash(s),annotationSourceHash(next));
});
test('a parser abstention is distinct from lost grammar tags or stale output', () => {
  const parser = { models: { en: { name: 'test-model' } }, heuristics_version: 'test' };
  const source = { language: 'en', text: record.text, source_hash: annotationSourceHash(record) };
  const parsed = {
    ...record, inline_text: record.text, source,
    validation: { generator: 'spacy-dependency', status: 'valid', spacy_loaded: true, spacy_model: 'test-model', heuristics_version: 'test' }
  };
  assert.deepEqual(validateGeneratedAnnotation(parsed, source, parser), []);
  assert.deepEqual(validateGeneratedAnnotation(undefined, source, parser), ['missing']);
  assert.ok(validateGeneratedAnnotation({ ...parsed, spans: [] }, source, parser).length);
  assert.ok(validateGeneratedAnnotation(parsed, { ...source, source_hash: 'changed' }, parser).length);
  assert.ok(validateGeneratedAnnotation(parsed, source, { ...parser, heuristics_version: 'new' }).length);
  const fragment = { language: 'en', text: 'Thanks!' };
  fragment.source_hash = annotationSourceHash(fragment);
  const reply = { ...parsed, text: fragment.text, inline_text: fragment.text, source: fragment, spans: [],
    emphasis: { version: 'test', groups: [], review: ['predicate-not-located'] } };
  assert.deepEqual(validateGeneratedAnnotation(reply, fragment, parser), []);
});
test('renderer preserves text order, escapes unmarked text, and gives target priority',()=>{
 const html=renderCanonicalText(record,(_s,t)=>`<b>${t}</b>`);
 assert.equal(html.replace(/<[^>]*>/g,''),record.text);
 assert.ok(html.includes('emphasis-predicate'));
 assert.equal(renderCanonicalText({text:'a < b & c',spans:[]},()=>''),'a &lt; b &amp; c');
 const r=structuredClone(record);r.emphasis.groups.push({...r.emphasis.groups[0],id:'t1',kind:'target'});
 assert.ok(!renderCanonicalText(r,(_s,t)=>t).includes('emphasis-predicate'));
});
test('emphasis nests inside an article-leading grammatical Mark without repeating its tag',()=>{
 const phrase={schema_version:'1.0.0',id:'phrase',language:'en',text:'The main obstacle remains.',spans:[{id:'s1',start:0,end:17,type:'subject',label:'S'}],emphasis:{version:'test',review:[],groups:[{id:'t1',kind:'target',confidence:'supported',segments:[{start:9,end:17,text:'obstacle'}]}]}};
 assert.deepEqual(validateAnnotation(phrase),[]);
 const html=renderCanonicalText(phrase,(_span,_text,inner)=>`<i class="mark">${inner}</i>`);
 assert.equal(html.replace(/<[^>]*>/g,''),phrase.text);
 assert.equal((html.match(/class="mark"/g)||[]).length,1);
 assert.match(html,/The main <span class="learning-emphasis emphasis-target">obstacle<\/span>/);
});
test('refreshed nominal Marks begin at the article in the reported EN/DE pattern',()=>{
 const {items}=loadPracticeAnnotationLayer(loadContent());
 const extract=(key,labels)=>items[key].spans.filter(span=>labels.includes(span.label)).map(span=>[span.label,items[key].text.slice(span.start,span.end)]);
 assert.deepEqual(extract('CLF058:en:primary',['S']),[['S','The retry theory'],['S','it']]);
 assert.deepEqual(extract('CLF058:de:primary',['S','/→']),[['S','Die Retry-Theorie'],['/→','das Duplikat'],['/→','das fehlende erste Ereignis']]);
});
test('all public showcase records carry current regenerated annotation', () => {
  const content = loadContent();
  const { payload } = loadPracticeAnnotationLayer(content);
  const work = showcaseAnnotationWork(content);
  assert.equal(work.length, 969);
  const sources = new Map(work.map(source => [source.annotation_id, source]));
  for (const collections of Object.values(content.collections)) for (const collection of Object.values(collections)) {
    for (const doc of collection.documents) for (const annotation of doc.annotations) {
      const record = annotation.canonical_annotation;
      assert.deepEqual(validateGeneratedAnnotation(record, sources.get(annotation.id), payload), [], annotation.id);
      assert.equal(record.id, annotation.id);
    }
  }
});

test('every refreshed Practice and showcase sentence survives the renderer with its exact text', ()=>{
 const content=loadContent();
 const {items}=loadPracticeAnnotationLayer(content);
 for(const collections of Object.values(content.collections)) for(const collection of Object.values(collections)) for(const doc of collection.documents||[]) for(const a of doc.annotations) items[`showcase:${a.id}`]=a.canonical_annotation;
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 for(const [key,r] of Object.entries(items)){
  const html=renderCanonicalText(r,(_span,text)=>escape(text));
  const text=html.replace(/<\/?span\b[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
  assert.equal(text,r.text,key);
 }
});

test('loader rejects formula-only drift and wrong-language records',()=>{
 for(const change of ['formula','lang']){
  const content=loadContent();const l=content.advancedPatterns[0].langs[0];
  if(change==='formula')l.formula+=' changed'; else l.lang='de';
  assert.throws(()=>loadPracticeAnnotationLayer(content),/mismatch|stale|count/);
 }
});

test("discontinuous predicates remain linked through an overlapping target without absorbing an object", () => {
  const first = { start: 3, end: 6, text: "hob" };
  const last = { start: 16, end: 19, text: "auf" };
  const record = {
    text: "Er hob das Buch auf.", spans: [{ start: 3, end: 6 }],
    emphasis: { groups: [
      { kind: "target", segments: [first] },
      { kind: "predicate", segments: [first, last] }
    ] }
  };
  const html = renderCanonicalText(record, (_span, _text, inner) => inner);
  assert.match(html, /emphasis-target" data-predicate-group="1">hob<\/span> das Buch <span class="learning-emphasis emphasis-predicate" data-predicate-group="1">auf<\/span>/);
});
