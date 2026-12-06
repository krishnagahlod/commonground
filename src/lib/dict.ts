// Dictionaries used by the CV extractor and the ranker. Matching is by alias, so
// "Indian Institute of Technology, Bombay", "IITB" and "IIT Bombay" all mean one school.

const IIT_CITIES = ['Bombay', 'Delhi', 'Madras', 'Kanpur', 'Kharagpur', 'Roorkee', 'Guwahati', 'Hyderabad', 'BHU', 'Indore', 'Gandhinagar', 'Ropar', 'Patna', 'Mandi', 'Jodhpur', 'Dhanbad', 'Tirupati', 'Palakkad', 'Bhilai', 'Goa', 'Jammu', 'Dharwad', 'Bhubaneswar']
const IIT_SHORT: Record<string, string> = { B: 'Bombay', D: 'Delhi', M: 'Madras', K: 'Kanpur', KGP: 'Kharagpur', R: 'Roorkee', G: 'Guwahati', H: 'Hyderabad' }

export const SCHOOLS: [canonical: string, pattern: RegExp][] = [
  ...IIT_CITIES.map((c): [string, RegExp] => [`IIT ${c}`, new RegExp(`\\b(IIT[\\s-]*${c}|Indian Institute of Technology[\\s,(-]*${c})\\b`, 'i')]),
  ...Object.entries(IIT_SHORT).map(([s, c]): [string, RegExp] => [`IIT ${c}`, new RegExp(`\\bIIT[-\\s]?${s}\\b`)]),
  ['IIT Bombay', /\bIIT ?Bombay|IITB\b/i],
  ['IIT (ISM) Dhanbad', /\bISM Dhanbad\b/i],
  ['BITS Pilani', /\bBITS\b|Birla Institute of Technology and Science/],
  ['IISc Bangalore', /\bIISc\b|Indian Institute of Science/i],
  ['IIIT Hyderabad', /\bIIIT[\s-]*(Hyderabad|H)\b|International Institute of Information Technology,? Hyderabad/i],
  ['IIIT Delhi', /\bIIIT[\s-]*(Delhi|D)\b|Indraprastha Institute of Information Technology/i],
  ['IIIT Bangalore', /\bIIIT[\s-]*(Bangalore|B)\b/i],
  ['IIM Ahmedabad', /\bIIM[\s-]*(Ahmedabad|A)\b|Indian Institute of Management,? Ahmedabad/i],
  ['IIM Bangalore', /\bIIM[\s-]*(Bangalore|B)\b|Indian Institute of Management,? Bangalore/i],
  ['IIM Calcutta', /\bIIM[\s-]*(Calcutta|C)\b|Indian Institute of Management,? Calcutta/i],
  ['ISB Hyderabad', /\bISB\b|Indian School of Business/],
  ['NIT Trichy', /\bNIT[\s-]*(Trichy|Tiruchirappalli)\b/i],
  ['NIT Surathkal', /\bNIT[\s-]*(Surathkal|K)\b|NITK\b/i],
  ['NIT Warangal', /\bNIT[\s-]*Warangal\b/i],
  ['Delhi Technological University', /\bDTU\b|Delhi Technological University|Delhi College of Engineering/i],
  ['NSUT Delhi', /\bNSUT\b|NSIT\b|Netaji Subhas/i],
  ['VIT Vellore', /\bVIT\b|Vellore Institute of Technology/i],
  ['Manipal Institute of Technology', /Manipal/i],
  ['Stanford University', /Stanford/i],
  ['Harvard University', /Harvard/i],
  ['MIT', /Massachusetts Institute of Technology|\bMIT\b(?![\s-]*(Manipal|Pune))/],
  ['Carnegie Mellon University', /Carnegie Mellon|\bCMU\b/i],
  ['UC Berkeley', /Berkeley/i],
  ['Wharton School', /Wharton/i],
  ['University of Pennsylvania', /University of Pennsylvania|UPenn/i],
  ['Columbia University', /Columbia University/i],
  ['INSEAD', /INSEAD/i],
  ['London School of Economics', /London School of Economics|\bLSE\b/],
]

/** Canonical school name, or the input trimmed if no alias matches. */
export function canonSchool(s: string): string {
  for (const [name, re] of SCHOOLS) if (re.test(s)) return name
  return s.trim()
}

export const isIIT = (s: string) => /^IIT /.test(canonSchool(s))

