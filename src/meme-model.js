// Local character n-gram nearest-neighbor classifier. The order matches public/mascots.
// Each class has example names, including common ticker spellings and emoji.
const examples=[
 'dog doge puppy pup canine inu shiba shib hound woof bark bonk corgi doggo wif floki husky retriever 🐕 🐶',
 'cat meow kitty kitten feline gato purr mao neko nyan tabby pussycat michi 🐈 🐱 😹',
 'frog toad pepe pepecoin ribbit tadpole froggy amphibian croak 🐸',
 'ape monkey gorilla chimp orangutan baboon kong primate monke harambe 🐒 🦍',
 'bull bullish ox bison taurus buffalo horns cattle cow toro 🐂 🐮',
 'bear teddy grizzly brownie bearish panda cub 🐻',
 'penguin pengu pudgy antarctica waddle pingu tux 🐧',
 'duck ducky quack goose gosling duckling mallard 🦆',
 'alien ufo martian mars space invader galaxy galactic cosmic nebula orbit saturn 👽 🛸',
 'robot robo bot ai agi android cyborg crypto synth gpt chip circuit code byte tech digital machine 🤖',
 'astronaut astro explorer spaceman cosmonaut helmet stellar star spacewalk nasa 🧑‍🚀',
 'skull bone bones pirate spooky skeleton dead doom grim gothic death reaper 💀 ☠',
 'whale dolphin ocean sea aqua splash orca aquatic water waves moby 🐳 🐋',
 'dragon draco hydra wyvern phoenix beast firebreather drake long 🐲 🐉',
 'tiger lion leo roar jungle tigris panther leopard wildcat 🦁 🐯',
 'ghost boo phantom spirit ghoul poltergeist casper invisible spectre soul 👻',
 'moon lunar luna eclipse moonshot moonlight crescent satellite night midnight 🌙 🌕',
 'rocket speed launch blast boom pump liftoff lift turbo jet missile fuel zoom fast 🚀',
 'sun sunshine sunny solar dawn sunrise sol solana summer sunset ray shine ☀ 🌞',
 'dinosaur dino rex trex raptor lizard jurassic reptile crocodile croc gator 🦖 🦕',
 'chili chilli pepper jalapeno hot spicy burn lava flame fire inferno blazing heat 🔥 🌶',
 'burger hamburger cheeseburger cheese food snack pizza fries bacon sandwich bread 🍔',
 'banana fruit plantain nanas yellow tropical mango pineapple bananas 🍌',
 'mushroom fungi cap shroom trippy magic spore toadstool mush 🍄',
 'shark jaws bite predator fish fin reef hammerhead megalodon 🦈',
 'pig piggy boar hog oink piglet pink savings bank pork 🐷',
 'eagle hawk bird falcon freedom wings fly bald feather america 🦅',
 'fox foxy kitsune foxes clever redfox vixen fennec 🦊',
 'wizard magic mage witch merlin spell fantasy magic sorcerer sage potion genie 🧙',
 'samurai ninja ronin warrior katana shogun knight katana blade sword fighter mask japan armor shield 🥷',
 'ice icy frozen chill cold snow winter frosty brrr cube arctic freeze glacier diamond 💎 🧊 ❄',
 'coin gold golden money rich king crown cash millionaire treasure dollar billionaire fortune bitcoin btc gains profit treasure 💰 🪙 👑'
]
export const mascots=['Doge','Cat','Frog','Ape','Bull','Bear','Penguin','Duck','Alien','Robot','Astronaut','Skull','Whale','Dragon','Tiger','Ghost','Moon','Rocket','Sun','Dino','Pepper','Burger','Banana','Mushroom','Shark','Pig','Eagle','Fox','Wizard','Samurai','Ice','Gold']
export function seedOf(text){
 let n=2166136261
 for(const ch of text.normalize('NFKC').toLowerCase())n=Math.imul(n^ch.codePointAt(0),16777619)
 return n>>>0
}
export function random(seed){
 return ()=>{seed=(seed+0x6d2b79f5)>>>0;let z=Math.imul(seed^(seed>>>15),1|seed);z^=z+Math.imul(z^(z>>>7),61|z);return ((z^(z>>>14))>>>0)/4294967296}
}
function grams(w){
 const s='^'+w+'$',result=new Set()
 for(let i=0;i<s.length-1;i++){
 result.add(s.slice(i,i+2))
 if(i+3<=s.length)result.add(s.slice(i,i+3))
 }
 return result
}
const training=examples.flatMap((s,id)=>s.split(' ').map(word=>({id,word,features:grams(word)})))
function cosine(a,b){
 let count=0
 for(const g of a)if(b.has(g))count++
 return count/Math.sqrt(a.size*b.size)
}
export function predict(input){
 const normalized=input.trim().normalize('NFKC').replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').toLowerCase()
 const tokens=normalized.match(/[\p{L}\p{N}]+|\p{Extended_Pictographic}/gu)||[]
 const scores=new Map()
 for(const token of tokens){
 const bag=grams(token)
 const exact=training.filter(t=>t.word===token)
 const inside=training.filter(t=>t.word.length>=3&&token.includes(t.word))
 const neighbors=exact.length?exact:inside.length?inside:training
 for(const {id,word,features} of neighbors){
 const score=exact.length?1:inside.length?0.8+word.length/100:cosine(bag,features)
 if(score<.57)continue
 // Prefer a character over a supporting motif, e.g. Moon Dog and Rocket Cat.
 const weight=[16,17,18,20,30,31].includes(id)?0.68:id===9?0.94:1
 scores.set(id,Math.max(scores.get(id)||0,weight*score))
 }
 }
 return [...scores].sort((a,b)=>b[1]-a[1]).map(entry=>entry[0])
}
export function designs(input,variation=0){
 const ids=predict(input),seed=seedOf(input+'#'+variation),rand=random(seed)
 const fallback=Array.from({length:mascots.length},(_,i)=>i).filter(id=>!ids.includes(id))
 for(let i=fallback.length-1;i>0;i--){const k=Math.floor(rand()*(i+1));[fallback[k],fallback[i]]=[fallback[i],fallback[k]]}
 const lead=ids[0]??fallback[0]
 const colors=[0,1,2,3,4,5,6,7]
 const tone=/blue|base|water|ocean|ice/i.test(input)?0:/hot|fire|red|burn/i.test(input)?1:/mint|green|frog/i.test(input)?2:/pink|rose/i.test(input)?3:/gold|sun|yellow|honey/i.test(input)?4:Math.floor(rand()*colors.length)
 const cast=ids.length?[lead,lead,ids[1]??lead,lead]:fallback.slice(0,4)
 return cast.map((id,i)=>{
 const pick=i===0?(tone+variation)%colors.length:Math.floor(rand()*colors.length)
 const color=colors.splice(pick,1)[0]
 return {id,color,seed:Math.floor(rand()*4294967296),style:(i+variation)%4,motif:i===3?undefined:ids.find(v=>v!==id)}
 })
}
