import { describe, expect, it } from 'vitest'
import { parseGpus, parsePs, parseTasklist } from '../src/main/parse'
import { conflicts } from '../src/shared/engines'
import { bestVramGb, fits } from '../src/shared/fit'
import { licenseNote, parseRepoUrl } from '../src/shared/github'

describe('GitHub links', () => {
  it.each([
    ['https://github.com/janhq/jan.git', 'janhq/jan'],
    ['github.com/Mintplex-Labs/anything-llm', 'Mintplex-Labs/anything-llm'],
    ['  https://www.github.com/blender/blender/tree/main?tab=readme  ', 'blender/blender'],
    ['git@github.com:invoke-ai/InvokeAI.git', 'invoke-ai/InvokeAI']
  ])('reads %s', (url, id) => expect(parseRepoUrl(url)).toBe(id))

  it.each(['', 'https://github.com/janhq', 'https://gitlab.com/a/b', 'https://github.com.evil.com/a/b', 'https://github.com/a/..', 'https://evil.com/github.com/a/b'])(
    'rejects "%s"', (url) => expect(parseRepoUrl(url)).toBeNull())
})

describe('licenses', () => {
  it.each([['MIT', 'open'], ['Apache-2.0', 'open'], ['GPL-3.0', 'share'], ['AGPL-3.0', 'share'], ['LGPL-2.1', 'share'], [null, 'check'], ['NOASSERTION', 'check']])(
    '%s is %s', (id, tone) => expect(licenseNote(id).tone).toBe(tone))
})

describe('one heavy task at a time', () => {
  it('blocks a second heavy program', () => expect(conflicts('blender', ['jan', 'anythingllm'], true)).toEqual(['jan']))
  it('lets light programs run', () => expect(conflicts('anythingllm', ['jan'], true)).toEqual([]))
  it('can be turned off', () => expect(conflicts('blender', ['jan'], false)).toEqual([]))
})

describe('Windows output', () => {
  it('reads tasklist in English and Danish number formats', () => {
    const out = '"Jan.exe","4120","Console","1","1,048,576 K"\r\n"blender.exe","77","Console","1","2.048 K"\r\n\r\n'
    expect(parseTasklist(out)).toEqual([{ name: 'jan.exe', pid: 4120, memMb: 1024 }, { name: 'blender.exe', pid: 77, memMb: 2 }])
  })
  it('reads ps', () => expect(parsePs('  12  2048 /usr/bin/Thing\n')).toEqual([{ name: 'thing', pid: 12, memMb: 2 }]))
  it('reads one or several graphics cards', () => {
    expect(parseGpus('{"name":"GTX 1650","vram":4294967296}')).toEqual([{ name: 'GTX 1650', vramMb: 4096 }])
    expect(parseGpus('[{"name":"Intel UHD","vram":null},{"name":"Microsoft Basic Display Adapter","vram":1}]')).toEqual([{ name: 'Intel UHD', vramMb: null }])
    expect(parseGpus('')).toEqual([])
  })
})

describe('graphics memory', () => {
  it('uses the largest card and allows for rounding', () => {
    expect(bestVramGb([{ name: 'a', vramMb: null }, { name: 'b', vramMb: 8000 }])).toBeCloseTo(7.8, 1)
    expect(fits(7.8, 8)).toBe('yes')
    expect(fits(4, 6)).toBe('no')
    expect(fits(null, 4)).toBe('unknown')
  })
})
