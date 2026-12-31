// The core topics stay familiar. One shared question changes each calendar month.
const monthlyQuestions=[
  'What do you think we take for granted about our life together?',
  'What’s a part of yourself you’d love me to understand better?',
  'What do you miss about when we first started dating?',
  'If our life looked the same in five years, what would you be glad about? What would you wish had changed?',
  'What do you think we do particularly well as a couple?',
  'If neither of us had work tomorrow, how would you want to spend the day?',
  'What’s a tradition you’d love us to start before life gets busier?',
  'Which ordinary part of our life do you think we’ll feel nostalgic for?',
  'What’s a way I’ve changed since we met that you enjoy?',
  'What’s something you’ve been curious about but haven’t had a chance to try?',
  'What would we do more often if we cared less about doing it well?',
  'What would you love to have more time for before the next big change in our lives?',
  'When do you feel most like yourself around me?',
  'What would a perfect slow Sunday together look like these days?',
  'What’s something about falling in love with me that surprised you?',
  'What’s a little luxury that would make our ordinary weeks nicer?',
  'What do you hope we’ll still be doing together at seventy?',
  'Which of our trips would you revisit for a single evening?',
  'What’s something we used to do together that still makes you smile?',
  'If you could borrow one of my habits, which would it be?',
  'What does feeling at home mean to you these days?',
  'What’s one thing you’d want us to do together before having children, if we choose to?',
  'What’s something you’ve learned about love from watching another couple?',
  'What did we find our way through this year that deserves a little credit?',
  'What would you love to let go of to make life simpler?',
  'How would you ask me out if we met today?',
  'What’s a choice we’ve made together that you’re glad we made?',
  'What kind of adventure would you like us to be brave enough to try?',
  'Which parts of our lives would you want to take with us if we moved?',
  'What have we taught each other by accident?',
  'What’s a little ritual from growing up that you’d love to share with me?',
  'When do you find us funniest together?',
  'What would make a very busy season of our lives feel worthwhile?',
  'What’s a small kindness from early in our relationship you still remember?',
  'What does a good balance between ambition and contentment look like to you?',
  'What would you like to thank this year’s version of us for?'
]
let now=new Date()
const dateTitle=date=>date.toLocaleDateString('en-US',{month:'long',year:'numeric'})
let monthLabel=dateTitle(now)
function monthlyPick(date){
  const serial=date.getFullYear()*12+date.getMonth()
  return monthlyQuestions[(serial-2026*12-11+monthlyQuestions.length*100)%monthlyQuestions.length]
}
// Each core question has one job. Hints help answer it without opening a second topic.
const topics={
  appreciate:{
    name:'Appreciation',
    question:'What’s one thing you appreciated about me this month?',
    prompts:['Think of a small gesture or a quality you noticed but haven’t mentioned.']
  },
  talk:{
    name:'Issues to discuss',
    question:'Is there anything between us, big or small, you’d like to talk through?',
    note:'Give each other a turn. Start with one concern and skip any later questions it covers.',
    promptTitle:'Ways to start the conversation',
    prompts:[
      ['If you’re unsure how to bring it up','“I’m not sure how to say this. Could you hear me out for a minute?”'],
      ['If it seems small','“This is a little thing, but I’d rather mention it now than let it build up. It’s about …”'],
      ['If something hurt','“I’m still thinking about … I felt … at the time, and I didn’t know how to say it.”'],
      ['If it keeps happening','“I’ve noticed we keep getting stuck on … What’s it been like for you?”'],
      ['If you’d like a change','“When our plans changed at the last minute, I felt left out. Could we check with each other first next time?”'],
      ['If you’re listening','“It sounds like … was the hardest part. Have I got that right?”']
    ]
  },
  romance:{
    name:'Romance',
    question:'How has the romance between us felt this month?',
    prompts:[
      ['Love languages','Have your love languages been met lately? Think of words of affirmation, quality time, thoughtful gifts, acts of service or physical touch. Which would you like more of right now?'],
      ['Feeling wanted','When did you last feel like I was flirting with you? What catches your attention these days?'],
      ['Time for two','When we’ve had time alone, has it felt like a date or have we mostly talked about practical things?'],
      ['Making an effort','How do you feel about who plans dates, sends the first message or surprises the other?'],
      ['A small gesture','Take turns finishing this thought. “An ordinary day would feel a little more romantic if you …”']
    ]
  },
  intimacy:{
    name:'Physical intimacy',
    question:'How are you feeling about our sex life and everyday affection?',
    note:'Share only what feels comfortable. Either of you can pass.',
    prompts:[
      ['Affection','Are we getting enough kisses, cuddles and touch that can just stay affectionate?'],
      ['Desire & timing','How has your desire been lately? How does the frequency of sex feel to you, given your energy, stress and schedules?'],
      ['Initiating','How do you like me to let you know I’m interested? Can we both say “not tonight” and still feel wanted?'],
      ['Pleasure','What’s felt especially good during sex? Is there something you’d like more of, less of or at a different pace?'],
      ['Curiosity & boundaries','Is there anything you’re curious to explore together, or anything you’d prefer to leave off the table?'],
      ['Afterwards','What do you enjoy after sex, whether that’s talking, cuddling, quiet or some space?']
    ]
  },
  personal:{
    name:'Personal fulfillment',
    question:'How fulfilled do you feel in your life outside work and our relationship?',
    prompts:[
      ['Energy','Which parts of your week leave you feeling most like yourself? What’s been draining you?'],
      ['Friends & family','Who have you been glad to see? Is there someone you’ve missed spending time with on your own?'],
      ['Interests','Have you had time for things you do just because you love them, like music, sport or learning something new?'],
      ['Rest & wellbeing','How have sleep, movement and time to yourself felt this month? What kind of break would actually help?'],
      ['Meaning','What are you proud of that I might not have seen? Is there a part of yourself you’d like to give more attention to?'],
      ['Making room','If you had a few hours to yourself each week, what would you use them for? What could we rearrange to make that possible?']
    ]
  },
  work:{
    name:'Career & ambition',
    question:'How do you feel about your work and where you’re heading?',
    prompts:[
      ['Day to day','Which part of work do you look forward to, and which part follows you home?'],
      ['Progress','What’s gone well that deserves a little celebration? Is there a skill, project or opportunity you’re excited about?'],
      ['Ambition','What does success look like to you right now? Has that changed lately?'],
      ['Trade-offs','How do you feel about the balance between pay, purpose, flexibility, location and time together? Whose plans have had more room lately?'],
      ['Coming up','Are there busy stretches, interviews or decisions on the horizon that we should plan around together?'],
      ['Support','Would it help most if I listened, helped you think through a choice or took something off your plate?']
    ]
  },
  home:{
    name:'Home',
    question:'How is life at home working for each of us?',
    prompts:[
      ['Our space','Where do we feel most at ease at home? Is there a small change that would make it more comfortable for both of us?'],
      ['Sharing the work','Given our schedules this month, has the split of cooking, cleaning, errands and admin felt fair?'],
      ['Keeping track','Who’s been noticing what needs doing, making appointments or remembering supplies? Is there a whole task one of us could take over?'],
      ['Routines','Where do our mornings, evenings or weekends run smoothly? What could we simplify or stop doing?'],
      ['Next month','What needs to happen around the house before the next check-in? Who will take care of it and by when?']
    ]
  },
  money:{
    name:'Finances',
    question:'How do we feel about where we are financially and where we’re heading?',
    prompts:[
      ['Peace of mind','What feels comfortable about money right now? Is there anything either of us has been quietly worrying about?'],
      ['Money in & out','Roughly what came in, what went out and what was left this month? Did anything surprise us, including one-off costs or extra income?'],
      ['What felt worth it','Which spending made our lives better? Where did money go without adding much to either of our lives?'],
      ['Goals & progress','How are our savings, investments or debt repayments tracking against what we want? Are we balancing future plans with enjoying life now?'],
      ['Fairness & independence','Do our contributions feel fair? Can each of us see the big picture and spend some money freely without checking first?'],
      ['Looking ahead','What bills, trips, income changes or bigger purchases are coming up? Is there anything to set aside or decide together before next month?']
    ]
  },
  fun:{
    name:'Fun & adventure',
    question:'What are we doing for fun together next month?',
    prompts:[
      ['Already planned','What’s on the calendar that we’re genuinely excited about? Is there enough space for something spontaneous too?'],
      ['If the calendar is empty','What would be fun for us right now? Each suggest one idea, whether it’s a slow morning, a night out or a day somewhere new.'],
      ['Something different','Is there a class, neighbourhood, show or weekend trip we keep talking about but haven’t tried?'],
      ['Make it happen','Pick a day that works for both of you. Who’s going to make the booking or sort out the details?'],
      ['A busy week','What’s our easy backup if we’re tired or a shift runs late?']
    ]
  },
  next:{
    name:'Needs & support',
    question:'What’s one thing you’d like from me next month?',
    note:'If you’ve already asked for something, use that. Agree on what feels doable and when to try it.',
    prompts:['Try “It would help me if you …” Keeping something that already works counts too.']
  },
  surprise:{
    name:'Question of the month',question:monthlyPick(now)
  }
}
const choices=['personal','work','home','money','fun']
const chapters=[
  {name:'Let’s begin',returningName:'Since last time',ids:['appreciate','talk'],
    exercise:['Listen before replying','Give each other two uninterrupted minutes on the issue. Before responding, summarise what you heard and let your partner correct anything you missed. Then switch.']},
  {name:'Romance & intimacy',ids:['romance','intimacy'],
    exercise:['An invitation','Each finish “I love it when you …” and “I’d be curious to try …” If something appeals to both of you, talk about when it might feel right. It’s fine to leave it as an idea.']},
  {name:'Life together',ids:choices,
    exercise:['See the trade-off','Take one decision you’ve just discussed. Each say what you’d most like to protect and where you could be flexible. Look for an option you can both live with.']},
  {name:'Next month',ids:['next','surprise'],
    exercise:['Plan for a busy week','If work or life gets in the way, agree on a smaller version of what you just chose that would still mean something to you both.']}
]
const modes={
  quick:{name:'Quick',title:'Quick check-in',time:'10–15 min',intro:'Start with one appreciation each, then take turns raising any concerns. Skip questions you’ve already answered.'},
  monthly:{name:'Monthly',title:'Monthly review',time:'20–30 min',intro:'Take turns answering. Move past anything you’ve covered. Spend longer on the topics that matter to you this month.'},
  deep:{name:'Deep',title:'Deep discussion',time:'45–60 min',intro:'Choose any of the four optional exercises for a longer conversation. You can spend the rest of the time on one topic.'}
}
const quickIds=['appreciate','talk','next']