export const SKILLS: [canonical: string, pattern: RegExp][] = [
  ['React', /\bReact(\.js|JS)?\b(?! Native)/i],
  ['React Native', /\bReact Native\b/i],
  ['Next.js', /\bNext(\.js|JS)\b/i],
  ['Vue', /\bVue(\.js)?\b/i],
  ['Angular', /\bAngular\b/i],
  ['TypeScript', /\bTypeScript\b|\bTS\b/],
  ['JavaScript', /\bJavaScript\b|\bJS\b|\bES6\b/],
  ['Node.js', /\bNode(\.js|JS)?\b/i],
  ['Python', /\bPython\b/i],
  ['FastAPI', /\bFastAPI\b/i],
  ['Django', /\bDjango\b/i],
  ['Flask', /\bFlask\b/i],
  ['Go', /\bGolang\b|\bGo\b(?= |,|\/|$)(?!\s+(to|through|ahead|beyond))/],
  ['Rust', /\bRust\b/],
  ['Java', /\bJava\b(?!Script)/],
  ['Kotlin', /\bKotlin\b/i],
  ['Swift', /\bSwift\b/],
  ['C++', /\bC\+\+/],
  ['Ruby', /\bRuby\b|\bRails\b/],
  ['PHP', /\bPHP\b/],
  ['Elixir', /\bElixir\b/],
  ['Haskell', /\bHaskell\b/i],
  ['Flutter', /\bFlutter\b|\bDart\b/i],
  ['Tailwind CSS', /\bTailwind\b/i],
  ['PostgreSQL', /\bPostgre(SQL|s)\b/i],
  ['MySQL', /\bMySQL\b/i],
  ['MongoDB', /\bMongo(DB)?\b/i],
  ['Redis', /\bRedis\b/i],
  ['Kafka', /\bKafka\b/i],
  ['Supabase', /\bSupabase\b/i],
  ['Firebase', /\bFirebase\b/i],
  ['GraphQL', /\bGraphQL\b/i],
  ['SQL', /\bSQL\b/],
  ['Docker', /\bDocker\b/i],
  ['Kubernetes', /\bKubernetes\b|\bK8s\b/i],
  ['AWS', /\bAWS\b|Amazon Web Services/i],
  ['GCP', /\bGCP\b|Google Cloud/i],
  ['Azure', /\bAzure\b/i],
  ['PyTorch', /\bPyTorch\b/i],
  ['TensorFlow', /\bTensorFlow\b/i],
  ['LLMs', /\bLLMs?\b|large language model|\bGPT\b|\bGenAI\b|generative AI/i],
  ['RAG', /\bRAG\b|retrieval[- ]augmented/i],
  ['LangChain', /\bLangChain\b/i],
  ['Machine Learning', /\bmachine learning\b|\bML\b/i],
  ['Deep Learning', /\bdeep learning\b/i],
  ['NLP', /\bNLP\b|natural language processing/i],
  ['Computer Vision', /computer vision|\bOpenCV\b/i],
  ['Speech AI', /speech recognition|\bASR\b|\bTTS\b|text[- ]to[- ]speech|voice AI/i],
  ['Data Analysis', /\bdata analy(sis|tics)\b|\bPandas\b|\bNumPy\b/i],
  ['n8n', /\bn8n\b/i],
  ['Automation', /\bautomation\b|\bZapier\b|\bn8n\b/i],
  ['Figma', /\bFigma\b/i],
  ['Product Management', /product manage(r|ment)|\bPRD\b/i],
  ['Growth', /\bgrowth (marketing|hacking)\b|\bSEO\b/i],
  ['Open Source', /open[- ]source/i],
]

/** Sectors the DB uses, with the words that signal an interest in them. */
export const SECTORS: [sector: string, pattern: RegExp][] = [
  ['AI', /\bAI\b|artificial intelligence|machine learning|\bLLM|GenAI|generative/i],
  ['Dev tools', /developer tool|dev ?tools|\bAPI(s)?\b|\bSDK\b|open[- ]source|devops|infrastructure/i],
  ['SaaS', /\bSaaS\b|\bB2B\b|enterprise software/i],
  ['Fintech', /fintech|payments?|finance|banking|trading|investing|\bUPI\b/i],
  ['Consumer', /consumer|\bB2C\b|social|creator|community/i],
  ['Edtech', /edtech|education|learning|students?|exam|teaching|course/i],
  ['Careers & HR', /hiring|recruit|career|internship|interview|resume|jobs?\b|talent|\bHR\b/i],
  ['Health', /health|medical|fitness|wellness|clinic/i],
  ['Commerce', /e-?commerce|retail|quick commerce|D2C|marketplace|logistics/i],
  ['Climate', /climate|\bEV\b|energy|sustainab/i],
  ['Deeptech', /deep ?tech|drones?|robotics|hardware|semiconductor|space/i],
  ['Media', /media|audio|podcast|video|content|entertainment/i],
]

export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Pune', 'Hyderabad', 'Chennai', 'Remote']
export const STAGES = ['Seed', 'Series A', 'Series B', 'Series C+', 'Bootstrapped', 'Public']

export function canonCity(c: string | null): string | null {
  if (!c) return null
  if (/bangalore|bengaluru/i.test(c)) return 'Bengaluru'
  if (/gurgaon|gurugram|noida|delhi|ncr/i.test(c)) return 'Delhi NCR'
  if (/mumbai|bombay|thane|navi mumbai/i.test(c)) return 'Mumbai'
  for (const k of CITIES) if (c.toLowerCase().includes(k.toLowerCase())) return k
  return c
}

/** Loose token match used when comparing skills/tags/expertise ("LLM apps" ~ "LLMs"). */
export const norm = (s: string) => s.toLowerCase().replace(/\.js$|\s*\(.*\)$/, '').replace(/[^a-z0-9+#]/g, '')

export function canonSkill(s: string): string {
  for (const [name, re] of SKILLS) if (re.test(s)) return name
  return s.trim()
}
