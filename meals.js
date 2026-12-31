/* Meals built from the foods a visitor likes. No page code here, so it can be tested on its own.
   v: kcal, protein, fat, carbs per 100 g, raw or dry weight unless the name says canned. USDA FoodData Central, SR Legacy. */
const F=(n,s,g,v,more={})=>({n,s,g,v,...more});
export const GROUPS={p:'Protein',c:'Carbs',v:'Vegetables',f:'Fruit',x:'Extras'};
export const FOOD={
 chicken:F('Chicken breast','chicken','p',[120,22.5,2.6,0]),
 turkey:F('Ground turkey','turkey','p',[150,18.7,8.3,0]),
 beef:F('Lean ground beef','beef','p',[176,20,10,0]),
 salmon:F('Salmon','salmon','p',[208,20.4,13.4,0]),
 tuna:F('Canned tuna','tuna','p',[86,19.4,1,0]),
 shrimp:F('Shrimp','shrimp','p',[85,20.1,.5,0]),
 eggs:F('Eggs','egg','p',[143,12.6,9.5,.7],{one:50,u:['egg','eggs']}),
 tofu:F('Firm tofu','tofu','p',[144,17.3,8.7,2.8]),
 yogurt:F('Greek yogurt','Greek yogurt','p',[59,10.2,.4,3.6]),
 cottage:F('Cottage cheese','cottage cheese','p',[81,10.4,2.3,4.8]),
 beans:F('Black beans','black bean','p',[91,6,.3,16.6]),
 lentils:F('Lentils','lentil','p',[352,24.6,1.1,63.4]),
 rice:F('Rice','rice','c',[365,7.1,.7,80]),
 pasta:F('Pasta','pasta','c',[371,13,1.5,74.7]),
 potato:F('Potatoes','potato','c',[77,2,.1,17.5]),
 sweet:F('Sweet potatoes','sweet potato','c',[86,1.6,.1,20.1]),
 quinoa:F('Quinoa','quinoa','c',[368,14.1,6.1,64.2]),
 oats:F('Oats','oats','c',[379,13.2,6.5,67.7]),
 bread:F('Whole wheat bread','toast','c',[252,12.5,3.5,42.7],{one:40,u:['slice','slices']}),
 tortilla:F('Tortillas','tortilla','c',[297,8,7.6,49.3],{one:60,u:['large tortilla','large tortillas']}),
 broccoli:F('Broccoli','broccoli','v',[34,2.8,.4,6.6]),
 spinach:F('Spinach','spinach','v',[23,2.9,.4,3.6]),
 tomato:F('Tomatoes','tomato','v',[18,.9,.2,3.9]),
 pepper:F('Bell pepper','bell pepper','v',[26,1,.3,6]),
 cucumber:F('Cucumber','cucumber','v',[15,.7,.1,3.6]),
 carrot:F('Carrots','carrot','v',[41,.9,.2,9.6]),
 mushroom:F('Mushrooms','mushrooms','v',[22,3.1,.3,3.3]),
 onion:F('Onion','onion','v',[40,1.1,.1,9.3]),
 zucchini:F('Zucchini','zucchini','v',[17,1.2,.3,3.1]),
 greens:F('Green beans','green beans','v',[31,1.8,.2,7]),
 banana:F('Banana','banana','f',[89,1.1,.3,22.8],{one:120,u:['banana','bananas']}),
 blueberry:F('Blueberries','blueberries','f',[57,.7,.3,14.5]),
 strawberry:F('Strawberries','strawberries','f',[32,.7,.3,7.7]),
 apple:F('Apple','apple','f',[52,.3,.2,13.8],{one:180,u:['apple','apples']}),
 cheddar:F('Cheddar','cheddar','x',[403,22.9,33.3,3.4]),
 feta:F('Feta','feta','x',[265,14.2,21.5,3.9]),
 avocado:F('Avocado','avocado','x',[160,2,14.7,8.5]),
 peanut:F('Peanut butter','peanut butter','x',[598,22.2,51.4,22.3]),
 almonds:F('Almonds','almonds','x',[579,21.2,49.9,21.6]),
 milk:F('Milk, 2%','milk','x',[50,3.3,2,4.8]),
 honey:F('Honey','honey','x',[304,.3,0,82.4]),
 oil:F('Olive oil','olive oil','',[884,0,100,0])};
