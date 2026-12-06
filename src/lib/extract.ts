import type { Profile } from '../types'
import { SCHOOLS, SKILLS, SECTORS, CITIES, canonCity } from './dict'

/** Pull plain text out of a PDF, in the browser. pdf.js is loaded only when a CV is uploaded. */
export async function pdfToText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent()
    // Rebuild lines: pdf.js gives text runs; hasEOL marks line ends.
    pages.push(content.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join(''))
  }
  return pages.join('\n')
}

const uniq = (xs: string[]) => [...new Set(xs)]

/**
 * Rule-based extraction: fast, free, explainable, and every fact is shown back to the
 * user to edit. `knownCompanies` comes from the database, so the companies we can
 * actually match on are the ones we look for.
 */
export function extractProfile(text: string, knownCompanies: string[]): Partial<Profile> {
  const t = text.replace(/\s+/g, ' ')
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)

  const schools = uniq(SCHOOLS.filter(([, re]) => re.test(t)).map(([name]) => name))
  const skills = uniq(SKILLS.filter(([, re]) => re.test(t)).map(([name]) => name))
  const interests = SECTORS.map(([s, re]) => [s, (t.match(new RegExp(re.source, re.flags + 'g')) ?? []).length] as const)
    .filter(([, n]) => n >= 2) // one mention is noise, two is a theme
    .sort((a, b) => b[1] - a[1])
    .map(([s]) => s)
  const companies = uniq(
    knownCompanies.filter((c) => c.length > 2 && new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, c.length <= 4 ? '' : 'i').test(t)),
  )
  const cities = uniq(CITIES.filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(t)).map((c) => canonCity(c)!))
  const years = [...t.matchAll(/\b(20[1-3]\d)\b/g)].map((m) => +m[1]).filter((y) => y <= new Date().getFullYear() + 5)
  const email = t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? ''
  const link = t.match(/https?:\/\/[^\s)]+|(?:github\.com|linkedin\.com\/in)\/[\w-]+/i)?.[0] ?? ''
  // The name is nearly always the first short line of a CV that is not a contact line.
  const name = lines.find((l) => l.length < 40 && /^[A-Za-z][A-Za-z .'-]+$/.test(l) && l.split(' ').length <= 4) ?? ''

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
