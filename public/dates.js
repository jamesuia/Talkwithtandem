// Each category is shuffled independently. No history leaves this page.
const dates={
  'After work':[
    'On the way home, each pick up a small treat the other person would like. Swap them after dinner.',
    'After a long shift, get under a blanket and take turns playing a song you loved at eighteen. Tell the story that goes with it.',
    'Clear a corner of the living room for one salsa song. Take turns teaching each other a move.',
    'Walk around the block with a hot drink. Each spot something you’ve walked past a hundred times without noticing.',
    'Make breakfast for dinner and eat it in your comfiest clothes. Whoever finishes cooking gets first pick of the music.',
    'Set a twenty-minute café date at your own kitchen table. Put the phones in another room and split a pastry.',
    'Pick three photos from your camera roll that the other person hasn’t seen. Tell each other why you kept them.',
    'Meet outside your building as if you’re arriving for a first date. Go for one drink or a scoop of ice cream.',
    'Each draw the other person without looking down at the paper. Sign and exchange your portraits.',
    'Walk to the nearest place with a view of the sky. Stay for the first few minutes after sunset, then head home together.',
    'Make a tiny tasting flight from three things in your fridge. Each invent an absurdly fancy name for your favourite.',
    'Sit at the piano or put on a favourite instrumental piece. Each describe the film scene you imagine it belongs to.'
  ],
  'At home':[
    'Pick a country you’d love to visit. Cook one dish together and plan the first morning of that trip.',
    'Each choose a childhood snack and tell the stories behind it over tea.',
    'Spread a blanket on the floor, bring out the good plates and have an indoor picnic by candlelight.',
    'Make a two-course dinner. One person picks the main and the other surprises them with dessert.',
    'Recreate a favourite moment from Italy with a simple supper and photographs from that trip.',
    'Have a living-room concert. One person plays a piece on the piano or picks a recording. The other makes the programme and serves drinks at the interval.',
    'Try making two versions of a favourite cocktail or mocktail. Name the winner after an inside joke.',
    'Cook something from each of your families in the same meal. Compare the kitchen rules you grew up with.',
    'Turn the living room into a miniature cinema. Make tickets, put out popcorn and watch a film you’ve both been meaning to see.',
    'Swap hobbies for half an hour. Each teach the other a beginner’s version of something you love doing alone.',
    'Write a postcard to each other from an imaginary holiday ten years from now. Read them aloud over dessert.',
    'Each find a recipe using an ingredient already in the cupboard. Combine the best parts and see what happens.'
  ],
  'Around NYC':[
    'Take a sunset walk along the LIC waterfront. Each snap one photo you’d put on a postcard.',
    'Pick a subway stop you usually pass. Get off together and look for dessert within a ten-minute walk.',
    'Take the ferry for the view. Pick a stop together and leave time for a slow walk before heading back.',
    'Try a café neither of you has visited. Each sketch the other on a napkin in sixty seconds.',
    'Find a bookshop and choose a book for each other to browse. Read the opening lines over coffee.',
    'Take a walk in Central Park with a picnic. Each choose a different path for one half of the walk.',
    'Plan a dumpling crawl in Queens. Share one small order at each stop and agree on your favourite.',
    'Visit a gallery and separately choose one piece you’d hang at home. Try to guess each other’s picks.',
    'Walk across a bridge together in daylight. Choose a spot on the other side for a shared lunch.',
    'Visit a market with a small shared budget. Pick one unfamiliar ingredient each and build dinner around them.',
    'Spend an afternoon on Roosevelt Island. Take a short walk by the water and have a snack with a skyline view.',
    'Look for live jazz on a night you’re both free. Dress for the occasion, even if you only stay for one set.'
  ],
  'Try something new':[
    'Book a beginner dance class in a style neither of you knows. Choose one move to bring home.',
    'Take a half-day train trip. One person chooses the destination and the other plans lunch.',
    'Go to a museum you’ve never visited. Each pick one object and invent a story for it before reading its label.',
    'Explore a neighbourhood neither of you knows. Take turns choosing which street to follow.',
    'Try making fresh pasta or dumplings together from scratch. Give each other points for the most unusual shape.',
    'Make a tiny travel film of an ordinary Saturday. Film five seconds each of breakfast, the journey, a view and each other.',
    'Learn three phrases from the language of a place you’d love to visit. Use them during a themed dinner.',
    'Give each other a ten-dollar challenge. Find something that reminds you of the other person, then explain why.',
    'Take a pottery or printmaking class together. Make something for each other to keep at home.',
    'Plan a sunrise breakfast somewhere with a view. Pack the night before and decide who’s in charge of coffee.',
    'Pick an easy day hike together. Each bring one surprise snack to share at the halfway point.',
    'Choose a sport neither of you usually follows. Learn the rules together and find a game to watch.'
  ]
}
let dateFilter='Any', pool=[], past=[], datePosition=-1
function resetDates(){
  pool=[];past=[];datePosition=-1
}
function dateBox(){
  return `<div class="dateHead">${star}<h3>Make a date of it</h3></div>
  <div class="datePick"><label class="sr" for="vibe">Choose a date style</label><div class="select">
  <select id="vibe" onchange="changeVibe(this.value)">
  ${['Any',...Object.keys(dates)].map(x=>`<option value="${x}" ${x===dateFilter?'selected':''}>${x==='Any'?'Surprise us':x}</option>`).join('')}</select>
  ${icon('M6 9l6 6 6-6',16)}</div>
  <button class="primary" onclick="drawDate()" id="draw">Pick a date idea</button></div>
  <div id="suggestion" aria-live="polite"></div><button id="previous" onclick="showDate(--datePosition)" hidden>Previous idea</button>`
}
function changeVibe(v){
  dateFilter=v
  resetDates()
  drawDate()
}
function drawDate(){
  if(datePosition===past.length-1){
    if(!pool.length){
      pool=dateFilter==='Any'?Object.values(dates).flat():dates[dateFilter].slice()
      for(let i=pool.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[pool[i],pool[j]]=[pool[j],pool[i]]
      }
      if(pool.at(-1)===past.at(-1))pool.reverse()
    }
    past.push(pool.pop())
  }
  showDate(++datePosition)
}
function showDate(i){
  document.querySelector('#suggestion').textContent=past[i]
  document.querySelector('#previous').hidden=i<1
  document.querySelector('#draw').textContent='Another idea'
}
