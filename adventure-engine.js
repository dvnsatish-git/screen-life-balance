export const activities=[
["Move and play",5,"Any","Any","Dance break","Invent three dance moves."],
["Move and play",15,"Friends","Any","Play tag","Agree on safe boundaries."],
["Move and play",15,"Just me","Any","Basketball practice","Practice dribbling in a safe space."],
["Move and play",15,"Family","Any","Family movement game","Take turns choosing movements."],
["Create",5,"Any","Any","Sketch a mascot","Use pencil and paper."],
["Create",15,"Any","Any","Paper crafts","Fold a paper animal."],
["Create",30,"Family","Winter","Bake cookies","Ask an adult to help."],
["Create",15,"Family","Summer","Make lemonade","Ask an adult to help."],
["Create",15,"Any","Spring","Draw flowers","Sketch flowers you see or remember."],
["Learn",5,"Any","Any","Read a few pages","Choose a favorite book."],
["Learn",15,"Any","Any","Write a story","Invent a character and adventure."],
["Learn",30,"Any","Any","Robotics design","Sketch a robot and label its parts."],
["Learn",30,"Family","Spring","Gardening","Plant seeds with adult help."],
["Relax",5,"Any","Any","Quiet stretch","Stretch gently."],
["Relax",15,"Any","Any","Read a book","Find a comfortable spot."],
["Relax",30,"Any","Any","Puzzle time","Work on a puzzle."],
["Move and play",15,"Any","Fall","Leaf adventure","Explore fallen leaves in a safe place."],
["Relax",15,"Family","Winter","Make hot cocoa","Ask an adult to help."],
["Create",30,"Any","Any","Design a fusion creature","Combine two imaginary characters."]
];
export function recommend({mood,time,group,season,likes={},community=[],weather=null}){
const outdoor=new Set(["Play tag","Basketball practice","Gardening","Leaf adventure"]);const eligible=a=>(!weather?.indoor||!outdoor.has(a[4]))&&a[1]<=time&&(a[2]==="Any"||a[2]===group)&&(a[3]==="Any"||a[3]===season);
const pool=activities.filter(eligible);
const score=a=>(a[0]===mood?8:0)+(a[3]===season?3:0)+(likes[a[4]]||0);
pool.sort((a,b)=>score(b)-score(a));
const personal=pool[0];
const shared=community.filter(eligible).sort((a,b)=>score(b)-score(a)).find(a=>a[4]!==personal?.[4]);
const other=pool.find(a=>a[4]!==personal?.[4]&&a[4]!==shared?.[4]);
const third=pool.find(a=>![personal?.[4],shared?.[4],other?.[4]].includes(a[4]));
return [personal,shared||other,shared?other:third].filter(Boolean);
}