export const START=['chicken','eggs','yogurt','rice','oats','tortilla','broccoli','tomato','spinach','banana','avocado','cheddar'];

// grams in a regular portion of a main dish
const G={chicken:170,turkey:150,beef:150,salmon:150,tuna:120,shrimp:180,eggs:150,tofu:180,beans:200,lentils:75,rice:75,quinoa:75,pasta:85,potato:300,sweet:280,broccoli:150,spinach:60,tomato:120,pepper:100,cucumber:120,carrot:80,mushroom:120,onion:60,zucchini:150,greens:130,cheddar:30,feta:40,avocado:70};
const COOK={
 chicken:'Cut the chicken into bite-size pieces and season with salt, pepper and paprika. Fry on medium-high heat for 7 to 8 minutes, until there is no pink inside (74°C / 165°F).',
 turkey:'Fry the turkey on medium-high heat for 7 to 8 minutes. Break it up as it cooks, until there is no pink left (74°C / 165°F). Season with salt, pepper and garlic powder.',
 beef:'Brown the beef on high heat for 7 to 8 minutes. Break it up as it cooks, until there is no pink left (71°C / 160°F). Season with salt, pepper and cumin.',
 salmon:'Salt the salmon and fry it skin side down for 5 minutes, then 3 minutes on the other side. It is done when it flakes with a fork (63°C / 145°F).',
 shrimp:'Season the peeled shrimp and fry for 2 minutes on each side, until pink and firm.',
 tofu:'Pat the tofu dry and cut it into cubes. Fry for 8 to 10 minutes, turning, until golden. Finish with a splash of soy sauce.',
 eggs:'Boil the eggs for 8 to 10 minutes, cool them in cold water, peel and cut in half.',
 tuna:'Drain the tuna and break it up with a fork.',
 beans:'Drain and rinse the beans. Warm them in the pan for 3 minutes with cumin and salt.',
 lentils:'Rinse the lentils and simmer in plenty of water for 20 to 25 minutes, until soft. Drain and salt.',
 rice:'Rinse the rice and cook it covered in twice as much water for about 15 minutes.',
 quinoa:'Rinse the quinoa and cook it covered in twice as much water for about 15 minutes.',
 potato:'Cut the potatoes into cubes and boil in salted water for 12 to 15 minutes, until soft.',
 sweet:'Cut the sweet potatoes into cubes and boil in salted water for 10 to 12 minutes, until soft.'};
const MIN={chicken:10,turkey:10,beef:10,salmon:10,shrimp:6,tofu:12,eggs:12,tuna:2,beans:5,lentils:25,rice:18,quinoa:18,potato:20,sweet:18};
const RAW=['tomato','cucumber','spinach','pepper','carrot'],HOT=['broccoli','pepper','mushroom','zucchini','greens','onion','carrot','spinach'];
const FAT=['cheddar','feta','avocado'],MEAT=['chicken','turkey','beef','salmon','tuna','shrimp','eggs','tofu','beans','lentils'];
const join=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';
const say=a=>join(a.map(k=>FOOD[k].s));
const cap=s=>s[0].toUpperCase()+s.slice(1);
const name=k=>FOOD[k].n.split(',')[0].toLowerCase();

