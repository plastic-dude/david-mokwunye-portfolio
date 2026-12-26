// The 25 natural questions a recruiter or visitor asks first: node tools/test-mind25.mjs
import { load, ask } from '../js/mind.js';
await load();
const JD = `Full-stack Developer (Remote, Africa)
Requirements:
- 2+ years building web apps with TypeScript and React
- Experience with Node.js and PostgreSQL
- Has shipped products used by real customers
- Experience integrating LLM APIs
- Docker experience is a plus
- Good written English`;
export const Q25 = ['Who is David?', 'who are you', 'tell me about him', 'tell me about yourself', 'what does he do', 'about', 'summary', 'why should I hire him?', "what's he best at?",
 'what are his skills?', 'does he make games?', 'what AI stuff has he built?', 'what products has he shipped?', 'how can I contact him?', 'is he available for hire?', 'is he from Nigeria?', "what's his tech stack?", 'how much experience does he have?', 'where does he study?', "what's his best project?", 'what are his weaknesses?', 'is he available for a full-time job?', 'does he know React?', 'can he do backend?', JD];
for (const q of (process.argv[2] ? [process.argv[2]] : Q25)) {
  const a = ask(q);
  console.log('\nQ:', q.split('\n')[0], '[' + a.kind + ']');
  console.log('  ' + a.lead); a.body.forEach(b => console.log('  · ' + b));
  if (a.cardsLead) console.log('  ▣ ' + a.cardsLead.name);
  a.cards.forEach(c => console.log('  ▢ ' + c.name + ' — ' + c.quote.slice(0, 80)));
  if (a.match) a.match.rows.forEach(r => console.log(`   ${r.status} ${r.req.slice(0, 50)} → ${r.say.slice(0, 100)}`));
}
