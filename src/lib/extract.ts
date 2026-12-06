import type { Profile } from '../types'
import { SCHOOLS, SKILLS, SECTORS, CITIES, canonCity } from './dict'

/**
 * Pull text out of a PDF in the browser, one CV line per output line. pdf.js returns positioned text
 * runs; we group runs that share a baseline into a line (the approach open-resume uses), and split a
 * line where there is a wide horizontal gap, so a two-column CV's headings stay on lines of their own.
 * pdf.js is loaded only when a CV is uploaded.
 */
export async function pdfToText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const runs = (await (await doc.getPage(i)).getTextContent()).items.flatMap((it) =>
      'str' in it && it.str.trim() ? [{ s: it.str, x: it.transform[4] as number, y: it.transform[5] as number, w: it.width }] : [],
    )
    pages.push(runsToLines(runs).join('\n'))
  }
  return pages.join('\n')
}

type Run = { s: string; x: number; y: number; w: number }

/** Group positioned runs into lines: same baseline (±2pt) is one line; a gap over 40pt starts a new segment. */
export function runsToLines(runs: Run[]): string[] {
  const rows: Run[][] = []
  for (const r of [...runs].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find((rw) => Math.abs(rw[0].y - r.y) <= 2)
    if (row) row.push(r)
    else rows.push([r])
  }
  return rows.flatMap((row) => {
    const segs: string[] = []
    let end = -Infinity
    for (const r of row.sort((a, b) => a.x - b.x)) {
      if (!segs.length || r.x - end > 40) segs.push(r.s.trim())
      else segs[segs.length - 1] += (r.x - end > 1 ? ' ' : '') + r.s.trim()
      end = r.x + r.w
    }
    return segs.filter(Boolean)
  })
}

type Section = 'top' | 'education' | 'experience' | 'projects' | 'skills' | 'other'
const HEADINGS: [Section, RegExp][] = [
  ['education', /^(education|academics?|academic (details|background|qualifications?)|qualifications?|scholastic)/i],
  ['experience', /^((work|professional|industry|relevant) )?(experience|internships?|employment|work history)/i],
  ['projects', /^((key|academic|personal|technical) )?projects?/i],
  ['skills', /^((technical|key|core) )?(skills|technologies|tech stack|tools)/i],
  ['other', /^(achievements|awards|honou?rs|positions? of responsibility|extra[- ]?curricular|publications|certifications?|courses?|interests|hobbies|languages|summary|objective|profile|about)/i],
]

/** Split CV text into sections by its headings: short lines that start with a known heading word, or short ALL-CAPS lines. */
export function cvSections(text: string): Partial<Record<Section, string>> {
  const out: Partial<Record<Section, string[]>> = {}
  let cur: Section = 'top'
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const words = line.replace(/[\s:|•–—-]+$/, '')
    const short = words.split(/\s+/).length <= 4 && words.length <= 40
    const hit = short ? HEADINGS.find(([, re]) => re.test(words)) : undefined
    if (hit) cur = hit[0]
    else if (short && /^[A-Z][A-Z &/]{3,}$/.test(words)) cur = 'other' // an unknown ALL-CAPS heading ends the previous section
    else (out[cur] ??= []).push(line)
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join('\n')]))
}

const uniq = (xs: string[]) => [...new Set(xs)]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Rule-based extraction: fast, free, explainable, and every fact is shown back to the
 * user to edit. `knownCompanies` comes from the database, so the companies we can
 * actually match on are the ones we look for.
 */
export function extractProfile(text: string, knownCompanies: string[]): Partial<Profile> {
  const t = text.replace(/\s+/g, ' ')
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  // Schools are read only from Education and employers only from Experience, so a project "for IIT Delhi
  // students" or a "Razorpay API integration" is not taken as your school or employer. With no such
  // section, or nothing found in it, we fall back to the whole text.
  const sec = cvSections(text)
  const within = (part: string | undefined, find: (s: string) => string[]) => {
    const scoped = part ? find(part.replace(/\s+/g, ' ')) : []
    return scoped.length ? scoped : find(t)
  }

  const schools = within(sec.education, (x) => uniq(SCHOOLS.filter(([, re]) => re.test(x)).map(([name]) => name)))
  const skills = uniq(SKILLS.filter(([, re]) => re.test(t)).map(([name]) => name))
  const interests = SECTORS.map(([s, re]) => [s, (t.match(new RegExp(re.source, re.flags + 'g')) ?? []).length] as const)
    .filter(([, n]) => n >= 2) // one mention is noise, two is a theme
    .sort((a, b) => b[1] - a[1])
    .map(([s]) => s)
  const companies = within(sec.experience, (x) => uniq(knownCompanies.filter((c) => c.length > 2 && new RegExp(`\\b${escape(c)}\\b`, c.length <= 4 ? '' : 'i').test(x))))
  const cities = uniq(CITIES.filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(t)).map((c) => canonCity(c)!))
  // Graduation year: the latest year in Education (the end of "2023 – 2027", or "Expected 2027"), else anywhere.
  const yearText = sec.education && /\b20[1-3]\d\b/.test(sec.education) ? sec.education : t
  const years = [...yearText.matchAll(/\b(20[1-3]\d)\b/g)].map((m) => +m[1]).filter((y) => y <= new Date().getFullYear() + 5)
  const email = t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? ''
  const link = t.match(/https?:\/\/[^\s)]+|(?:github\.com|linkedin\.com\/in)\/[\w-]+/i)?.[0] ?? ''
  // The name is nearly always the first short line of a CV that is not a contact line.
  const name = lines.find((l) => l.length < 40 && /^[A-Za-z][A-Za-z .'-]+$/.test(l) && l.split(' ').length <= 4 && !HEADINGS.some(([, re]) => re.test(l))) ?? ''

  return {
    name,
    email,
    link,
    schools,
    gradYear: years.length ? String(Math.max(...years.filter((y) => y >= 2015))) : '',
    companies,
    skills,
    interests,
    cities,
  }
}
