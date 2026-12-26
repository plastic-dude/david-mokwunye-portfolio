// Asks the alien a set of questions in Node and prints the answers: node tools/test-mind.mjs
import { load, ask } from '../js/mind.js';
await load();
const JD = `Senior Game Developer (Remote)
About the role: we're building a cross-platform multiplayer brawler.
Requirements:
- 3+ years of experience with JavaScript or TypeScript
- Strong experience with three.js or WebGL rendering
- Built real-time multiplayer netcode (rollback or client prediction)
- Comfortable with Node.js backends and Redis
- Experience with Kubernetes and AWS
- Familiarity with Unity is a plus
- Excellent communication skills
- BSc in Computer Science or equivalent
We offer competitive salary and equity.`;
const Q = process.argv[2] ? [process.argv[2]] : ['can he build multiplayer?', "what's his best AI work?", 'does he know python', 'what is goliath', 'Has he used Kubernetes?', 'how do I hire him', 'where is he based', 'how many repos does he have', 'tell me about monkey post', 'can he do cryptography', 'what is the meaning of life', 'are you chatgpt', 'who is alienus', 'fight me', 'hello', 'stich and scale?', 'is his code open source', 'can he make films', JD];
for (const q of Q) {
  const a = ask(q);
  console.log('\n\x1b[36mQ:', q.split('\n')[0], '\x1b[0m [' + a.kind + ']');
  console.log('  ' + a.lead); a.body.forEach(b => console.log('  · ' + b));
  if (a.cardsLead) console.log('  ▣ ' + a.cardsLead.name);
  a.cards.forEach(c => console.log('  ▢ ' + c.name + ' — ' + c.quote.slice(0, 90)));
  if (a.match) a.match.rows.forEach(r => console.log(`   ${({ strong: '●', partial: '◐', none: '○', note: '·' })[r.status]} ${r.req.slice(0, 60)} → ${r.say.slice(0, 110)}`));
}
