import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { metaDescription } from '../metaDescription'

describe('metaDescription', () => {
  it('strips HTML and keeps a short description whole', () => {
    expect(metaDescription('<p>We fix <b>bikes</b>.</p>')).toBe('We fix bikes.')
  })

  it('is plain text that stays inert in the page, whatever the listing says', () => {
    const description = metaDescription('Hi <<b>script>alert(1)</script>')

    expect(description).toBe('Hi <script>alert(1)')
    expect(
      renderToStaticMarkup(
        createElement('meta', { name: 'description', content: description }),
      ),
    ).not.toContain('<script')
  })

  it('is empty when there is no description', () => {
    expect(metaDescription(null)).toBe('')
    expect(metaDescription(undefined)).toBe('')
  })

  it('ends a long description at the last clause break before 160 characters', () => {
    const start = `We grow food${' and share it with neighbours'.repeat(4)}`

    expect(metaDescription(`${start}, ${'x'.repeat(100)}`)).toBe(`${start}...`)
  })

  it('ends at a word when the only clause break would leave too little', () => {
    const result = metaDescription(
      `Discover 50 fun, ${'free things '.repeat(20)}`,
    )

    expect(result).toMatch(/^Discover 50 fun, free .*(free|things)\.\.\.$/)
    expect(result.length).toBeGreaterThan(140)
    expect(result.length).toBeLessThanOrEqual(160)
  })

  it('writes HTML entities as the characters they stand for', () => {
    expect(metaDescription('St Andrew&rsquo;s&nbsp;Food &amp; Fun')).toBe(
      'St Andrew’s Food & Fun',
    )
  })

  it('keeps the words of neighbouring blocks apart', () => {
    expect(metaDescription('<h2>We fix things</h2><p>Come along</p>')).toBe(
      'We fix things Come along',
    )
  })

  it('cuts at 157 characters when there is nowhere to break', () => {
    expect(metaDescription('x'.repeat(200))).toBe(`${'x'.repeat(157)}...`)
  })
})