/* every maker gets has(list) = liked foods from the list, and returns dishes {t: type, n: name, i: [[food, grams]], m: minutes, s: steps} */
export function build(liked){
 const L=new Set(liked),has=a=>a.filter(k=>L.has(k)),out=[];
 // takes n foods from a list, starting at a different place every time, so dishes do not repeat the same vegetables
 const turn=(a,i,n)=>a.length?[...new Set(Array.from({length:n},(_,k)=>a[(i+k)%a.length]))]:[];
 const g=k=>[k,G[k]],OIL=['oil',10],oil=['oil',5];
 const put=(kind,list)=>out.push(list.map(d=>({kind,...d})));

 {const d=[];let i=0;for(const c of has(['rice','quinoa','potato','sweet']))for(const p of has(MEAT)){const v=turn(has(HOT),i,2),x=v.length?[]:turn(has(['tomato','cucumber']),i,2);i++;
  d.push({t:'main',n:`${cap(FOOD[p].s)} and ${FOOD[c].s} bowl${v.length+x.length?` with ${say([...v,...x])}`:''}`,i:[g(p),g(c),...[...v,...x].map(g),OIL],m:Math.max(MIN[c],MIN[p]+(v.length?6:0))+4,
   s:[COOK[c],COOK[p],v.length?`Fry the ${join(v.map(name))} in olive oil for 5 to 6 minutes. Keep some crunch.`:x.length?`Chop the ${join(x.map(name))} and mix with olive oil and salt.`:'',`Put everything in a bowl and finish with lemon juice or hot sauce.`]})}put('bowl',d)}

 {const d=[];let i=0;if(L.has('pasta'))for(const p of has(['chicken','beef','turkey','shrimp','tuna','salmon','beans'])){const v=turn(has(['tomato','spinach','mushroom','zucchini','broccoli','pepper','onion']),i,2),x=turn(has(['feta','cheddar']),i++,1);
  d.push({t:'main',n:`${cap(FOOD[p].s)} pasta${v.length?` with ${say(v)}`:''}`,i:[g(p),g('pasta'),...v.map(g),...x.map(g),OIL],m:Math.max(12,MIN[p]+7)+4,
   s:['Boil the pasta in salted water by the time on the pack. Save half a cup of the water.',COOK[p],v.length?`Add the ${join(v.map(name))} with olive oil and garlic, and cook for 5 minutes.`:'',`Mix in the pasta with a splash of its water${x.length?` and top with ${name(x[0])}`:''}.`]})}
  if(L.has('pasta')&&!d.length){const v=turn(has(['tomato','spinach','mushroom','zucchini','broccoli','pepper']),0,3),x=turn(has(['feta','cheddar']),0,1);if(v.length)d.push({t:'main',n:`Pasta with ${say(v)}`,i:[g('pasta'),...v.map(g),...x.map(g),OIL],m:18,s:['Boil the pasta in salted water by the time on the pack. Save half a cup of the water.',`Cook the ${join(v.map(name))} in olive oil with garlic for 6 to 7 minutes.`,`Mix in the pasta with a splash of its water${x.length?` and top with ${name(x[0])}`:''}.`]})}
  put('pasta',d)}

 {const d=[];let i=0;for(const p of has(['chicken','salmon','tofu']))for(const c of has(['potato','sweet'])){const v=turn(has(['broccoli','pepper','zucchini','onion','greens','carrot']),i++,2),last=p==='salmon'?14:25;
  d.push({t:'main',n:`Tray-baked ${FOOD[p].s} with ${say([c,...v])}`,i:[g(p),g(c),...v.map(g),OIL],m:50,
   s:['Heat the oven to 200°C / 400°F.',`Cut the ${name(c)} into small cubes, toss with olive oil, salt and paprika, and roast for ${40-last} minutes.`,`Add the ${join([p,...v].map(name))} to the tray, season, and roast for ${last} more minutes.`,p==='chicken'?'The chicken is ready at 74°C / 165°F, with no pink inside.':p==='salmon'?'The salmon is ready when it flakes with a fork.':'The tofu is ready when the edges are golden.']})}put('tray',d)}

 {const d=[];let i=0;if(L.has('tortilla'))for(const p of has(['chicken','beef','turkey','shrimp','tuna','beans','tofu','eggs'])){const v=turn(has(RAW),i,2),x=turn(has(['avocado','cheddar','feta']),i++,1),e=p==='eggs';
  d.push({t:e?'breakfast':'main',n:`${cap(FOOD[p].s)} wrap${v.length+x.length?` with ${say([...x,...v])}`:''}`,i:[[p,e?100:Math.round(G[p]*.75/5)*5],['tortilla',60],...v.map(k=>[k,Math.min(70,G[k])]),...x.map(g),oil],m:e?8:MIN[p]+6,
   s:[e?'Beat the eggs with salt and scramble them in olive oil on low heat for 2 to 3 minutes.':COOK[p],v.length?`Slice the ${join(v.map(name))}${x.length?` and the ${name(x[0])}`:''}.`:'','Warm the tortilla in a dry pan for 20 seconds on each side.','Fill it, fold in the sides and roll it up tight.']})}put('wrap',d)}

 {const d=[];let i=0;const r=has(RAW);if(r.length>1)for(const p of has(['chicken','tuna','salmon','shrimp','eggs','beans','lentils','tofu'])){const v=turn(r,i,3),x=turn(has(['feta','avocado','cheddar']),i++,1);
  d.push({t:'main',n:`${cap(FOOD[p].s)} salad with ${say([...v,...x])}`,i:[g(p),...v.map(g),...x.map(g),OIL],m:MIN[p]+8,
   s:[COOK[p],`Chop the ${join(v.map(name))}${x.length?` and add the ${name(x[0])}`:''}.`,'Mix olive oil with lemon juice, salt and pepper, and pour it over.']})}put('salad',d)}

 {const d=[];if(L.has('eggs')){const v=has(['spinach','mushroom','tomato','pepper','onion','zucchini']),x=has(['cheddar','feta','cottage']);for(let i=0;i<Math.max(1,Math.min(3,v.length));i++){const a=turn(v,i*2,2),b=turn(x,i,1);
  d.push({t:'breakfast',n:`Omelette${a.length+b.length?` with ${say([...a,...b])}`:''}`,i:[['eggs',150],...a.map(k=>[k,Math.min(80,G[k])]),...b.map(k=>[k,k==='cottage'?80:30]),oil],m:10,
   s:[a.length?`Chop the ${join(a.map(name))} and fry in olive oil for 3 to 4 minutes.`:'Heat the olive oil in a pan.','Beat the eggs with a pinch of salt and pour them in. Cook on low heat for 3 minutes.',b.length?`Add the ${name(b[0])}, fold in half and cook for 1 more minute, until the egg is set.`:'Fold in half and cook for 1 more minute, until the egg is set.']})}}put('omelette',[...new Map(d.map(x=>[x.n,x])).values()])}

 {const d=[];if(L.has('bread')){const top=[['avocado','eggs'],['cottage','tomato'],['eggs','spinach'],['peanut','banana'],['tuna','cucumber'],['cottage','strawberry'],['avocado','tomato'],['cheddar','tomato']].filter(a=>a.every(k=>L.has(k))),q={avocado:70,eggs:100,cottage:120,tomato:80,spinach:40,peanut:30,banana:120,tuna:100,cucumber:60,strawberry:80,cheddar:40};
  for(const a of top)d.push({t:'breakfast',n:`Toast with ${say(a).replace(/\begg\b/,'eggs')}`,i:[['bread',80],...a.map(k=>[k,q[k]])],m:a.includes('eggs')?10:5,
   s:['Toast the bread.',a.includes('eggs')?'Boil the eggs for 7 to 10 minutes, peel and slice them.':a.includes('tuna')?'Drain the tuna and mix it with lemon juice and pepper.':'',a[0]==='eggs'?'Put the spinach on the hot toast, then the eggs.':a[0]==='avocado'?`Mash the avocado with salt and lemon juice, spread it, and put the ${name(a[1])} on top.`:`Spread the ${name(a[0])} and put the sliced ${name(a[1])} on top.`]})}put('toast',d)}

 {const d=[];if(L.has('oats')){const f=has(['banana','blueberry','strawberry','apple']),w=has(['milk','yogurt']),x=has(['peanut','almonds','honey']);
  for(let i=0;i<Math.max(1,f.length);i++){const a=turn(f,i,1),b=turn(x,i,1),liq=turn(w,i,1),cold=liq[0]==='yogurt';
   d.push({t:'breakfast',n:`${cold?'Overnight oats':'Oatmeal'}${a.length+b.length?` with ${say([...a,...b])}`:''}`,i:[['oats',60],...(cold?[['yogurt',170]]:liq.length?[['milk',250]]:[]),...a.map(k=>[k,FOOD[k].one||100]),...b.map(k=>[k,k==='honey'?15:20])],m:cold?5:8,
    s:cold?['Mix the oats, the yogurt and half a cup of water in a jar.','Leave it in the fridge overnight, or for at least 4 hours.',a.length+b.length?`Top with the ${join([...a,...b].map(name))}.`:'']:[`Simmer the oats in ${liq.length?'the milk':'a cup of water'} for 5 minutes and stir.`,a.length+b.length?`Top with the ${join([...a,...b].map(name))}.`:'Add a pinch of salt or cinnamon.']})}
  if(L.has('banana')&&L.has('eggs'))d.push({t:'breakfast',n:'Banana oat pancakes',i:[['banana',120],['eggs',100],['oats',50],oil],m:15,s:['Blend the banana, the eggs, the oats and a pinch of salt.','Heat the olive oil on medium-low. Pour small pancakes.','Cook for 2 minutes on each side, until set in the middle.']})}put('oats',d)}

 {const d=[];for(const y of has(['yogurt','cottage'])){const f=has(['blueberry','strawberry','banana','apple']),x=has(['almonds','honey','peanut','oats']);for(let i=0;i<Math.min(2,f.length);i++){const a=turn(f,i+(y==='cottage'?1:0),1),b=turn(x,i,1);
  d.push({t:'snack',n:`${cap(FOOD[y].s)} with ${say([...a,...b])}`,i:[[y,200],...a.map(k=>[k,FOOD[k].one||100]),...b.map(k=>[k,{almonds:20,honey:10,peanut:20,oats:25}[k]])],m:3,s:[`Put the ${name(y)} in a bowl.`,`Add the ${join([...a,...b].map(name))}.`]})}
  const v=has(['cucumber','tomato','pepper']);if(v.length)d.push({t:'snack',n:`${cap(FOOD[y].s)} with ${say(v.slice(0,2))}`,i:[[y,200],...v.slice(0,2).map(k=>[k,80])],m:4,s:[`Chop the ${join(v.slice(0,2).map(name))}.`,`Mix with the ${name(y)}, salt, pepper and dill.`]})}put('cup',[...new Map(d.map(x=>[x.n,x])).values()])}

 {const d=[],f=has(['banana','strawberry','blueberry']),w=has(['milk','yogurt']);if(f.length&&w.length)for(let i=0;i<Math.min(2,f.length);i++){const a=turn(f,i,2),b=turn(has(['peanut','oats','almonds','spinach']),i,1),m=turn(w,i,1);
  d.push({t:'snack',n:`${cap(say([...a,...b]).replace('oats','oat'))} smoothie`,i:[...m.map(k=>[k,k==='milk'?300:200]),...a.map(k=>[k,FOOD[k].one||100]),...b.map(k=>[k,{peanut:20,oats:30,almonds:20,spinach:30}[k]])],m:4,s:[`Put the ${join([...m,...a,...b].map(name))} in a blender${m[0]==='yogurt'?' with half a cup of water':''}.`,'Add a few ice cubes and blend for a minute.']})}put('smoothie',d)}

 {const d=[];for(const [a,b,q,r] of [['apple','peanut',180,25],['apple','cheddar',180,30],['banana','almonds',120,25],['apple','almonds',180,25]])if(L.has(a)&&L.has(b))d.push({t:'snack',n:`${cap(FOOD[a].s)} with ${FOOD[b].s}`,i:[[a,q],[b,r]],m:2,s:[`Slice the ${name(a)} and eat it with the ${name(b)}.`]});
  if(L.has('eggs')){const v=has(['cucumber','tomato','carrot']).slice(0,2);if(v.length)d.push({t:'snack',n:`Boiled eggs with ${say(v)}`,i:[['eggs',100],...v.map(k=>[k,80])],m:12,s:['Boil the eggs for 8 to 10 minutes, cool and peel them.',`Slice the ${join(v.map(name))} and add a pinch of salt.`]})}put('bite',d)}

 {const d=[];for(const c of has(['potato','sweet']))for(const [i,p] of has(['tuna','cottage','beans']).entries()){const x=turn(has(['cheddar','feta']),i,1),v=turn(has(['tomato','cucumber','pepper']),i,1);
  d.push({t:'main',n:`Baked ${FOOD[c].s} with ${p==='beans'?'black beans':FOOD[p].s}${v.length?` and ${FOOD[v[0]].s}`:''}`,i:[[c,G[c]],[p,p==='cottage'?200:G[p]],...v.map(k=>[k,80]),...x.map(g)],m:55,s:[`Heat the oven to 200°C / 400°F. Prick the ${name(c)} with a fork and bake for 45 to 60 minutes, until soft.`,p==='cottage'?'Season the cottage cheese with salt and pepper.':COOK[p],`Cut the ${name(c)} open and fill with the ${join([p,...v].map(name))}${x.length?`. Top with ${name(x[0])}`:''}.`]})}put('baked',d)}

 {const d=[];for(const p of has(['lentils','beans'])){const v=has(['carrot','onion','tomato','spinach','zucchini','mushroom']).slice(0,3);if(v.length>1)d.push({t:'main',n:`${cap(FOOD[p].s)} soup with ${say(v)}`,i:[g(p),...v.map(g),OIL],m:p==='lentils'?35:25,s:[`Chop the ${join(v.map(name))} and fry in olive oil for 5 minutes with garlic and cumin.`,`Add the ${name(p)} and 3 cups of water or stock.`,`Simmer for ${p==='lentils'?'25':'15'} minutes, until soft. Salt to taste.`]})}put('soup',d)}

 // one dish of every kind first, then the second one of every kind, so the top of the list is varied
 const rows=[];for(let k=0;rows.length<out.flat().length;k++)for(const a of out)if(a[k])rows.push(a[k]);
 return rows.map(d=>({...d,s:d.s.filter(Boolean)}))}

export const SIZE={light:.75,regular:1,big:1.35};
// grams for the chosen portion: whole eggs and slices, 5 g steps for the rest
export function portion(d,size){const k=SIZE[size]||1;return d.i.map(([f,q])=>{const o=FOOD[f].one;return[f,f==='oil'?q:o?Math.max(1,Math.round(q*k/o))*o:Math.round(q*k/5)*5]})}
export function sum(items){const t=[0,0,0,0];for(const[f,q]of items)FOOD[f].v.forEach((v,i)=>t[i]+=v*q/100);return{kcal:Math.round(t[0]/5)*5,p:Math.round(t[1]),f:Math.round(t[2]),c:Math.round(t[3])}}
export function amount(f,q,unit){const x=FOOD[f];if(f==='oil')return q===5?'1 tsp':'2 tsp';if(x.one){const n=Math.round(q/x.one);return`${n} ${x.u[n>1?1:0]}`}
 if(unit==='lb'){const o=q/28.35;return`${o<4?Math.round(o*2)/2||.5:Math.round(o)} oz`}return`${q} g`}
